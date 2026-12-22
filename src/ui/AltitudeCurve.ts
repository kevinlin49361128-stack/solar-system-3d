import { t, getLang } from '../i18n';
import {
  sampleAltitudeCurve, precedingLocalNoon, skySpans, type AltitudeSample, type SkyState,
} from '../physics/altitudeCurve';
import { jdToDate } from '../physics/dailyEvents';

const W = 216, H = 124;
const PLOT = { left: 26, right: 212, top: 18, bottom: 106 };
const USEFUL_ALT_DEG = 30;
const LINE = '#5db1ff';
const INK_DIM = 'rgba(200,215,235,0.7)';
const SKY_FILL: Record<SkyState, string> = {
  day: 'rgba(255,255,255,0.13)', twilight: 'rgba(255,255,255,0.06)', dark: 'rgba(0,0,0,0.25)',
};

export interface AltitudeCurveInput {
  bodyId: string;
  bodyName: string;
  jd: number;
  latDeg: number;
  lonDeg: number;
  bodyAltAt: (jd: number) => number;
  sunAltAt: (jd: number) => number;
}

/**
 * Altitude-through-the-night chart. The info panel refreshes on every clock
 * tick, so the curve is rebuilt only when the night, place, body or language
 * changes; ticks just move the "now" marker and leave the hover state alone.
 */
export class AltitudeCurve {
  readonly el = document.createElement('div');
  private key = '';
  private samples: AltitudeSample[] = [];
  private lonDeg = 0;

  constructor() {
    this.el.className = 'altitude-curve';
    this.el.addEventListener('pointermove', (e) => {
      const box = this.el.querySelector('svg')?.getBoundingClientRect();
      if (!box) return;
      const x = ((e.clientX - box.left) / box.width) * W;
      this.select(Math.round(((x - PLOT.left) / (PLOT.right - PLOT.left)) * (this.samples.length - 1)));
    });
    this.el.addEventListener('pointerleave', () => this.select(null));
    this.el.addEventListener('focusout', () => this.select(null));
    this.el.addEventListener('keydown', (e) => {
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      // Arrow keys also drive the camera.
      e.preventDefault();
      e.stopPropagation();
      this.select((this.selected ?? this.nearestTo(this.nowJd)) + step);
    });
  }

  private selected: number | null = null;
  private nowJd = 0;

  update(input: AltitudeCurveInput): void {
    this.nowJd = input.jd;
    const start = precedingLocalNoon(input.jd, input.lonDeg);
    const key = [input.bodyId, getLang(), start.toFixed(4), input.latDeg, input.lonDeg].join('|');
    if (key !== this.key) {
      this.key = key;
      this.lonDeg = input.lonDeg;
      this.selected = null;
      this.samples = sampleAltitudeCurve(input.bodyAltAt, input.sunAltAt, start);
      this.build(input.bodyName);
    }
    const x = String(this.x(input.jd));
    const now = this.el.querySelector('[data-role="now"]');
    now?.setAttribute('x1', x);
    now?.setAttribute('x2', x);
  }

  private x(jd: number): number {
    return PLOT.left + (jd - this.samples[0].jd) * (PLOT.right - PLOT.left);
  }

  private y(altDeg: number): number {
    return PLOT.bottom - (Math.max(0, altDeg) / 90) * (PLOT.bottom - PLOT.top);
  }

  private nearestTo(jd: number): number {
    return Math.round((jd - this.samples[0].jd) * (this.samples.length - 1));
  }

  private clock(jd: number): string {
    return jdToDate(jd + this.lonDeg / 360 + 30 / 86400).toISOString().slice(11, 16);
  }

  private build(bodyName: string): void {
    const height = PLOT.bottom - PLOT.top;
    const bands = skySpans(this.samples).map((s) => {
      const x = this.x(s.from), w = this.x(s.to) - x;
      const label = w > 34 ? `<text x="${x + w / 2}" y="${PLOT.top - 6}" text-anchor="middle">${t(`curve.${s.sky}`)}</text>` : '';
      return `<rect x="${x}" y="${PLOT.top}" width="${w}" height="${height}" fill="${SKY_FILL[s.sky]}"/>${label}`;
    }).join('');
    const yTicks = [0, 60, 90].map((a) =>
      `<line x1="${PLOT.left}" x2="${PLOT.right}" y1="${this.y(a)}" y2="${this.y(a)}" stroke="rgba(200,215,235,0.15)"/>` +
      `<text x="${PLOT.left - 4}" y="${this.y(a) + 3}" text-anchor="end">${a}°</text>`).join('');
    const xTicks = [0, 6, 12, 18, 24].map((h) => {
      const x = PLOT.left + (h / 24) * (PLOT.right - PLOT.left);
      const anchor = h === 0 ? 'start' : h === 24 ? 'end' : 'middle';
      return `<text x="${x}" y="${PLOT.bottom + 13}" text-anchor="${anchor}">${String((12 + h) % 24).padStart(2, '0')}:00</text>`;
    }).join('');
    const y30 = this.y(USEFUL_ALT_DEG);

    this.el.innerHTML =
      `<svg viewBox="0 0 ${W} ${H}" role="img" tabindex="0" font-size="10" fill="${INK_DIM}">` +
        bands + yTicks + xTicks +
        `<line x1="${PLOT.left}" x2="${PLOT.right}" y1="${y30}" y2="${y30}" stroke="${INK_DIM}" stroke-width="1.5" stroke-dasharray="6 4"/>` +
        `<text x="${PLOT.left - 4}" y="${y30 + 3}" text-anchor="end">${USEFUL_ALT_DEG}°</text>` +
        this.curvePaths() +
        `<line data-role="now" y1="${PLOT.top}" y2="${PLOT.bottom}" stroke="#ffcc40" stroke-width="1.5"/>` +
        `<g data-role="cursor" visibility="hidden">` +
          `<line y1="${PLOT.top}" y2="${PLOT.bottom}" stroke="${INK_DIM}"/>` +
          `<circle r="4" fill="${LINE}" stroke="#0a1020" stroke-width="2"/>` +
        `</g>` +
      `</svg>` +
      `<div class="altitude-curve-readout" aria-live="polite"></div>`;
    this.el.querySelector('svg')!.setAttribute('aria-label', `${bodyName} — ${t('curve.title')}`);
    this.showReadout(null);
  }

  /** Below-horizon stretches are left out instead of drawn flat along 0°. */
  private curvePaths(): string {
    const runs: string[][] = [[]];
    for (const s of this.samples) {
      if (s.altDeg >= 0) runs[runs.length - 1].push(`${this.x(s.jd).toFixed(1)},${this.y(s.altDeg).toFixed(1)}`);
      else if (runs[runs.length - 1].length) runs.push([]);
    }
    return runs.filter((r) => r.length > 1).map((r) =>
      `<polyline points="${r.join(' ')}" fill="none" stroke="${LINE}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`).join('');
  }

  private select(index: number | null): void {
    if (!this.samples.length) return;
    const i = index == null ? null : Math.max(0, Math.min(this.samples.length - 1, index));
    if (i === this.selected) return;
    this.selected = i;
    const cursor = this.el.querySelector('[data-role="cursor"]')!;
    cursor.setAttribute('visibility', i == null ? 'hidden' : 'visible');
    if (i != null) {
      const s = this.samples[i];
      const x = String(this.x(s.jd));
      const line = cursor.querySelector('line')!;
      line.setAttribute('x1', x);
      line.setAttribute('x2', x);
      const dot = cursor.querySelector('circle')!;
      dot.setAttribute('cx', x);
      dot.setAttribute('cy', String(this.y(s.altDeg)));
      dot.setAttribute('visibility', s.altDeg >= 0 ? 'inherit' : 'hidden');
    }
    this.showReadout(i == null ? null : this.samples[i]);
  }

  private showReadout(s: AltitudeSample | null): void {
    const readout = this.el.querySelector('.altitude-curve-readout')!;
    if (!s) { readout.textContent = t('curve.hint'); return; }
    const alt = s.altDeg >= 0 ? `${s.altDeg.toFixed(0)}°` : t('curve.below');
    readout.textContent = `${this.clock(s.jd)} · ${alt} · ${t(`curve.${s.sky}`)}`;
  }
}
