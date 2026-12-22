import { AU_KM } from './constants';
import { solarSpherical, nutationInLongitudeDeg, sunPositionEclipticJ2000 } from './solarPosition';
import { moonPositionEcliptic, moonPositionEclipticJ2000 } from './lunarPosition';
import { computeEclipsePath } from './eclipsePath';
import { computeLunarEclipse } from './lunarEclipseGeometry';
import { tdtFromUtcJd } from './timeScales';

/**
 * New/full moons and the eclipses they produce.
 *
 * Phases are found where the Moon–Sun *ecliptic longitude* difference
 * crosses 0° or 180°, which is the definition. Thresholding the angular
 * separation instead (what the event scanner used to do) silently drops
 * every syzygy that happens near the Moon's maximum latitude of 5.15°.
 *
 * All JDs in and out are UTC.
 */

export type SolarEclipseType = 'total' | 'annular' | 'partial';
export type LunarEclipseType = 'total' | 'partial' | 'penumbral';

export interface MoonPhaseEvent {
  phase: 'new' | 'full';
  jd: number;
  /** Geocentric Moon latitude at the instant, degrees. */
  latitudeDeg: number;
  eclipse:
    | { body: 'sun'; type: SolarEclipseType; greatestJd: number; gamma: number }
    | { body: 'moon'; type: LunarEclipseType; greatestJd: number; magnitude: number }
    | null;
}

const EARTH_EQ_RADIUS_KM = 6378.137;
const R_SUN_KM = 695700;
const R_MOON_KM = 1737.4;

/** Moon minus Sun apparent ecliptic longitude, degrees in (−180, 180]. */
export function moonElongationDeg(jdUtc: number): number {
  const jd = tdtFromUtcJd(jdUtc);
  const m = moonPositionEcliptic(jd);
  const moonLon = Math.atan2(m.y, m.x) * 180 / Math.PI;
  // The lunar series has no nutation, so drop it from the Sun as well.
  const sunLon = solarSpherical(jd).lambdaDeg - nutationInLongitudeDeg(jd);
  return wrap180(moonLon - sunLon);
}

export function findMoonPhases(startJd: number, endJd: number): MoonPhaseEvent[] {
  const out: MoonPhaseEvent[] = [];
  let prevJd = startJd;
  let prev = moonElongationDeg(startJd);
  while (prevJd < endJd) {
    const jd = Math.min(prevJd + 1, endJd);
    const cur = moonElongationDeg(jd);
    if (prev < 0 && cur >= 0 && cur - prev < 90) {
      out.push(describe('new', bisect(moonElongationDeg, prevJd, jd)));
    } else if (prev > 0 && cur < 0) {
      out.push(describe('full', bisect((t) => wrap180(moonElongationDeg(t) - 180), prevJd, jd)));
    }
    prevJd = jd;
    prev = cur;
  }
  return out;
}

function describe(phase: 'new' | 'full', jd: number): MoonPhaseEvent {
  const m = moonPositionEcliptic(tdtFromUtcJd(jd));
  const latitudeDeg = Math.asin(m.z / m.length()) * 180 / Math.PI;
  // Beyond ~1.6° no part of either shadow can reach its target.
  let eclipse: MoonPhaseEvent['eclipse'] = null;
  if (Math.abs(latitudeDeg) < 1.7) {
    eclipse = phase === 'new' ? solarEclipseAt(jd) : lunarEclipseAt(jd);
  }
  return { phase, jd, latitudeDeg, eclipse };
}

function solarEclipseAt(newMoonJd: number): MoonPhaseEvent['eclipse'] {
  const axis = (jd: number): { missKm: number; penumbraKm: number } => {
    const sun = sunPositionEclipticJ2000(jd).multiplyScalar(AU_KM);
    const moon = moonPositionEclipticJ2000(jd).multiplyScalar(AU_KM);
    const dir = moon.clone().sub(sun);
    const sunMoonKm = dir.length();
    dir.divideScalar(sunMoonKm);
    const along = -moon.dot(dir);
    const missKm = moon.clone().addScaledVector(dir, along).length();
    return { missKm, penumbraKm: R_MOON_KM + along * (R_SUN_KM + R_MOON_KM) / sunMoonKm };
  };
  const greatestJd = minimise((jd) => axis(jd).missKm, newMoonJd - 0.15, newMoonJd + 0.15);
  const { missKm, penumbraKm } = axis(greatestJd);
  if (missKm > EARTH_EQ_RADIUS_KM + penumbraKm) return null;
  const { type } = computeEclipsePath(
    greatestJd, (jd) => sunPositionEclipticJ2000(jd).negate(), moonPositionEclipticJ2000, 0.05, 1,
  );
  return { body: 'sun', type, greatestJd, gamma: missKm / EARTH_EQ_RADIUS_KM };
}

function lunarEclipseAt(fullMoonJd: number): MoonPhaseEvent['eclipse'] {
  const r = computeLunarEclipse(sunPositionEclipticJ2000, moonPositionEclipticJ2000, fullMoonJd, 0.15);
  if (r.kind === 'none' || r.greatestJd == null) return null;
  return { body: 'moon', type: r.kind, greatestJd: r.greatestJd, magnitude: r.umbraMagnitude };
}

/** Root of a function that goes from negative to positive over [lo, hi]. */
export function bisect(f: (x: number) => number, lo: number, hi: number): number {
  for (let k = 0; k < 24; k++) {
    const mid = (lo + hi) / 2;
    if (f(mid) < 0) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Ternary-search minimum of a unimodal function. */
export function minimise(f: (x: number) => number, lo: number, hi: number): number {
  for (let k = 0; k < 40; k++) {
    const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3;
    if (f(a) < f(b)) hi = b; else lo = a;
  }
  return (lo + hi) / 2;
}

function wrap180(d: number): number {
  const x = ((d % 360) + 360) % 360;
  return x > 180 ? x - 360 : x;
}
