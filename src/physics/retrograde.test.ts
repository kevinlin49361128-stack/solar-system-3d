import { describe, it, expect } from 'vitest';
import { nextRetrograde, retrogradeTrace, longitudeRate } from './retrograde';
import { PLANETS } from '../data/bodies';
import { jdFromDate } from './constants';

const at = (id: string) => (jd: number) => PLANETS.find((p) => p.id === id)!.propagator!.stateAt(jd).position;
const jd = (day: string) => jdFromDate(new Date(`${day}T12:00:00Z`));

describe('nextRetrograde', () => {
  // Published station dates (geocentric ecliptic longitude).
  it.each([
    ['mars', '2024-10-01', '2024-12-06', '2025-02-24'],
    ['mars', '2026-12-22', '2027-01-10', '2027-04-01'],
    ['jupiter', '2024-08-01', '2024-10-09', '2025-02-04'],
    ['saturn', '2025-05-01', '2025-07-13', '2025-11-28'],
    ['mercury', '2025-02-01', '2025-03-15', '2025-04-07'],
  ])('%s from %s: %s → %s', (id, from, start, end) => {
    const r = nextRetrograde(at(id), at('earth'), jd(from))!;
    expect(Math.abs(r.startJd - jd(start))).toBeLessThan(1.5);
    expect(Math.abs(r.endJd - jd(end))).toBeLessThan(1.5);
  });

  it('returns the same loop when asked from inside it', () => {
    const before = nextRetrograde(at('mars'), at('earth'), jd('2024-10-01'))!;
    const during = nextRetrograde(at('mars'), at('earth'), jd('2025-01-15'))!;
    expect(during.startJd).toBeCloseTo(before.startJd, 2);
    expect(during.endJd).toBeCloseTo(before.endJd, 2);
  });
});

describe('retrogradeTrace', () => {
  it('flags exactly the backward-moving stretch', () => {
    const r = nextRetrograde(at('mars'), at('earth'), jd('2026-12-22'))!;
    const trace = retrogradeTrace(at('mars'), at('earth'), r);
    expect(trace[0].retrograde).toBe(false);
    expect(trace[trace.length - 1].retrograde).toBe(false);
    for (const p of trace.filter((_, i) => i % 20 === 0)) {
      expect(longitudeRate(at('mars'), at('earth'), p.jd) < 0).toBe(p.retrograde);
    }
  });
});
