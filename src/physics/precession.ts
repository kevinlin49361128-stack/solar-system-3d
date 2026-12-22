import { Vector3 } from 'three';
import { DEG2RAD, J2000_JD } from './constants';

/**
 * Bridges the two reference frames the simulator has to deal with.
 *
 * The scene is J2000: planets (JPL elements), stars and deep-sky catalogues
 * all live there. But Meeus' Sun/Moon series and sidereal time are referred
 * to the equinox *of date*, which has slid ~0.37° since 2000. Mixing them
 * puts the Moon more than a solar radius away from where it should be
 * relative to the Sun, enough to make a total eclipse miss. Anything
 * of-date must pass through here before it meets a scene position.
 */

const ARCSEC = DEG2RAD / 3600;
const OBLIQUITY_J2000_RAD = 23.4393 * DEG2RAD;

/** IAU 1976 (Lieske) precession angles from J2000 to `jd`, radians. */
function precessionAngles(jd: number): { zeta: number; z: number; theta: number } {
  const T = (jd - J2000_JD) / 36525;
  const T2 = T * T, T3 = T2 * T;
  return {
    zeta: (2306.2181 * T + 0.30188 * T2 + 0.017998 * T3) * ARCSEC,
    z: (2306.2181 * T + 1.09468 * T2 + 0.018203 * T3) * ARCSEC,
    theta: (2004.3109 * T - 0.42665 * T2 - 0.041833 * T3) * ARCSEC,
  };
}

/** Mean obliquity of the ecliptic at `jd` (Meeus 22.2), radians. */
export function meanObliquityRad(jd: number): number {
  const T = (jd - J2000_JD) / 36525;
  return (23.4392911 - 0.0130041667 * T - 1.639e-7 * T * T + 5.036e-7 * T * T * T) * DEG2RAD;
}

/** Rotate a mean-equator-of-date vector into J2000 equatorial. */
export function equatorialDateToJ2000(v: Vector3, jd: number): Vector3 {
  const { zeta, z, theta } = precessionAngles(jd);
  const cz = Math.cos(z), sz = Math.sin(z);
  const x1 = cz * v.x + sz * v.y;
  const y1 = -sz * v.x + cz * v.y;
  const ct = Math.cos(theta), st = Math.sin(theta);
  const x2 = ct * x1 + st * v.z;
  const z2 = -st * x1 + ct * v.z;
  const c0 = Math.cos(zeta), s0 = Math.sin(zeta);
  return new Vector3(c0 * x2 + s0 * y1, -s0 * x2 + c0 * y1, z2);
}

/** J2000 equatorial → J2000 ecliptic (the scene's native frame). */
export function equatorialToEclipticJ2000(v: Vector3): Vector3 {
  const c = Math.cos(OBLIQUITY_J2000_RAD), s = Math.sin(OBLIQUITY_J2000_RAD);
  return new Vector3(v.x, v.y * c + v.z * s, -v.y * s + v.z * c);
}

/** Mean ecliptic-of-date → J2000 ecliptic. Preserves length. */
export function eclipticDateToJ2000(v: Vector3, jd: number): Vector3 {
  const eps = meanObliquityRad(jd);
  const c = Math.cos(eps), s = Math.sin(eps);
  const eqDate = new Vector3(v.x, v.y * c - v.z * s, v.y * s + v.z * c);
  return equatorialToEclipticJ2000(equatorialDateToJ2000(eqDate, jd));
}

/** SGP4's TEME output is equator-of-date; the scene is J2000 ecliptic. */
export function temeToEclipticJ2000(p: { x: number; y: number; z: number }, jd: number): Vector3 {
  return equatorialToEclipticJ2000(equatorialDateToJ2000(new Vector3(p.x, p.y, p.z), jd));
}

/**
 * Accumulated precession in right ascension, radians. Subtract it from
 * GMST to get Earth's spin angle measured from the fixed J2000 x-axis.
 */
export function precessionInRaRad(jd: number): number {
  const { zeta, z } = precessionAngles(jd);
  return zeta + z;
}
