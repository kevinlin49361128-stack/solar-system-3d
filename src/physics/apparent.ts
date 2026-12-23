import { Vector3 } from 'three';
import type { StateVector } from './types';

/** Speed of light, AU/day. */
export const C_AU_PER_DAY = 173.14463;

/** Light travel time from body to Earth, days. */
export function lightDays(body: StateVector, earth: StateVector): number {
  return body.position.distanceTo(earth.position) / C_AU_PER_DAY;
}

/**
 * Add to a body's true position to get where it appears from Earth: back
 * along its own motion for light time, forward along Earth's for aberration.
 *
 * Uses the velocity instead of evaluating the past, because stepping an N-body
 * simulation backwards would disturb it. The neglected curvature is < 0.1″.
 */
export function apparentShift(body: StateVector, earth: StateVector): Vector3 {
  return earth.velocity.clone().sub(body.velocity).multiplyScalar(lightDays(body, earth));
}
