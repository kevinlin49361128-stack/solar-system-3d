import { Vector3 } from 'three';
import { J2000_JD, DEG2RAD, AU_KM } from './constants';
import { eclipticDateToJ2000 } from './precession';
import { tdtFromUtcJd } from './timeScales';
import type { OrbitPropagator, PropagatorKind, PropagatorSource, StateVector, StaticOrbitalElements } from './types';

/**
 * Moon geocentric position via Meeus 1998 ch. 47 (ELP-2000/82,
 * truncated). Replaces the basic Kepler approximation in moons.ts which
 * accumulates ~6 arcmin error from ignored perturbations (evection,
 * variation, parallactic inequality, etc.).
 *
 * Against JPL Horizons for 2023–2028: longitude ~4″ rms (11″ worst),
 * latitude ~1″ rms.
 *
 * The series is referred to the mean equinox **of date** and takes TT. The
 * scene is J2000, so LunarPropagator precesses before handing it over.
 */

const KM_PER_AU = AU_KM;

// Each row: [D, M, M', F, Σl coefficient (10⁻⁶ deg), Σr coefficient (km)].
// Meeus Table 47.A.
// Σl drives ecliptic longitude; Σr drives geocentric distance.
const TERMS_LR: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
  [0, 0,  1,  0,  6288774, -20905355],
  [2, 0, -1,  0,  1274027,  -3699111],
  [2, 0,  0,  0,   658314,  -2955968],
  [0, 0,  2,  0,   213618,   -569925],
  [0, 1,  0,  0,  -185116,     48888],
  [0, 0,  0,  2,  -114332,     -3149],
  [2, 0, -2,  0,    58793,    246158],
  [2,-1, -1,  0,    57066,   -152138],
  [2, 0,  1,  0,    53322,   -170733],
  [2,-1,  0,  0,    45758,   -204586],
  [0, 1, -1,  0,   -40923,   -129620],
  [1, 0,  0,  0,   -34720,    108743],
  [0, 1,  1,  0,   -30383,    104755],
  [2, 0,  0, -2,    15327,     10321],
  [0, 0,  1,  2,   -12528,         0],
  [0, 0,  1, -2,    10980,     79661],
  [4, 0, -1,  0,    10675,    -34782],
  [0, 0,  3,  0,    10034,    -23210],
  [4, 0, -2,  0,     8548,    -21636],
  [2, 1, -1,  0,    -7888,     24208],
  [2, 1,  0,  0,    -6766,     30824],
  [1, 0, -1,  0,    -5163,     -8379],
  [1, 1,  0,  0,     4987,    -16675],
  [2,-1,  1,  0,     4036,    -12831],
  [2, 0,  2,  0,     3994,    -10445],
  [4, 0,  0,  0,     3861,    -11650],
  [2, 0, -3,  0,     3665,     14403],
  [0, 1, -2,  0,    -2689,     -7003],
  [2, 0, -1, 2, -2602, 0],
  [2, -1, -2, 0, 2390, 10056],
  [1, 0, 1, 0, -2348, 6322],
  [2, -2, 0, 0, 2236, -9884],
  [0, 1, 2, 0, -2120, 5751],
  [0, 2, 0, 0, -2069, 0],
  [2, -2, -1, 0, 2048, -4950],
  [2, 0, 1, -2, -1773, 4130],
  [2, 0, 0, 2, -1595, 0],
  [4, -1, -1, 0, 1215, -3958],
  [0, 0, 2, 2, -1110, 0],
  [3, 0, -1, 0, -892, 3258],
  [2, 1, 1, 0, -810, 2616],
  [4, -1, -2, 0, 759, -1897],
  [0, 2, -1, 0, -713, -2117],
  [2, 2, -1, 0, -700, 2354],
  [2, 1, -2, 0, 691, 0],
  [2, -1, 0, -2, 596, 0],
  [4, 0, 1, 0, 549, -1423],
  [0, 0, 4, 0, 537, -1117],
  [4, -1, 0, 0, 520, -1571],
  [1, 0, -2, 0, -487, -1739],
  [2, 1, 0, -2, -399, 0],
  [0, 0, 2, -2, -381, -4421],
  [1, 1, 1, 0, 351, 0],
  [3, 0, -2, 0, -340, 0],
  [4, 0, -3, 0, 330, 0],
  [2, -1, 2, 0, 327, 0],
  [0, 2, 1, 0, -323, 1165],
  [1, 1, -1, 0, 299, 0],
  [2, 0, 3, 0, 294, 0],
  [2, 0, -1, -2, 0, 8752],
];

// Meeus Table 47.B, ecliptic latitude.
const TERMS_B: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [0, 0,  0,  1,  5128122],
  [0, 0,  1,  1,   280602],
  [0, 0,  1, -1,   277693],
  [2, 0,  0, -1,   173237],
  [2, 0, -1,  1,    55413],
  [2, 0, -1, -1,    46271],
  [2, 0,  0,  1,    32573],
  [0, 0,  2,  1,    17198],
  [2, 0,  1, -1,     9266],
  [0, 0,  2, -1,     8822],
  [2,-1,  0, -1,     8216],
  [2, 0, -2, -1,     4324],
  [2, 0,  1,  1,     4200],
  [2, 1,  0, -1,    -3359],
  [2,-1, -1,  1,     2463],
  [2,-1,  0,  1,     2211],
  [2,-1, -1, -1,     2065],
  [0, 1, -1, -1,    -1870],
  [4, 0, -1, -1,     1828],
  [0, 1, 0, 1, -1794],
  [0, 0, 0, 3, -1749],
  [0, 1, -1, 1, -1565],
  [1, 0, 0, 1, -1491],
  [0, 1, 1, 1, -1475],
  [0, 1, 1, -1, -1410],
  [0, 1, 0, -1, -1344],
  [1, 0, 0, -1, -1335],
  [0, 0, 3, 1, 1107],
  [4, 0, 0, -1, 1021],
  [4, 0, -1, 1, 833],
  [0, 0, 1, -3, 777],
  [4, 0, -2, 1, 671],
  [2, 0, 0, -3, 607],
  [2, 0, 2, -1, 596],
  [2, -1, 1, -1, 491],
  [2, 0, -2, 1, -451],
  [0, 0, 3, -1, 439],
  [2, 0, 2, 1, 422],
  [2, 0, -3, -1, 421],
  [2, 1, -1, 1, -366],
  [2, 1, 0, 1, -351],
  [4, 0, 0, 1, 331],
  [2, -1, 1, 1, 315],
  [2, -2, 0, -1, 302],
  [0, 0, 1, 3, -283],
  [2, 1, 1, -1, -229],
  [1, 1, 0, -1, 223],
  [1, 1, 0, 1, 223],
  [0, 1, -2, -1, -220],
  [2, 1, -1, -1, -220],
  [1, 0, 1, 1, -185],
  [2, -1, -2, -1, 181],
  [0, 1, 2, 1, -177],
  [4, 0, -2, -1, 176],
  [4, -1, -1, -1, 166],
  [1, 0, 1, -1, -164],
  [4, 0, 1, -1, 132],
  [1, 0, -1, -1, -119],
  [4, -1, 0, -1, 115],
  [2, -2, 0, 1, 107],
];

interface LunarMeans {
  Lp: number; D: number; M: number; Mp: number; F: number; E: number;
}

function lunarMeanArgs(jd: number): LunarMeans {
  const T = (jd - J2000_JD) / 36525;
  const T2 = T * T, T3 = T2 * T, T4 = T3 * T;
  return {
    // Mean longitude of Moon (deg)
    Lp: 218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841 - T4 / 65194000,
    // Mean elongation of Moon from Sun (deg)
    D:  297.8501921 + 445267.1114034  * T - 0.0018819 * T2 + T3 / 545868 - T4 / 113065000,
    // Sun's mean anomaly (deg)
    M:  357.5291092 +  35999.0502909  * T - 0.0001536 * T2 + T3 / 24490000,
    // Moon's mean anomaly (deg)
    Mp: 134.9633964 + 477198.8675055  * T + 0.0087414 * T2 + T3 / 69699  - T4 / 14712000,
    // Moon's argument of latitude (deg)
    F:   93.272095  + 483202.0175233  * T - 0.0036539 * T2 - T3 / 3526000 + T4 / 863310000,
    // Sun-eccentricity correction applied to terms involving M (Meeus eq. 47.6)
    E:    1 - 0.002516 * T - 0.0000074 * T2,
  };
}

/**
 * Geocentric Moon position, mean ecliptic of date, AU. `jd` in TT.
 */
export function moonPositionEcliptic(jd: number): Vector3 {
  const m = lunarMeanArgs(jd);
  const D  = m.D  * DEG2RAD;
  const Ms = m.M  * DEG2RAD;
  const Mp = m.Mp * DEG2RAD;
  const F  = m.F  * DEG2RAD;
  const E  = m.E;

  let SigmaL = 0;
  let SigmaR = 0;
  for (const [d, ms, mp, f, sl, sr] of TERMS_LR) {
    const arg = d * D + ms * Ms + mp * Mp + f * F;
    // Sun-eccentricity dependence: |M| = 1 → ×E, |M| = 2 → ×E²
    const ePow = ms === 0 ? 1 : (Math.abs(ms) === 1 ? E : E * E);
    SigmaL += sl * ePow * Math.sin(arg);
    SigmaR += sr * ePow * Math.cos(arg);
  }

  let SigmaB = 0;
  for (const [d, ms, mp, f, sb] of TERMS_B) {
    const arg = d * D + ms * Ms + mp * Mp + f * F;
    const ePow = ms === 0 ? 1 : (Math.abs(ms) === 1 ? E : E * E);
    SigmaB += sb * ePow * Math.sin(arg);
  }

  // Venus, Jupiter and Earth-flattening terms (Meeus p. 338). The Venus one
  // alone is 14″, enough to move an eclipse path by tens of kilometres.
  const T = (jd - J2000_JD) / 36525;
  const Lp = m.Lp * DEG2RAD;
  const A1 = (119.75 + 131.849 * T) * DEG2RAD;
  const A2 = (53.09 + 479264.290 * T) * DEG2RAD;
  const A3 = (313.45 + 481266.484 * T) * DEG2RAD;
  SigmaL += 3958 * Math.sin(A1) + 1962 * Math.sin(Lp - F) + 318 * Math.sin(A2);
  SigmaB += -2235 * Math.sin(Lp) + 382 * Math.sin(A3)
    + 175 * Math.sin(A1 - F) + 175 * Math.sin(A1 + F)
    + 127 * Math.sin(Lp - Mp) - 115 * Math.sin(Lp + Mp);

  const lambdaDeg = m.Lp + SigmaL * 1e-6;
  const betaDeg   =        SigmaB * 1e-6;
  const distKm    = 385000.56 + SigmaR / 1000;

  const lambda = lambdaDeg * DEG2RAD;
  const beta   = betaDeg   * DEG2RAD;
  const r = distKm / KM_PER_AU;

  // Ecliptic spherical → Cartesian. Frame: +X to vernal equinox,
  // +Y to ecl long 90°, +Z to ecliptic north — matches frame.ts.
  return new Vector3(
    r * Math.cos(beta) * Math.cos(lambda),
    r * Math.cos(beta) * Math.sin(lambda),
    r * Math.sin(beta),
  );
}

/** Geocentric Moon position in the scene's J2000 ecliptic frame, `jd` in UTC. */
export function moonPositionEclipticJ2000(jdUtc: number): Vector3 {
  const jd = tdtFromUtcJd(jdUtc);
  return eclipticDateToJ2000(moonPositionEcliptic(jd), jd);
}

/**
 * OrbitPropagator implementation using the Meeus formulas.
 * Velocity is the central difference of position over ~1.4 minutes — adequate
 * for renderer purposes; sufficient for any consumer that doesn't need
 * explicit lunar acceleration.
 */
export class LunarPropagator implements OrbitPropagator {
  readonly elements: StaticOrbitalElements;
  readonly kind: PropagatorKind = 'lunar-elp';
  readonly source: PropagatorSource = {
    label: 'Meeus, Astronomical Algorithms (truncated ELP-2000/82)',
    url: 'https://en.wikipedia.org/wiki/Lunar_theory',
    note: 'Geocentric ecliptic position; ~5″ accuracy (vs JPL Horizons, 2023–2028)',
  };

  constructor() {
    // Average elements — used only by OrbitLine for the dashed orbit visualisation.
    this.elements = {
      a: 384399 / KM_PER_AU,
      e: 0.0549,
      iDeg: 5.145,
      ΩDeg: 125.08,
      ωDeg: 318.0,
      periodDays: 27.321661,
    };
  }

  stateAt(jd: number): StateVector {
    const position = moonPositionEclipticJ2000(jd);
    // Numerical velocity, central difference, dt ≈ 1.4 min
    const dt = 0.001;
    const fwd = moonPositionEclipticJ2000(jd + dt);
    const bwd = moonPositionEclipticJ2000(jd - dt);
    const velocity = fwd.clone().sub(bwd).multiplyScalar(0.5 / dt);
    return { position, velocity };
  }
}

/**
 * Geometric (optical) lunar libration per Meeus 1998 chapter 53.
 *
 * The Moon is tidally locked but its rotation is uniform while its
 * orbital motion is not (Kepler's 2nd law), so the side facing Earth
 * appears to "wobble" — east-west by up to ±7.9° (libration in
 * longitude, driven by orbital eccentricity) and north-south by up to
 * ±6.7° (libration in latitude, driven by the 5.15° inclination of
 * the lunar orbit to the ecliptic). The combined effect lets us see
 * about 59 % of the Moon's surface over a synodic month rather than
 * the textbook 50 %.
 *
 * This computes the OPTICAL (geometric) libration — derived from the
 * Moon's actual ecliptic position vs the orientation of its mean
 * equator. PHYSICAL libration (~0.04° secular corrections from tidal
 * torques) is omitted; the geometric part dominates by 100×.
 *
 * Reference Meeus example 53.a: at JD 2448724.5 (1992 Apr 12 0h TD),
 * optical libration should be l' ≈ -1.206°, b' ≈ +4.196°.
 *
 * Returns angles in DEGREES (positive l' = east lunar limb tipped
 * toward Earth; positive b' = north lunar pole tipped toward Earth).
 */
export function moonLibrationDeg(jd: number): { longitudeDeg: number; latitudeDeg: number } {
  const m = lunarMeanArgs(jd);
  const T = (jd - J2000_JD) / 36525;
  // Longitude of ascending node of the Mean Lunar orbit (Meeus eq. 47.7).
  const OmegaDeg = 125.04452 - 1934.136261 * T + 0.0020708 * T * T + (T * T * T) / 450000;
  // Inclination of Moon's mean equator to the ecliptic (IAU 1980).
  const I = 1.54242 * DEG2RAD;

  // Use the apparent ecliptic position from the same Brown-theory
  // expansion the propagator uses, so libration stays consistent with
  // where the moon actually appears.
  const pos = moonPositionEcliptic(jd);
  const r = pos.length();
  const lambda = Math.atan2(pos.y, pos.x);            // ecliptic longitude
  const beta = Math.asin(Math.max(-1, Math.min(1, pos.z / r)));  // ecliptic latitude

  const W = lambda - OmegaDeg * DEG2RAD;
  const sinW = Math.sin(W);
  const cosW = Math.cos(W);
  const sinB = Math.sin(beta);
  const cosB = Math.cos(beta);
  const sinI = Math.sin(I);
  const cosI = Math.cos(I);

  // Meeus eq. 53.1–53.3 (geometric / optical libration):
  //   A = atan2(sinW·cosβ·cosI − sinβ·sinI, cosW·cosβ)
  //   l' = A − F                                    (libration in longitude)
  //   b' = arcsin(−sinW·cosβ·sinI − sinβ·cosI)      (libration in latitude)
  const A = Math.atan2(
    sinW * cosB * cosI - sinB * sinI,
    cosW * cosB,
  );
  const Frad = m.F * DEG2RAD;
  let lPrime = A - Frad;
  // Wrap into (-π, π]:
  while (lPrime > Math.PI) lPrime -= 2 * Math.PI;
  while (lPrime <= -Math.PI) lPrime += 2 * Math.PI;
  const bPrime = Math.asin(Math.max(-1, Math.min(1,
    -sinW * cosB * sinI - sinB * cosI,
  )));

  return {
    longitudeDeg: lPrime * 180 / Math.PI,
    latitudeDeg: bPrime * 180 / Math.PI,
  };
}
