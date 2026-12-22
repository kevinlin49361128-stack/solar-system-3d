import { observerEcliptic } from './topocentric';
import { sunPositionEclipticJ2000 } from './solarPosition';
import { jdToDate } from './dailyEvents';

const RAD2DEG = 180 / Math.PI;

/** Unit direction to the Sun in the ground frame. */
export interface AnalemmaPoint { jd: number; east: number; north: number; up: number }

/**
 * The Sun's place in the local sky at the same clock time every day of the
 * UTC year containing `jd`. Ground-fixed, so it does not drift with the stars.
 */
export function analemma(latDeg: number, lonDeg: number, jd: number): AnalemmaPoint[] {
  const year = jdToDate(jd).getUTCFullYear();
  const jan1 = Date.UTC(year, 0, 1) / 86400000 + 2440587.5;
  const days = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000;
  const timeOfDay = (jd - 0.5) % 1 < 0 ? ((jd - 0.5) % 1) + 1 : (jd - 0.5) % 1;
  return Array.from({ length: days + 1 }, (_, i) => {
    const t = jan1 + i + timeOfDay;
    const f = observerEcliptic(latDeg, lonDeg, t);
    const sun = sunPositionEclipticJ2000(t).normalize();
    return { jd: t, east: sun.dot(f.east), north: sun.dot(f.north), up: sun.dot(f.zenith) };
  });
}

/** Same day, at 12:00 local mean solar time: the usual choice for the figure. */
export function localMeanNoon(jd: number, lonDeg: number): number {
  return Math.round(jd + lonDeg / 360) - lonDeg / 360;
}

/** Sundial minus clock, minutes, recovered from where the Sun actually stands. */
export function equationOfTimeMin(p: AnalemmaPoint, latDeg: number, lonDeg: number): number {
  const lat = latDeg / RAD2DEG;
  const hourAngle = Math.atan2(-p.east, p.up * Math.cos(lat) - p.north * Math.sin(lat)) * RAD2DEG;
  const meanHourAngle = (p.jd - Math.round(p.jd)) * 360 + lonDeg;
  const diff = hourAngle - meanHourAngle;
  return (diff - 360 * Math.round(diff / 360)) * 4;
}
