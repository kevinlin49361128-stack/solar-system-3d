import { describe, it, expect } from 'vitest';
import { analemma, equationOfTimeMin, localMeanNoon } from './analemma';
import { jdToDate } from './dailyEvents';

const day = (jd: number) => jdToDate(jd).toISOString().slice(5, 10);
const JD = 2461397; // 2026-12-22 12:00 UTC

describe('analemma', () => {
  // JPL Horizons local apparent hour angle at Greenwich, 12:00 UT: the four
  // turning points of the 2026 equation of time, in seconds.
  it.each([
    ['02-11', -850.43], ['05-14', 220.47], ['07-26', -393.89], ['11-03', 986.80],
  ])('matches JPL on %s within 1 s', (date, seconds) => {
    const p = analemma(51.48, 0, JD).find((q) => day(q.jd) === date)!;
    expect(Math.abs(equationOfTimeMin(p, 51.48, 0) * 60 - seconds)).toBeLessThan(1);
  });

  it('gives the same equation of time from any site', () => {
    const at = (lat: number, lon: number) =>
      analemma(lat, lon, localMeanNoon(JD, lon)).map((p) => equationOfTimeMin(p, lat, lon));
    const ref = at(51.48, 0);
    // Local noon elsewhere is up to half a day away, worth ~15 s at most.
    for (const site of [at(22.63, 120.3), at(-33.9, 151.2)]) {
      site.forEach((m, i) => expect(Math.abs(m - ref[i])).toBeLessThan(0.3));
    }
  });

  it('spans twice the obliquity in altitude at noon', () => {
    const alts = analemma(51.48, 0, JD).map((p) => Math.asin(p.up) * 180 / Math.PI);
    expect(Math.max(...alts)).toBeCloseTo(90 - 51.48 + 23.44, 0);
    expect(Math.min(...alts)).toBeCloseTo(90 - 51.48 - 23.44, 0);
  });

  it('closes on itself and passes through the Sun\'s current place', () => {
    const jd = JD + 0.137;
    const pts = analemma(22.63, 120.3, jd);
    expect(pts.some((p) => Math.abs(p.jd - jd) < 1e-6)).toBe(true);
    const a = pts[0], b = pts[pts.length - 1];
    expect(Math.hypot(a.east - b.east, a.north - b.north, a.up - b.up)).toBeLessThan(0.005);
  });
});

describe('localMeanNoon', () => {
  it.each([0, 120.3, -155.5])('is 12:00 local mean time at longitude %f, within half a day', (lon) => {
    const noon = localMeanNoon(JD + 0.3, lon);
    const local = noon + lon / 360;
    expect(local).toBeCloseTo(Math.round(local), 6); // integer JD is noon
    expect(Math.abs(noon - (JD + 0.3))).toBeLessThanOrEqual(0.5);
  });
});
