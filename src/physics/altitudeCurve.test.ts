import { describe, it, expect } from 'vitest';
import { precedingLocalNoon, sampleAltitudeCurve, skySpans, skyStateFor } from './altitudeCurve';

describe('precedingLocalNoon', () => {
  // Taipei (121.5°E): local mean noon is 03:54 UT, i.e. JD fraction ≈ .6625.
  it('keeps both sides of local midnight in the same night', () => {
    const evening = 2461397.0; // 20:06 local
    const smallHours = 2461397.4; // 05:42 local next day
    expect(precedingLocalNoon(evening, 121.5)).toBeCloseTo(2461396.6625, 6);
    expect(precedingLocalNoon(smallHours, 121.5)).toBeCloseTo(2461396.6625, 6);
  });
  it('rolls over at local noon', () => {
    expect(precedingLocalNoon(2461397.67, 121.5)).toBeCloseTo(2461397.6625, 6);
  });
});

describe('sampleAltitudeCurve', () => {
  const sun = (jd: number) => 60 * Math.cos(2 * Math.PI * jd);
  const samples = sampleAltitudeCurve((jd) => -sun(jd), sun, 1000);

  it('covers exactly one day, both ends included', () => {
    expect(samples.length).toBe(145);
    expect(samples[144].jd - samples[0].jd).toBeCloseTo(1, 9);
  });
  it('yields contiguous day → twilight → dark → twilight → day spans', () => {
    const spans = skySpans(samples);
    expect(spans.map((s) => s.sky)).toEqual(['day', 'twilight', 'dark', 'twilight', 'day']);
    spans.slice(1).forEach((s, i) => expect(s.from).toBe(spans[i].to));
  });
});

describe('skyStateFor', () => {
  it('uses the refraction-corrected horizon and astronomical dark', () => {
    expect([0, -0.9, -17.9, -18.1].map(skyStateFor)).toEqual(['day', 'twilight', 'twilight', 'dark']);
  });
});
