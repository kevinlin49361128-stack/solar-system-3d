import { propagate, gstime, eciToEcf, ecfToLookAngles, type SatRec } from 'satellite.js';
import { sunAltitudeDeg } from './dailyEvents';
import { sunPositionEcliptic } from './solarPosition';
import { meanObliquityRad } from './precession';
import { tdtFromUtcJd } from './timeScales';
import { bisect, minimise } from './syzygy';

/**
 * Naked-eye satellite passes: the stretches where a satellite is high
 * enough, still in sunlight, and the observer's own sky is dark. All JDs UTC.
 */

export interface PassPoint { jd: number; altDeg: number; azDeg: number }

export interface VisiblePass {
  start: PassPoint;
  peak: PassPoint;
  end: PassPoint;
  /** Brightest estimate at peak; null if the satellite has no known standard magnitude. */
  magnitude: number | null;
  /** True when the satellite fades out in Earth's shadow instead of setting. */
  endsInShadow: boolean;
}

export interface PassOptions {
  latDeg: number;
  lonDeg: number;
  elevationM?: number;
  startJd: number;
  days: number;
  /** Magnitude at 1000 km range and 90° phase angle. */
  standardMag?: number;
  minAltDeg?: number;
}

/** LEO drag is unpredictable: past this an ISS pass can be minutes off. */
export const MAX_TLE_AGE_DAYS = 10;

const EARTH_RADIUS_KM = 6378.137;
/** Length of Earth's umbra cone. */
const UMBRA_LENGTH_KM = 1.384e6;
const DARK_SUN_ALT_DEG = -6;
const SCAN_STEP_DAYS = 30 / 86400;
const D2R = Math.PI / 180;

interface Vec { x: number; y: number; z: number }
const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y + a.z * b.z;

export function tleAgeDays(rec: SatRec, jd: number): number {
  return Math.abs(jd - rec.jdsatepoch);
}

/** Unit vector to the Sun in the equator-of-date frame SGP4 uses. */
function sunDirection(jdUtc: number): Vec {
  const jd = tdtFromUtcJd(jdUtc);
  const s = sunPositionEcliptic(jd).normalize();
  const eps = meanObliquityRad(jd);
  return { x: s.x, y: s.y * Math.cos(eps), z: s.y * Math.sin(eps) };
}

export function isSunlit(satKm: Vec, sunDir: Vec): boolean {
  const along = dot(satKm, sunDir);
  if (along >= 0) return true;
  const perp = Math.sqrt(Math.max(0, dot(satKm, satKm) - along * along));
  return perp > EARTH_RADIUS_KM * (1 + along / UMBRA_LENGTH_KM);
}

export function predictVisiblePasses(rec: SatRec, o: PassOptions): VisiblePass[] {
  const minAlt = o.minAltDeg ?? 10;
  const site = {
    latitude: o.latDeg * D2R, longitude: o.lonDeg * D2R, height: (o.elevationM ?? 0) / 1000,
  };

  const look = (jd: number) => {
    const date = new Date((jd - 2440587.5) * 86400000);
    const r = propagate(rec, date);
    const eci = r && r.position;
    if (!eci || typeof eci !== 'object' || !Number.isFinite(eci.x)) return null;
    const a = ecfToLookAngles(site, eciToEcf(eci, gstime(date)));
    return {
      eci, rangeKm: a.rangeSat, altDeg: a.elevation / D2R,
      azDeg: ((a.azimuth / D2R) % 360 + 360) % 360,
    };
  };
  const sunlitAt = (jd: number) => {
    const l = look(jd);
    return l != null && isSunlit(l.eci, sunDirection(jd));
  };
  const visible = (jd: number): boolean => {
    const l = look(jd);
    // Cheapest test first: this runs thousands of times per satellite.
    return l != null && l.altDeg >= minAlt
      && sunAltitudeDeg(jd, o.latDeg, o.lonDeg) < DARK_SUN_ALT_DEG
      && isSunlit(l.eci, sunDirection(jd));
  };
  const point = (jd: number): PassPoint => {
    const l = look(jd)!;
    return { jd, altDeg: l.altDeg, azDeg: l.azDeg };
  };

  const out: VisiblePass[] = [];
  const steps = Math.ceil(o.days / SCAN_STEP_DAYS);
  let startJd: number | null = visible(o.startJd) ? o.startJd : null;
  for (let i = 1; i <= steps; i++) {
    const jd = o.startJd + i * SCAN_STEP_DAYS;
    const v = visible(jd);
    if (v && startJd == null) {
      startJd = bisect((t) => (visible(t) ? 1 : -1), jd - SCAN_STEP_DAYS, jd);
    } else if (startJd != null && (!v || i === steps)) {
      const endJd = v ? jd : bisect((t) => (visible(t) ? -1 : 1), jd - SCAN_STEP_DAYS, jd);
      const peakJd = minimise((t) => -(look(t)?.altDeg ?? -90), startJd, endJd);
      out.push({
        start: point(startJd), peak: point(peakJd), end: point(endJd),
        magnitude: o.standardMag == null ? null : magnitudeAt(peakJd, o.standardMag),
        endsInShadow: !v && !sunlitAt(endJd + 2 / 86400),
      });
      startJd = null;
    }
  }
  return out;

  function magnitudeAt(jd: number, standardMag: number): number {
    const l = look(jd)!;
    // A spherical-Earth observer is plenty: the estimate is only good to ~0.5 mag.
    const gmst = gstime(new Date((jd - 2440587.5) * 86400000));
    const lst = gmst + site.longitude;
    const cosLat = Math.cos(site.latitude);
    const obs: Vec = {
      x: EARTH_RADIUS_KM * cosLat * Math.cos(lst),
      y: EARTH_RADIUS_KM * cosLat * Math.sin(lst),
      z: EARTH_RADIUS_KM * Math.sin(site.latitude),
    };
    const toSat: Vec = { x: l.eci.x - obs.x, y: l.eci.y - obs.y, z: l.eci.z - obs.z };
    const cosPhase = -dot(toSat, sunDirection(jd)) / Math.sqrt(dot(toSat, toSat));
    const phase = Math.acos(Math.max(-1, Math.min(1, cosPhase)));
    const lit = Math.sin(phase) + (Math.PI - phase) * Math.cos(phase);
    return standardMag + 5 * Math.log10(l.rangeKm / 1000) - 2.5 * Math.log10(Math.max(lit, 1e-3));
  }
}
