import { describe, it, expect } from 'vitest';
import { twoline2satrec, propagate } from 'satellite.js';
import { predictVisiblePasses, isSunlit, tleAgeDays } from './satellitePasses';
import { jdFromDate } from './constants';
import { temeToEclipticJ2000 } from './precession';
import { observerEcliptic, dirToAltAz } from './topocentric';

const ISS = twoline2satrec(
  '1 25544U 98067A   26356.22095566  .00004199  00000+0  81655-4 0  9998',
  '2 25544  51.6325  89.4313 0006828 155.0755 205.0565 15.49947863600908',
);
const TIANGONG = twoline2satrec(
  '1 48274U 21035A   26356.20789211  .00007771  00000+0  99664-4 0  9997',
  '2 48274  41.4697 259.3456 0005313 101.8702 258.2732 15.59379828322534',
);
const HUBBLE = twoline2satrec(
  '1 20580U 90037B   26355.98453271  .00002442  00000+0  68023-4 0  9998',
  '2 20580  28.4719 235.1791 0002348  72.7088 287.3766 15.32670353817397',
);
const TAIPEI = { latDeg: 25.033, lonDeg: 121.565 };
const jd = (iso: string) => jdFromDate(new Date(`${iso}+08:00`));
const secondsApart = (a: number, b: number) => Math.abs(a - b) * 86400;

/** Heavens-Above, Taipei, "visible only", read 2026-12-22 with same-day elements. */
describe('visible passes vs Heavens-Above', () => {
  const from = (rec: typeof ISS, start: string, days: number, standardMag: number) =>
    predictVisiblePasses(rec, { ...TAIPEI, startJd: jd(start), days, standardMag });

  it.each([
    ['Hubble', HUBBLE, 1.5, [
      ['2026-12-23T18:34:07', '2026-12-23T18:37:04', '2026-12-23T18:39:52', 23, 2.7],
      ['2026-12-24T18:00:20', '2026-12-24T18:03:21', '2026-12-24T18:06:23', 24, 2.7],
    ]],
    ['Tiangong', TIANGONG, 0.4, [
      ['2026-12-25T18:20:42', '2026-12-25T18:22:24', '2026-12-25T18:22:24', 18, -0.3],
    ]],
    ['ISS', ISS, -1.8, []],
  ] as const)('%s: same passes, within 10 s and 1°', (_n, rec, mag, want) => {
    const got = from(rec, '2026-12-22T20:00:00', 3.5, mag);
    expect(got.length).toBe(want.length);
    want.forEach(([start, peak, end, alt, m], i) => {
      expect(secondsApart(got[i].start.jd, jd(start))).toBeLessThan(10);
      expect(secondsApart(got[i].peak.jd, jd(peak))).toBeLessThan(10);
      expect(secondsApart(got[i].end.jd, jd(end))).toBeLessThan(10);
      expect(Math.abs(got[i].peak.altDeg - alt)).toBeLessThan(1);
      expect(Math.abs(got[i].magnitude! - m)).toBeLessThan(0.7);
    });
  });

  it('flags a pass that fades into shadow', () => {
    const [first, second] = from(HUBBLE, '2026-12-22T20:00:00', 2.5, 1.5);
    expect(first.endsInShadow).toBe(true);
    expect(second.endsInShadow).toBe(false);
  });
});

describe('helpers', () => {
  it('puts a low satellite behind Earth in shadow and one in front in sunlight', () => {
    const sun = { x: 1, y: 0, z: 0 };
    expect(isSunlit({ x: -6800, y: 0, z: 0 }, sun)).toBe(false);
    expect(isSunlit({ x: 6800, y: 0, z: 0 }, sun)).toBe(true);
    expect(isSunlit({ x: -1000, y: 6800, z: 0 }, sun)).toBe(true);
  });
  it('measures element age both ways', () => {
    expect(tleAgeDays(ISS, ISS.jdsatepoch + 12)).toBeCloseTo(12);
    expect(tleAgeDays(ISS, ISS.jdsatepoch - 12)).toBeCloseTo(12);
  });
});

describe('scene frame', () => {
  it('draws the satellite where the prediction points', () => {
    const { peak } = predictVisiblePasses(HUBBLE, { ...TAIPEI, startJd: jd('2026-12-22T20:00:00'), days: 2 })[0];
    const r = propagate(HUBBLE, new Date((peak.jd - 2440587.5) * 86400000))!.position as { x: number; y: number; z: number };
    const f = observerEcliptic(TAIPEI.latDeg, TAIPEI.lonDeg, peak.jd);
    // The scene's Earth is a sphere, which moves the site ~16 km and a LEO
    // satellite ~0.4°. Use the ellipsoid here so only the frame is on trial.
    const phi = TAIPEI.latDeg * Math.PI / 180;
    const e2 = 0.00669437999;
    const n = 6378.137 / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
    const outward = f.zenith.clone().multiplyScalar(Math.cos(phi)).addScaledVector(f.north, -Math.sin(phi));
    const pole = f.zenith.clone().multiplyScalar(Math.sin(phi)).addScaledVector(f.north, Math.cos(phi));
    const site = outward.multiplyScalar(n * Math.cos(phi)).addScaledVector(pole, n * (1 - e2) * Math.sin(phi));
    const a = dirToAltAz(temeToEclipticJ2000(r, peak.jd).sub(site), f.zenith, f.east, f.north);
    expect(Math.abs(a.altRad * 180 / Math.PI - peak.altDeg)).toBeLessThan(0.02);
    expect(Math.abs(a.azRad * 180 / Math.PI - peak.azDeg)).toBeLessThan(0.02);
  });
});
