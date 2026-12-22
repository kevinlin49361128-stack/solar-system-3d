import { t } from '../i18n';
import { AU_KM } from '../physics/constants';
import type { ScaleMode } from '../controls/ScaleController';

const MAX_PX = 140;

/** Largest 1-2-5 length that fits in `maxPx`, in AU or km, whichever reads better. */
export function pickScaleBar(auPerPx: number, maxPx = MAX_PX): { px: number; label: string } {
  const maxAu = auPerPx * maxPx;
  const inKm = maxAu < 0.05;
  const max = inKm ? maxAu * AU_KM : maxAu;
  const decade = Math.pow(10, Math.floor(Math.log10(max)));
  const value = [5, 2, 1].map((m) => m * decade).find((v) => v <= max * (1 + 1e-9))!;
  const decimals = Math.max(0, -Math.floor(Math.log10(value)));
  const text = value.toLocaleString('en-US', { maximumFractionDigits: decimals });
  return { px: (value / max) * maxPx, label: `${text} ${inKm ? 'km' : 'AU'}` };
}

export interface ScaleBarState {
  mode: ScaleMode;
  /** Camera to orbit target, scene units; 1 unit is 1 AU in real mode. */
  distance: number;
  fovDeg: number;
  viewportHeight: number;
  visible: boolean;
}

/**
 * Says what the current scale mode does to sizes and distances. Only real
 * mode gets a ruler: in the compressed modes one length means different
 * distances in different places, so a bar there would be wrong.
 */
export class ScaleBar {
  private readonly el = document.getElementById('scale-bar')!;
  private readonly bar = this.el.querySelector<HTMLElement>('[data-role="bar"]')!;
  private readonly label = this.el.querySelector<HTMLElement>('[data-role="label"]')!;
  private readonly note = this.el.querySelector<HTMLElement>('[data-role="note"]')!;
  private last = '';

  update(s: ScaleBarState): void {
    const real = s.visible && s.mode === 'real';
    const auPerPx = (2 * s.distance * Math.tan((s.fovDeg * Math.PI) / 360)) / s.viewportHeight;
    const pick = real ? pickScaleBar(auPerPx) : null;
    const note = s.visible ? t(`scaleBar.${s.mode}`) : '';
    // Called every frame; touch the DOM only when something visible changed.
    const key = `${s.visible}|${note}|${pick?.label}|${pick?.px.toFixed(0)}`;
    if (key === this.last) return;
    this.last = key;
    this.el.hidden = !s.visible;
    this.bar.hidden = this.label.hidden = !pick;
    if (pick) {
      this.bar.style.width = `${pick.px.toFixed(0)}px`;
      this.label.textContent = pick.label;
    }
    this.note.textContent = note;
  }
}
