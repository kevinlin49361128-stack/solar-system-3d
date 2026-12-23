import { Vector3 } from 'three';
import { DEG2RAD, J2000_JD, TWO_PI } from './constants';
import { KeplerPropagator, type KeplerElements } from './keplerPropagator';
import { tdtFromUtcJd } from './timeScales';
import type { OrbitPropagator, PropagatorKind, PropagatorSource, StateVector, StaticOrbitalElements } from './types';

/**
 * [x, y, z] → powers of t → flattened (A, B, C) triplets, each contributing
 * tⁿ · A cos(B + C t), with t in Julian millennia from J2000 and A in AU.
 */
export type VsopSeries = number[][][];

const DAYS_PER_MILLENNIUM = 365250;

/** Gaussian gravitational constant squared: GM☉ in AU³/day². */
const GM_SUN = 0.01720209895 ** 2;

/** Heliocentric position (AU) and velocity (AU/day), J2000 ecliptic. `jd` is TT. */
export function vsopState(series: VsopSeries, jd: number): StateVector {
  const t = (jd - J2000_JD) / DAYS_PER_MILLENNIUM;
  const pos = [0, 0, 0];
  const vel = [0, 0, 0];
  for (let axis = 0; axis < 3; axis++) {
    let tn = 1;
    let dtn = 0; // d(tⁿ)/dt
    series[axis].forEach((terms, n) => {
      let sum = 0;
      let rate = 0;
      for (let k = 0; k < terms.length; k += 3) {
        const arg = terms[k + 1] + terms[k + 2] * t;
        sum += terms[k] * Math.cos(arg);
        rate -= terms[k] * terms[k + 2] * Math.sin(arg);
      }
      pos[axis] += tn * sum;
      vel[axis] += tn * rate + dtn * sum;
      dtn = (n + 1) * tn;
      tn *= t;
    });
    vel[axis] /= DAYS_PER_MILLENNIUM;
  }
  return { position: new Vector3(...pos), velocity: new Vector3(...vel) };
}

/** The ellipse a body would follow from this state if only the Sun pulled on it. */
export function osculatingElements({ position: r, velocity: v }: StateVector, massRatio = 0): StaticOrbitalElements {
  const mu = GM_SUN * (1 + massRatio);
  const dist = r.length();
  const a = 1 / (2 / dist - v.lengthSq() / mu);
  const h = r.clone().cross(v);
  const eVec = v.clone().cross(h).divideScalar(mu).addScaledVector(r, -1 / dist);
  const node = new Vector3(-h.y, h.x, 0).normalize();
  const inPlane = h.clone().normalize().cross(node);
  const deg = (rad: number) => ((rad + TWO_PI) % TWO_PI) / DEG2RAD;
  return {
    a,
    e: eVec.length(),
    iDeg: Math.acos(h.z / h.length()) / DEG2RAD,
    ΩDeg: deg(Math.atan2(node.y, node.x)),
    ωDeg: deg(Math.atan2(eVec.dot(inPlane), eVec.dot(node))),
    periodDays: TWO_PI * Math.sqrt(a ** 3 / mu),
  };
}

/**
 * VSOP87 planet: includes the planets' pulls on each other, which drifting
 * Kepler elements cannot follow (up to ~0.2° for Saturn).
 * `elements` keeps the mean orbit: periods and info rows should not wobble.
 */
export class Vsop87Propagator implements OrbitPropagator {
  readonly kind: PropagatorKind = 'vsop87';
  readonly elements: StaticOrbitalElements;

  constructor(
    private readonly series: VsopSeries,
    meanElements: KeplerElements,
    private readonly massRatio: number,
    readonly source?: PropagatorSource,
  ) {
    this.elements = new KeplerPropagator(meanElements).elements;
  }

  stateAt(jd: number): StateVector {
    return vsopState(this.series, tdtFromUtcJd(jd));
  }

  osculatingElementsAt(jd: number): StaticOrbitalElements {
    return osculatingElements(this.stateAt(jd), this.massRatio);
  }
}
