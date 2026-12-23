import { describe, it, expect } from 'vitest';
import { Vector3 } from 'three';
import { EARTH, PLANETS, SUN } from '../data/bodies';
import { MOON } from '../data/moons';
import { apparentShift } from './apparent';
import { buildNBodyFromDescriptors, NBodyAdapter } from './nbody';
import { tdtFromUtcJd } from './timeScales';
import { osculatingElements } from './vsop87';
import { KeplerPropagator } from './keplerPropagator';
import { J2000_JD } from './constants';

const ARCSEC = 206264.806;

/** JPL Horizons heliocentric geometric positions, J2000 ecliptic: [JD TDB, x, y, z (AU)]. */
const HELIO: Record<string, number[][]> = {
  mercury: [[2388200.5, -0.2610702, -0.3764277, -0.0065856], [2425060.5, -0.2450215, -0.3890639, -0.0092105], [2461920.5, -0.2283702, -0.4007757, -0.0118098], [2466770.5, 0.0212048, -0.4602565, -0.0395673]],
  venus: [[2388200.5, -0.5794252, -0.4312834, 0.0278382], [2425060.5, -0.4539247, -0.5638906, 0.0186349], [2461920.5, -0.2994602, -0.6605354, 0.008199], [2466770.5, -0.0592838, 0.7168099, 0.0132998]],
  earth: [[2388200.5, 0.6072683, -0.8135709, -0.0003017], [2425060.5, 0.12898, -1.0084771, -0.000166], [2461920.5, -0.3835216, -0.9382217, 0.0000641], [2466770.5, 0.9739238, -0.2580991, 0.0000179]],
  mars: [[2388200.5, 0.0389435, -1.4497435, -0.0312545], [2425060.5, -1.5274303, 0.6626676, 0.0516475], [2461920.5, 1.0801743, 0.9742512, -0.0060618], [2466770.5, 0.6422173, 1.3628064, 0.0128422]],
  jupiter: [[2388200.5, -5.4006175, 0.6309226, 0.1187836], [2425060.5, 4.9178394, -0.7155573, -0.1073561], [2461920.5, -5.4385939, 0.1838142, 0.1209209], [2466770.5, -4.3221702, -3.2897288, 0.1104358]],
  saturn: [[2388200.5, 0.0868754, 9.0191839, -0.1634106], [2425060.5, -3.9961939, -9.1502305, 0.3191906], [2461920.5, 7.8530881, 4.8896672, -0.3977531], [2466770.5, -8.7753111, -4.1691701, 0.4216691]],
  uranus: [[2388200.5, 8.2116973, -17.871599, -0.1740042], [2425060.5, 20.0757728, 0.5222208, -0.2588425], [2461920.5, 6.7326613, 18.1189779, -0.0199955], [2466770.5, -11.465409, 14.5224475, 0.2024784]],
  neptune: [[2388200.5, 7.9008327, -29.1416547, 0.4180033], [2425060.5, -25.379052, 16.2154036, 0.2507912], [2461920.5, 29.6743143, 3.285013, -0.7515359], [2466770.5, 24.1665519, 17.424445, -0.9157798]],
};

/** The same from Earth's centre, with light time and stellar aberration (VEC_CORR=LT+S). */
const APPARENT: Record<string, number[][]> = {
  sun: [[2388200.5, -0.6071887, 0.8136303, 0.0003018], [2425060.5, -0.1288814, 1.0084897, 0.000166], [2461920.5, 0.3836135, 0.9381841, -0.0000641], [2466770.5, -0.9738983, 0.258195, -0.000018]],
  mercury: [[2388200.5, -0.868398, 0.4373019, -0.0062684], [2425060.5, -0.3740219, 0.6195036, -0.0090332], [2461920.5, 0.155143, 0.5374715, -0.0118652], [2466770.5, -0.9528633, -0.2020883, -0.0395766]],
  venus: [[2388200.5, -1.1867488, 0.3825002, 0.0281481], [2425060.5, -0.5829403, 0.4446805, 0.0188068], [2461920.5, 0.0840577, 0.2776923, 0.0081369], [2466770.5, -1.0329578, 0.9750122, 0.0132719]],
  mars: [[2388200.5, -0.5683845, -0.6361911, -0.030954], [2425060.5, -1.6562122, 1.6714314, 0.0518182], [2461920.5, 1.4640001, 1.9121728, -0.0061321], [2466770.5, -0.3315216, 1.6208511, 0.0128188]],
  jupiter: [[2388200.5, -6.0077419, 1.4452032, 0.1190911], [2425060.5, 4.7888305, 0.2927331, -0.1071781], [2461920.5, -5.0550814, 1.1221629, 0.1208673], [2466770.5, -5.2964676, -3.031053, 0.110428]],
  saturn: [[2388200.5, -0.5192614, 9.8327947, -0.1631129], [2425060.5, -4.1247676, -8.1419682, 0.3193821], [2461920.5, 8.2372848, 5.8269283, -0.3977994], [2466770.5, -9.7496741, -3.909984, 0.4216752]],
  uranus: [[2388200.5, 7.6056732, -17.0574605, -0.1737014], [2425060.5, 19.9468012, 1.5303594, -0.2586531], [2461920.5, 7.118486, 19.056363, -0.0200657], [2466770.5, -12.4378054, 14.7818318, 0.2024451]],
  neptune: [[2388200.5, 7.2956145, -28.3275666, 0.4183363], [2425060.5, -25.5066193, 17.2259894, 0.250959], [2461920.5, 30.0581131, 4.2211775, -0.7515267], [2466770.5, 23.1918514, 17.6835441, -0.9157258]],
};

const utc = (tt: number) => tt - (tdtFromUtcJd(tt) - tt);
const REST = { position: new Vector3(), velocity: new Vector3() };

describe('apparent places vs JPL Horizons', () => {
  for (const [id, rows] of Object.entries(APPARENT)) {
    it.each(rows)(`${id} JD %f`, (jd, x, y, z) => {
      const earth = EARTH.propagator!.stateAt(utc(jd));
      const body = PLANETS.find((p) => p.id === id)?.propagator!.stateAt(utc(jd)) ?? REST;
      const dir = body.position.clone().sub(earth.position).add(apparentShift(body, earth));
      expect(dir.angleTo(new Vector3(x, y, z)) * ARCSEC).toBeLessThan(4);
    });
  }
});

describe.each(PLANETS)('$id VSOP87 series', (body) => {
  it.each(HELIO[body.id])('matches JPL Horizons at JD %f', (jd, x, y, z) => {
    const { position } = body.propagator!.stateAt(utc(jd));
    expect(position.angleTo(new Vector3(x, y, z)) * ARCSEC).toBeLessThan(4);
    expect(position.length() / Math.hypot(x, y, z)).toBeCloseTo(1, 4);
  });

  it('gives a velocity consistent with its positions', () => {
    const h = 0.05;
    const at = (d: number) => body.propagator!.stateAt(2461397.5 + d);
    const v = at(h).position.sub(at(-h).position).divideScalar(2 * h);
    expect(v.distanceTo(at(0).velocity) / v.length()).toBeLessThan(1e-4);
  });

  it('keeps the orbit line on the planet until the next refit', () => {
    for (const jd of [2378500.5, J2000_JD, 2461397.5]) {
      const el = body.propagator!.osculatingElementsAt!(jd);
      const refit = el.periodDays / 1000;
      for (const [days, max] of [[0, 1e-9], [refit, 1e-5]]) {
        expect(offLineAU(el, body.propagator!.stateAt(jd + days).position) / el.a).toBeLessThan(max);
      }
    }
  });
});

/** Distance from `p` to the ellipse, measured along its radius and off its plane. */
function offLineAU(el: ReturnType<typeof osculatingElements>, p: Vector3): number {
  const D = Math.PI / 180;
  const q = p.clone().applyAxisAngle(new Vector3(0, 0, 1), -el.ΩDeg * D).applyAxisAngle(new Vector3(1, 0, 0), -el.iDeg * D);
  const nu = Math.atan2(q.y, q.x) - el.ωDeg * D;
  return Math.hypot(Math.hypot(q.x, q.y) - el.a * (1 - el.e ** 2) / (1 + el.e * Math.cos(nu)), q.z);
}

describe('osculatingElements', () => {
  it('recovers the elements of a pure two-body orbit', () => {
    const periodDays = 365.2568983 * 5.2 ** 1.5;
    const el = osculatingElements(new KeplerPropagator({
      a: 5.2, e: 0.05, iDeg: 1.3, LDeg: 200, varpiDeg: 14, OmegaDeg: 100, periodDays,
    }).stateAt(J2000_JD));
    expect(el.a).toBeCloseTo(5.2, 5);
    expect(el.e).toBeCloseTo(0.05, 6);
    expect(el.iDeg).toBeCloseTo(1.3, 8);
    expect(el.ΩDeg).toBeCloseTo(100, 6);
    expect(el.ωDeg).toBeCloseTo(274, 4);
    expect(el.periodDays / periodDays).toBeCloseTo(1, 5);
  });
});

describe('N-body started from VSOP87', () => {
  it('keeps Earth on schedule for five years', () => {
    // The 1-day step alone costs ~0.3°. Starting from Earth instead of the
    // Earth–Moon barycentre adds 1–3°.
    for (const start of [2461397.5, 2461404.5, 2461411.5]) {
      const sim = buildNBodyFromDescriptors([SUN, ...PLANETS, MOON], start);
      const end = start + 5 * 365.25;
      const drift = new NBodyAdapter(sim, 'earth', null).stateAt(end).position.angleTo(EARTH.propagator!.stateAt(end).position);
      expect(drift * 180 / Math.PI).toBeLessThan(0.4);
    }
  });
});
