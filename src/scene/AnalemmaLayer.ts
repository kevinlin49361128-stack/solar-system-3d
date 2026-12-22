import {
  BufferGeometry, Float32BufferAttribute, Group, Matrix4, Points, PointsMaterial, Sprite, SpriteMaterial, Vector3,
} from 'three';
import { analemma } from '../physics/analemma';
import { jdToDate } from '../physics/dailyEvents';
import { labelTexture } from './skyLabel';

const DOME_RADIUS = 3900;

interface GroundFrame { cameraPos: Vector3; zenith: Vector3; east: Vector3; north: Vector3 }

/**
 * The Sun's yearly figure-8. Built once in ground coordinates and turned to
 * match the observer each frame, since it stays put while the stars wheel past.
 */
export class AnalemmaLayer {
  readonly object = new Group();
  private jd: number | null = null;
  private builtFor = '';
  private readonly basis = new Matrix4();

  constructor() { this.object.visible = false; }

  /** Clock time to draw for, taken from `jd`; null clears it. */
  setTime(jd: number | null): void {
    this.jd = jd;
    this.builtFor = '';
  }

  getTime(): number | null { return this.jd; }

  /** Middle of the visible part, for aiming the camera. */
  centre(lat: number, lon: number): { azDeg: number; altDeg: number } | null {
    if (this.jd == null) return null;
    const c = new Vector3();
    for (const p of analemma(lat, lon, this.jd)) if (p.up > 0) c.add(new Vector3(p.east, p.north, p.up));
    if (c.lengthSq() === 0) return null;
    c.normalize();
    const deg = 180 / Math.PI;
    return { azDeg: (Math.atan2(c.x, c.y) * deg + 360) % 360, altDeg: Math.asin(c.z) * deg };
  }

  update(frame: GroundFrame | null, loc: { lat: number; lon: number }): void {
    this.object.visible = frame != null && this.jd != null;
    if (!frame || this.jd == null) return;
    const key = `${loc.lat}|${loc.lon}|${this.jd}`;
    if (key !== this.builtFor) {
      this.build(loc.lat, loc.lon, this.jd);
      this.builtFor = key;
    }
    // Right-handed: east × north = zenith.
    this.object.quaternion.setFromRotationMatrix(this.basis.makeBasis(frame.east, frame.north, frame.zenith));
    this.object.position.copy(frame.cameraPos);
  }

  private build(lat: number, lon: number, jd: number): void {
    this.clear();
    // Ground hides whatever is below the horizon.
    const pts = analemma(lat, lon, jd).filter((p) => p.up > 0);
    const at = (p: (typeof pts)[number]) => new Vector3(p.east, p.north, p.up).multiplyScalar(DOME_RADIUS);
    const firsts = pts.filter((p) => jdToDate(p.jd).getUTCDate() === 1).slice(0, 12);
    const dpr = Math.min(window.devicePixelRatio, 2);
    for (const [set, color, size] of [[pts, 0xffb020, 3], [firsts, 0xe02020, 7]] as const) {
      const g = new BufferGeometry();
      g.setAttribute('position', new Float32BufferAttribute(set.flatMap((p) => at(p).toArray()), 3));
      const m = new PointsMaterial({
        color, size: size * dpr, sizeAttenuation: false, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
      });
      const points = new Points(g, m);
      points.renderOrder = 209;
      points.frustumCulled = false;
      this.object.add(points);
    }
    for (const p of firsts) {
      const map = labelTexture(String(jdToDate(p.jd).getUTCMonth() + 1));
      const sprite = new Sprite(new SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false }));
      sprite.position.copy(at(p));
      sprite.center.set(-0.15, 0.5);
      sprite.scale.set((90 * map.image.width) / map.image.height, 90, 1);
      sprite.renderOrder = 210;
      this.object.add(sprite);
    }
  }

  private clear(): void {
    for (const child of [...this.object.children] as Array<Points | Sprite>) {
      this.object.remove(child);
      if (child instanceof Points) child.geometry.dispose();
      const m = child.material as SpriteMaterial | PointsMaterial;
      m.map?.dispose();
      m.dispose();
    }
  }
}
