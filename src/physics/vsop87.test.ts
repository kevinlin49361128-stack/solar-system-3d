import { describe, it, expect } from 'vitest';
import { Vector3 } from 'three';
import { JUPITER, SATURN } from '../data/bodies';
import { osculatingElements } from './vsop87';
import { KeplerPropagator } from './keplerPropagator';
import { J2000_JD } from './constants';

const ARCSEC = 206264.806;

/** JPL Horizons heliocentric geometric vectors, J2000 ecliptic: [JD TDB, x, y, z (AU), vx, vy, vz (AU/d)]. */
const JPL = {
  jupiter: [
    [2378500.5, -0.0600622, 5.1333938, -0.0191079, -0.0076394, 0.0002631, 0.0001706],
    [2389849.5, 2.7895375, -4.2786652, -0.0454613, 0.0062379, 0.0044849, -0.0001581],
    [2401198.5, -5.3977967, 0.627731, 0.1186868, -0.000965, -0.0071514, 0.0000505],
    [2412547.5, 4.0002828, 2.9402887, -0.1017115, -0.0045628, 0.0064453, 0.0000761],
    [2423896.5, -1.6082385, -5.0821857, 0.0568646, 0.0071027, -0.0019295, -0.0001514],
    [2435245.5, -3.0634123, 4.3046141, 0.0509551, -0.0062436, -0.0040219, 0.0001564],
    [2446594.5, 4.6911682, -1.7143204, -0.0979707, 0.002492, 0.0074455, -0.0000866],
    [2457943.5, -4.9408845, -2.3007597, 0.1201124, 0.0030967, -0.006491, -0.0000424],
    [2469292.5, 1.4371274, 4.8532917, -0.0524365, -0.0073386, 0.0024948, 0.0001537],
  ],
  saturn: [
    [2378500.5, -5.7047817, 7.0959842, 0.0992096, -0.004664, -0.003509, 0.0002465],
    [2389849.5, -8.0034722, 4.5997583, 0.2351748, -0.0030757, -0.0048495, 0.0002079],
    [2401198.5, -9.2851271, 1.4958883, 0.3411692, -0.0011877, -0.0055294, 0.0001451],
    [2412547.5, -9.4050469, -1.7911848, 0.4044875, 0.00074, -0.0054898, 0.0000673],
    [2423896.5, -8.4299906, -4.8926145, 0.4202339, 0.0025091, -0.0048437, -0.0000148],
    [2435245.5, -6.5213266, -7.4396641, 0.3892352, 0.0038884, -0.0036969, -0.0000898],
    [2446594.5, -3.8885968, -9.2004426, 0.3150297, 0.0048412, -0.0021852, -0.0001539],
    [2457943.5, -0.8815889, -10.0184093, 0.2092212, 0.0052552, -0.0005112, -0.0002005],
    [2469292.5, 2.2453984, -9.7799958, 0.0800537, 0.005131, 0.001237, -0.0002262],
  ],
};

describe.each([JUPITER, SATURN])('$id VSOP87 series vs JPL Horizons', (body) => {
  it.each(JPL[body.id as keyof typeof JPL])('JD %f', (jd, x, y, z, vx, vy, vz) => {
    const { position, velocity } = body.propagator!.stateAt(jd);
    const want = new Vector3(x, y, z);
    expect(position.angleTo(want) * ARCSEC).toBeLessThan(6);
    expect(Math.abs(position.length() - want.length())).toBeLessThan(1.5e-4);
    expect(velocity.distanceTo(new Vector3(vx, vy, vz)) / velocity.length()).toBeLessThan(5e-4);
  });

  it('keeps the orbit line on the planet until the next refit', () => {
    for (const jd of [2378500.5, J2000_JD, 2461397.5]) {
      const el = body.propagator!.osculatingElementsAt!(jd);
      for (const [days, maxAU] of [[0, 1e-9], [30, 2e-5]]) {
        expect(offLineAU(el, body.propagator!.stateAt(jd + days).position)).toBeLessThan(maxAU);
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
