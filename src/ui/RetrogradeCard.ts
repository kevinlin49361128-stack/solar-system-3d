import { t, getLang } from '../i18n';
import { nextRetrograde, retrogradeTrace, type PositionAt, type Retrograde } from '../physics/retrograde';
import { jdToDate } from '../physics/dailyEvents';
import { eclipticDirToRaDec } from '../physics/topocentric';
import type { RetrogradeLayer } from '../scene/RetrogradeLayer';

const day = (jd: number) => jdToDate(jd).toISOString().slice(0, 10);

/** First instant of each UTC month inside [from, to]. */
export function monthStarts(from: number, to: number): number[] {
  const out: number[] = [];
  const d = jdToDate(from);
  for (let m = d.getUTCMonth() + 1; ; m++) {
    const jd = Date.UTC(d.getUTCFullYear(), m, 1) / 86400000 + 2440587.5;
    if (jd > to) return out;
    out.push(jd);
  }
}

/** Planning-card row: when the planet next goes retrograde, and a button to draw the loop. */
export class RetrogradeCard {
  readonly el = document.createElement('div');
  private key = '';
  private current: Retrograde | null = null;

  constructor(
    private layer: RetrogradeLayer,
    /** Returns false when that direction is below the horizon. */
    private lookAt: (raHours: number, decDeg: number) => boolean,
  ) {
    this.el.className = 'planning-window';
  }

  update(bodyId: string, jd: number, planetAt: PositionAt, earthAt: PositionAt): void {
    const stale = !this.current || jd > this.current.endJd || jd < this.current.startJd - 900;
    const key = this.keyFor(bodyId);
    if (key === this.key && !stale) return;
    if (!this.key.startsWith(`${bodyId}|`) || stale) this.current = nextRetrograde(planetAt, earthAt, jd);
    this.key = key;
    this.render(bodyId, planetAt, earthAt);
  }

  private keyFor(bodyId: string): string {
    return `${bodyId}|${getLang()}|${this.layer.drawnFor}`;
  }

  hide(): void {
    this.key = '';
    this.current = null;
    this.el.replaceChildren();
    this.el.hidden = true;
  }

  private render(bodyId: string, planetAt: PositionAt, earthAt: PositionAt): void {
    const r = this.current;
    this.el.hidden = !r;
    if (!r) return;
    const text = document.createElement('div');
    text.textContent = t('retro.period').replace('{from}', day(r.startJd)).replace('{to}', day(r.endJd));
    const button = document.createElement('button');
    button.className = 'retro-btn';
    const label = () => { button.textContent = t(this.layer.drawnFor === bodyId ? 'retro.hide' : 'retro.draw'); };
    label();
    const note = document.createElement('div');
    button.addEventListener('click', () => {
      if (this.layer.drawnFor === bodyId) {
        this.layer.clear();
        note.textContent = '';
      } else {
        const inView = this.draw(bodyId, r, planetAt, earthAt);
        note.textContent = inView ? '' : t('retro.below');
      }
      label();
      // Already up to date; a re-render would wipe the note.
      this.key = this.keyFor(bodyId);
    });
    this.el.replaceChildren(text, button, note);
  }

  private draw(bodyId: string, r: Retrograde, planetAt: PositionAt, earthAt: PositionAt): boolean {
    const trace = retrogradeTrace(planetAt, earthAt, r);
    this.layer.show(bodyId, trace, [
      { jd: r.startJd, text: `${t('retro.start')} ${day(r.startJd)}` },
      { jd: r.endJd, text: `${t('retro.end')} ${day(r.endJd)}` },
    ], monthStarts(trace[0].jd, trace[trace.length - 1].jd));
    const mid = trace[Math.floor(trace.length / 2)].dir;
    const { raHours, decDeg } = eclipticDirToRaDec(mid.x, mid.y, mid.z);
    return this.lookAt(raHours, decDeg);
  }
}
