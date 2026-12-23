import { describe, it, expect } from 'vitest';
import { Vector3 } from 'three';
import { observerEcliptic, dirToAltAz } from './topocentric';
import { eclipticDateToJ2000, precessionInRaRad } from './precession';
import { J2000_JD } from './constants';
import { PLANETS } from '../data/bodies';
import { MOON } from '../data/moons';
import { solarSpherical, nutationInLongitudeDeg } from './solarPosition';
import { moonPositionEcliptic } from './lunarPosition';
import { apparentShift } from './apparent';
import { tdtFromUtcJd } from './timeScales';

/**
 * Airless apparent az/el from JPL Horizons for Kaohsiung (120.3014°E,
 * 22.6273°N). Every body must agree at once: a frame mix-up shows as one
 * group being ~0.37° off while the other looks fine.
 */
const JPL: Record<number, Record<string, [az: number, el: number]>> = {
  2461265.24017: {
    sun: [36.073469, -45.003115], moon: [35.009997, -45.224313], jupiter: [43.449909, -36.112057],
    mars: [63.212600, -2.077799], venus: [316.963802, -64.668337], saturn: [123.179498, 57.971122],
  },
  2461387.0: {
    sun: [257.360167, -36.821564], moon: [245.753241, -1.715627], jupiter: [59.975025, -27.701744],
    mars: [55.100762, -35.615272], venus: [311.260731, -73.033778], saturn: [212.318590, 64.681618],
  },
  2461387.25: {
    sun: [97.251257, -60.711796], moon: [272.298992, -79.177005], jupiter: [97.975191, 52.982319],
    mars: [95.453769, 44.132273], venus: [95.513459, -15.979338], saturn: [276.028698, -12.088659],
  },
};
const D = Math.PI / 180;

function separationDeg([az1, el1]: [number, number], [az2, el2]: [number, number]): number {
  const v = (az: number, el: number) => new Vector3(Math.cos(el * D) * Math.cos(az * D), Math.cos(el * D) * Math.sin(az * D), Math.sin(el * D));
  return v(az1, el1).angleTo(v(az2, el2)) / D;
}

describe('observer frame vs JPL Horizons', () => {
  const at = (id: string, jd: number) => PLANETS.find((p) => p.id === id)!.propagator!.stateAt(jd);
  const rest = { position: new Vector3(), velocity: new Vector3() };
  for (const [key, bodies] of Object.entries(JPL)) {
    const jd = Number(key);
    it.each(Object.entries(bodies))(`${key} %s matches`, (id, want) => {
      const f = observerEcliptic(22.6273, 120.3014, jd);
      const earth = at('earth', jd);
      const body = id === 'sun' ? rest : id === 'moon' ? MOON.propagator!.stateAt(jd) : at(id, jd);
      const pos = body.position.clone();
      if (id !== 'moon') pos.sub(earth.position).add(apparentShift(body, earth));
      const a = dirToAltAz(pos.sub(f.position), f.zenith, f.east, f.north);
      expect(separationDeg([a.azRad / D, a.altRad / D], want))
        // What remains is mostly nutation, which the horizon frame leaves out.
        .toBeLessThan(0.007);
    });
  }
});

describe('precession', () => {
  it('is the identity at J2000', () => {
    const v = new Vector3(0.3, -0.5, 0.8);
    expect(eclipticDateToJ2000(v, J2000_JD).distanceTo(v)).toBeLessThan(1e-6);
    expect(precessionInRaRad(J2000_JD)).toBe(0);
  });

  it('moves the equinox by 1.397° in a century', () => {
    const v = eclipticDateToJ2000(new Vector3(1, 0, 0), J2000_JD + 36525);
    // The of-date equinox lies west of the J2000 one.
    expect(Math.atan2(v.y, v.x) / D).toBeCloseTo(-1.397, 2);
  });
});

/** Horizons geocentric apparent ecliptic-of-date: [JD UT, Sun lon, Moon lon, Moon lat]. */
const GEO: Array<[number, number, number, number]> = [
  [2459947.5, 282.32187, 58.60218, 1.47836],
  [2460064.5, 39.40983, 152.50194, 4.64347],
  [2460181.5, 151.56537, 248.76180, -3.45073],
  [2460298.5, 267.81721, 0.71289, -1.89708],
  [2460415.5, 25.51851, 106.26851, 5.28661],
  [2460532.5, 137.87040, 198.88734, -1.00579],
  [2460649.5, 253.33816, 297.59906, -4.61165],
  [2460766.5, 11.51459, 47.39044, 4.04475],
  [2460883.5, 124.24087, 151.67294, 1.53956],
  [2461000.5, 238.92269, 246.71035, -4.94685],
  [2461117.5, 357.39852, 343.85352, 0.44751],
  [2461234.5, 110.64545, 90.77188, 4.45520],
  [2461351.5, 224.58736, 197.98108, -3.91700],
  [2461468.5, 343.17624, 294.31449, -2.32418],
  [2461585.5, 97.06670, 28.46615, 5.06172],
  [2461702.5, 210.35064, 137.03323, -0.81593],
  [2461819.5, 328.84645, 246.71644, -4.32521],
  [2461936.5, 83.47351, 340.53704, 3.82594],
  [2462053.5, 196.22817, 76.12818, 2.69968],
];

describe('Sun and Moon series vs JPL Horizons', () => {
  const arcsec = (a: number, b: number) => Math.abs(((a - b + 540) % 360 + 360) % 360 - 180) * 3600;
  it.each(GEO)('JD %f', (jdUt, sunLon, moonLon, moonLat) => {
    const tt = tdtFromUtcJd(jdUt);
    const m = moonPositionEcliptic(tt);
    expect(arcsec(solarSpherical(tt).lambdaDeg, sunLon)).toBeLessThan(15);
    expect(arcsec(Math.atan2(m.y, m.x) / D + nutationInLongitudeDeg(tt), moonLon)).toBeLessThan(12);
    expect(arcsec(Math.asin(m.z / m.length()) / D, moonLat)).toBeLessThan(4);
  });
});
