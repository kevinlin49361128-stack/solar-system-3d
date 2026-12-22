import { Vector3 } from 'three';
import { bisect } from './syzygy';

/**
 * Apparent (geocentric) motion of a planet against the stars, and the
 * stretches where Earth overtakes it (or is overtaken) and it backs up.
 * Works in the J2000 ecliptic, so paths line up with the star map.
 */

export type PositionAt = (jd: number) => Vector3;

export interface Retrograde { startJd: number; endJd: number }

/** Mars has the longest wait between retrogrades, ~780 days, plus the loop itself. */
const SEARCH_DAYS = 900;

export function geocentricDirection(planetAt: PositionAt, earthAt: PositionAt, jd: number): Vector3 {
  return planetAt(jd).clone().sub(earthAt(jd)).normalize();
}

/** Rate of ecliptic longitude, degrees per day. Negative while retrograde. */
export function longitudeRate(planetAt: PositionAt, earthAt: PositionAt, jd: number): number {
  const h = 0.25;
  const lon = (t: number) => {
    const d = geocentricDirection(planetAt, earthAt, t);
    return Math.atan2(d.y, d.x) * 180 / Math.PI;
  };
  let delta = lon(jd + h) - lon(jd - h);
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  return delta / (2 * h);
}

/** The retrograde in progress at `jd`, or the next one. Null if none within the search span. */
export function nextRetrograde(planetAt: PositionAt, earthAt: PositionAt, jd: number): Retrograde | null {
  const rate = (t: number) => longitudeRate(planetAt, earthAt, t);
  const step = 2; // Mercury's retrogrades last ~3 weeks
  let start: number | null = null;
  if (rate(jd) < 0) {
    let t = jd;
    while (rate(t) < 0 && jd - t < 250) t -= step;
    start = bisect((x) => -rate(x), t, t + step);
  }
  let prev = rate(jd);
  for (let t = jd + step; t <= jd + SEARCH_DAYS; t += step) {
    const cur = rate(t);
    if (start == null && prev >= 0 && cur < 0) start = bisect((x) => -rate(x), t - step, t);
    else if (start != null && prev < 0 && cur >= 0) return { startJd: start, endJd: bisect(rate, t - step, t) };
    prev = cur;
  }
  return null;
}

export interface TracePoint { jd: number; dir: Vector3; retrograde: boolean }

/** Sampled path covering the whole loop plus enough either side to see it turn. */
export function retrogradeTrace(
  planetAt: PositionAt, earthAt: PositionAt, r: Retrograde, samples = 600,
): TracePoint[] {
  const pad = (r.endJd - r.startJd) * 0.7;
  const from = r.startJd - pad;
  const span = r.endJd + pad - from;
  return Array.from({ length: samples + 1 }, (_, i) => {
    const jd = from + (span * i) / samples;
    return {
      jd, dir: geocentricDirection(planetAt, earthAt, jd), retrograde: jd >= r.startJd && jd <= r.endJd,
    };
  });
}
