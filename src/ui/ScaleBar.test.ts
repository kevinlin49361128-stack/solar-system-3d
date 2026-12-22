import { describe, it, expect } from 'vitest';
import { pickScaleBar } from './ScaleBar';

describe('pickScaleBar', () => {
  it.each([
    [1 / 100, 140, '1 AU', 100],
    [0.001, 140, '0.1 AU', 100],
    [1, 140, '100 AU', 100],
    [2 / 140, 140, '2 AU', 140],
  ])('%f AU/px → %s', (auPerPx, maxPx, label, px) => {
    const r = pickScaleBar(auPerPx, maxPx);
    expect(r.label).toBe(label);
    expect(r.px).toBeCloseTo(px, 3);
  });

  it('switches to km close in, and the bar length still matches the label', () => {
    const kmPerPx = 100;
    const r = pickScaleBar(kmPerPx / 149597870.7);
    expect(r.label).toBe('10,000 km');
    expect(r.px).toBeCloseTo(100, 3);
  });

  it('never exceeds the available width', () => {
    for (let e = -9; e < 4; e += 0.13) {
      const { px } = pickScaleBar(Math.pow(10, e));
      expect(px).toBeLessThanOrEqual(140.001);
      expect(px).toBeGreaterThan(50);
    }
  });
});
