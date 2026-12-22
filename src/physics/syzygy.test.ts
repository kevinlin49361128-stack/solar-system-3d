import { describe, it, expect } from 'vitest';
import { findMoonPhases, type MoonPhaseEvent } from './syzygy';
import { jdFromDate } from './constants';

const jd = (iso: string) => jdFromDate(new Date(iso));
const minutesApart = (a: number, b: number) => Math.abs(a - b) * 1440;

// USNO phase times, UTC.
const NEW_2025 = [
  '01-29T12:36', '02-28T00:45', '03-29T10:58', '04-27T19:31', '05-27T03:02', '06-25T10:32',
  '07-24T19:11', '08-23T06:06', '09-21T19:54', '10-21T12:25', '11-20T06:47', '12-20T01:43',
];
const FULL_2025 = [
  '01-13T22:27', '02-12T13:53', '03-14T06:55', '04-13T00:22', '05-12T16:56', '06-11T07:44',
  '07-10T20:37', '08-09T07:55', '09-07T18:09', '10-07T03:48', '11-05T13:19', '12-04T23:14',
];

describe('findMoonPhases', () => {
  const year = findMoonPhases(jd('2025-01-01T00:00Z'), jd('2026-01-01T00:00Z'));

  it.each([['new', NEW_2025], ['full', FULL_2025]] as const)('matches every USNO %s moon of 2025', (phase, times) => {
    const got = year.filter((p) => p.phase === phase);
    expect(got.length).toBe(times.length);
    times.forEach((t, i) => expect(minutesApart(got[i].jd, jd(`2025-${t}Z`))).toBeLessThan(2));
  });

  // NASA Five Millennium catalogues; greatest eclipse in UT.
  it('finds exactly the eclipses of 2025–2027, with the right type', () => {
    const got = findMoonPhases(jd('2025-01-01T00:00Z'), jd('2028-01-01T00:00Z'))
      .map((p) => p.eclipse).filter((e): e is NonNullable<MoonPhaseEvent['eclipse']> => e != null);
    const want: Array<[string, 'sun' | 'moon', string]> = [
      ['2025-03-14T06:59Z', 'moon', 'total'], ['2025-03-29T10:47Z', 'sun', 'partial'],
      ['2025-09-07T18:12Z', 'moon', 'total'], ['2025-09-21T19:42Z', 'sun', 'partial'],
      ['2026-02-17T12:12Z', 'sun', 'annular'], ['2026-03-03T11:34Z', 'moon', 'total'],
      ['2026-08-12T17:46Z', 'sun', 'total'], ['2026-08-28T04:13Z', 'moon', 'partial'],
      ['2027-02-06T16:00Z', 'sun', 'annular'], ['2027-02-20T23:13Z', 'moon', 'penumbral'],
      ['2027-07-18T16:03Z', 'moon', 'penumbral'], ['2027-08-02T10:07Z', 'sun', 'total'],
      ['2027-08-17T07:14Z', 'moon', 'penumbral'],
    ];
    expect(got.map((e) => `${e.body} ${e.type}`)).toEqual(want.map((w) => `${w[1]} ${w[2]}`));
    want.forEach((w, i) => expect(minutesApart(got[i].greatestJd, jd(w[0]))).toBeLessThan(3));
  });
});
