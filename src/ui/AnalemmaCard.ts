import { t, getLang } from '../i18n';
import { formatLocalMeanTime } from './readoutFormat';
import { localMeanNoon } from '../physics/analemma';
import { sunAltitudeDeg } from '../physics/dailyEvents';
import type { AnalemmaLayer } from '../scene/AnalemmaLayer';
import type { CameraController } from '../controls/CameraController';

/** Sun's planning card: draws the analemma for the current clock time, or noon after dark. */
export class AnalemmaCard {
  readonly el = document.createElement('div');
  private readonly title = document.createElement('div');
  private readonly button = document.createElement('button');
  private readonly note = document.createElement('div');
  private jd = 0;
  private last = '';

  constructor(private layer: AnalemmaLayer, private cam: CameraController) {
    this.el.className = 'planning-card';
    this.button.className = 'retro-btn';
    this.button.addEventListener('click', () => {
      this.layer.setTime(this.layer.getTime() == null ? this.drawTime() : null);
      if (this.layer.getTime() != null) this.aim();
      this.update(this.jd);
    });
    this.el.append(this.title, this.button, this.note);
  }

  update(jd: number): void {
    this.jd = jd;
    const drawn = this.layer.getTime();
    const { lon } = this.cam.getObserverLocation();
    const time = formatLocalMeanTime(drawn ?? this.drawTime(), lon).slice(0, 5);
    const key = `${getLang()}|${drawn != null}|${time}`;
    if (key === this.last) return;
    this.last = key;
    this.title.textContent = t('analemma.title').replace('{time}', time);
    this.button.textContent = t(drawn == null ? 'analemma.draw' : 'analemma.hide');
    this.note.textContent = drawn == null ? '' : t('analemma.note');
  }

  private drawTime(): number {
    const { lat, lon } = this.cam.getObserverLocation();
    return sunAltitudeDeg(this.jd, lat, lon) > 0 ? this.jd : localMeanNoon(this.jd, lon);
  }

  private aim(): void {
    const { lat, lon } = this.cam.getObserverLocation();
    const mid = this.layer.centre(lat, lon);
    if (!mid) return;
    this.cam.setObserverFollow(null);
    this.cam.setObserverLook(mid.azDeg, mid.altDeg);
  }
}
