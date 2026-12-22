import {
  BufferGeometry, CanvasTexture, Float32BufferAttribute, Group, Line, LineBasicMaterial,
  Points, PointsMaterial, Sprite, SpriteMaterial, SRGBColorSpace,
} from 'three';
import { eclipticToScene } from '../physics/frame';
import type { TracePoint } from '../physics/retrograde';

// Just inside the star sphere (4000) so stars never hide the path.
const DOME_RADIUS = 3950;
// Linear RGB of #3d9bff and #ff8a1f.
const PROGRADE = [0.047, 0.328, 1.0];
const RETROGRADE = [1.0, 0.254, 0.014];

/** Draws one planet's path across the stars, with the backward stretch in orange. */
export class RetrogradeLayer {
  readonly object = new Group();

  /** `labels` go at the trace points nearest their dates; dots mark each `dotJds`. */
  show(trace: readonly TracePoint[], labels: ReadonlyArray<{ jd: number; text: string }>, dotJds: readonly number[]): void {
    this.clear();
    const pos: number[] = [], col: number[] = [];
    for (const p of trace) {
      const v = eclipticToScene(p.dir).multiplyScalar(DOME_RADIUS);
      pos.push(v.x, v.y, v.z);
      col.push(...(p.retrograde ? RETROGRADE : PROGRADE));
    }
    const line = new BufferGeometry();
    line.setAttribute('position', new Float32BufferAttribute(pos, 3));
    line.setAttribute('color', new Float32BufferAttribute(col, 3));
    this.object.add(new Line(line, new LineBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, toneMapped: false,
    })));
    // WebGL lines are always 1 px wide; beads on the same vertices give the
    // path enough weight to tell its two colours apart.
    const dpr = Math.min(window.devicePixelRatio, 2);
    this.object.add(new Points(line, new PointsMaterial({
      vertexColors: true, size: 3 * dpr, sizeAttenuation: false, transparent: true, depthWrite: false, toneMapped: false,
    })));

    const nearest = (jd: number) => trace.reduce((a, b) => (Math.abs(b.jd - jd) < Math.abs(a.jd - jd) ? b : a));
    const dots = new BufferGeometry();
    dots.setAttribute('position', new Float32BufferAttribute(dotJds.flatMap((jd) => {
      const v = eclipticToScene(nearest(jd).dir).multiplyScalar(DOME_RADIUS);
      return [v.x, v.y, v.z];
    }), 3));
    this.object.add(new Points(dots, new PointsMaterial({
      color: 0xffffff, size: 5 * dpr, sizeAttenuation: false, transparent: true, depthWrite: false, toneMapped: false,
    })));

    for (const { jd, text } of labels) {
      const map = labelTexture(text);
      const sprite = new Sprite(new SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false }));
      sprite.position.copy(eclipticToScene(nearest(jd).dir).multiplyScalar(DOME_RADIUS));
      sprite.center.set(-0.04, 0.5);
      const h = 90;
      sprite.scale.set((h * map.image.width) / map.image.height, h, 1);
      sprite.renderOrder = 210;
      this.object.add(sprite);
    }
  }

  clear(): void {
    for (const child of [...this.object.children]) {
      this.object.remove(child);
      const o = child as Line | Points | Sprite;
      if (!(o instanceof Sprite)) o.geometry.dispose();
      const m = o.material as SpriteMaterial | LineBasicMaterial | PointsMaterial;
      if ('map' in m) m.map?.dispose();
      m.dispose();
    }
  }
}

function labelTexture(text: string): CanvasTexture {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const font = '32px "Noto Sans TC", "PingFang TC", sans-serif';
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(text).width) + 16;
  canvas.height = 48;
  ctx.font = font; // resizing a canvas resets its state
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd9b8';
  ctx.shadowColor = '#000';
  ctx.shadowBlur = 6;
  ctx.fillText(text, 8, 24);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}
