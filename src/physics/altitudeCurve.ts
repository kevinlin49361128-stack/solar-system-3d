/** One night of a body's altitude, sampled noon to noon at the observer's longitude. */

export type SkyState = 'day' | 'twilight' | 'dark';

export interface AltitudeSample { jd: number; altDeg: number; sky: SkyState }

/** Local mean noon at or before `jd`: a noon-to-noon span keeps the night in one piece. */
export function precedingLocalNoon(jd: number, lonDeg: number): number {
  return Math.floor(jd + lonDeg / 360) - lonDeg / 360;
}

export function skyStateFor(sunAltDeg: number): SkyState {
  if (sunAltDeg > -0.833) return 'day';
  return sunAltDeg > -18 ? 'twilight' : 'dark';
}

export function sampleAltitudeCurve(
  bodyAltAt: (jd: number) => number,
  sunAltAt: (jd: number) => number,
  startJd: number,
  stepMinutes = 10,
): AltitudeSample[] {
  const n = Math.round(1440 / stepMinutes);
  return Array.from({ length: n + 1 }, (_, i) => {
    const jd = startJd + i / n;
    return { jd, altDeg: bodyAltAt(jd), sky: skyStateFor(sunAltAt(jd)) };
  });
}

/** Merge consecutive samples with the same sky state into [from, to] JD spans. */
export function skySpans(samples: readonly AltitudeSample[]): Array<{ sky: SkyState; from: number; to: number }> {
  const out: Array<{ sky: SkyState; from: number; to: number }> = [];
  for (const s of samples) {
    const last = out[out.length - 1];
    if (last) last.to = s.jd;
    if (!last || last.sky !== s.sky) out.push({ sky: s.sky, from: s.jd, to: s.jd });
  }
  return out;
}
