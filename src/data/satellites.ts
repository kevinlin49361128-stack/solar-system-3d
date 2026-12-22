/**
 * Earth-orbiting satellites visualised via SGP4 (NORAD's two-line-element
 * propagator).
 *
 * The TLEs below are REAL snapshots taken from CelesTrak (epoch 2026-12-22,
 * day-of-year 356). They are bundled only as an offline fallback: at
 * runtime SatelliteLayer.refreshFromCelesTrak() fetches each satellite's
 * current element set live from CelesTrak (via the /api/tle proxy) keyed
 * by `noradId`, because LEO satellites drift visibly within weeks and a
 * stale snapshot would draw the ISS where it no longer is. If the live
 * fetch fails (offline / proxy down) the app falls back to these snapshots
 * and shows a toast — positions are then approximate, not fictional.
 *
 * Selection: famous / culturally significant LEO + MEO + GEO satellites.
 */

export interface SatelliteEntry {
  id: string;
  name: string;
  nameEn: string;
  category: 'space-station' | 'observatory' | 'navigation' | 'communication' | 'weather';
  description: string;
  /** NORAD catalog number — drives the live CelesTrak refresh. */
  noradId: number;
  /** Magnitude at 1000 km and 90° phase; set only for naked-eye satellites. */
  standardMag?: number;
  /** Bundled fallback TLE (real CelesTrak snapshot, epoch 2026 day 356). */
  tle1: string;
  tle2: string;
}

export const SATELLITES: SatelliteEntry[] = [
  {
    id: 'iss',
    name: '國際太空站',
    nameEn: 'ISS (ZARYA)',
    category: 'space-station',
    description: '1998 年發射的國際太空站，最大的人造在軌結構，每 92 分鐘繞地一圈，平均高度 ~408 km。',
    noradId: 25544,
    standardMag: -1.8,
    tle1: '1 25544U 98067A   26356.22095566  .00004199  00000+0  81655-4 0  9998',
    tle2: '2 25544  51.6325  89.4313 0006828 155.0755 205.0565 15.49947863600908',
  },
  {
    id: 'tiangong',
    name: '中國天宮太空站',
    nameEn: 'Tiangong (CSS / Tianhe)',
    category: 'space-station',
    description: '中國 2021 年起組建的太空站，T 字構型，三艙段；長期駐有 3–6 名航天員。',
    noradId: 48274,
    standardMag: 0.4,
    tle1: '1 48274U 21035A   26356.20789211  .00007771  00000+0  99664-4 0  9997',
    tle2: '2 48274  41.4697 259.3456 0005313 101.8702 258.2732 15.59379828322534',
  },
  {
    id: 'hubble',
    name: '哈伯太空望遠鏡',
    nameEn: 'Hubble Space Telescope',
    category: 'observatory',
    description: '1990 年發射、~540 km 軌道；在大氣層上方提供無擾動可見光 / 紫外線觀測，已開啟現代天文學新章。',
    noradId: 20580,
    standardMag: 1.5,
    tle1: '1 20580U 90037B   26355.98453271  .00002442  00000+0  68023-4 0  9998',
    tle2: '2 20580  28.4719 235.1791 0002348  72.7088 287.3766 15.32670353817397',
  },
  {
    id: 'starlink-1008',
    name: 'Starlink-1008',
    nameEn: 'Starlink-1008',
    category: 'communication',
    description: 'SpaceX 巨型星座代表性衛星，~550 km 軌道；至 2025 年已部署超過 6000 顆，影響光學天文觀測。',
    noradId: 44714,
    tle1: '1 44714U 19074B   26356.05219386  .00088464  00000+0  60776-3 0  9995',
    tle2: '2 44714  53.1416 230.9123 0004473 113.8968 246.2521 15.73956924393600',
  },
  {
    id: 'gps-iif-12',
    name: 'GPS BIIF-12',
    nameEn: 'GPS BIIF-12 / NAVSTAR 75',
    category: 'navigation',
    description: '美國 GPS 衛星之一，位於 ~20 200 km 中地球軌道（MEO），週期約 12 小時。',
    noradId: 41019,
    tle1: '1 41019U 15062A   26355.74167045 -.00000047  00000+0  00000+0 0  9994',
    tle2: '2 41019  57.0707  23.6008 0119941 233.1019 125.8522  2.00566604 81593',
  },
  {
    id: 'goes-east',
    name: 'GOES-East 16',
    nameEn: 'GOES-16',
    category: 'weather',
    description: 'NOAA 西半球氣象衛星，靜止軌道（GEO）位於西經 75°，2017 年起運作。',
    noradId: 41866,
    tle1: '1 41866U 16071A   26356.29030468 -.00000071  00000+0  00000+0 0  9991',
    tle2: '2 41866   0.7926  83.4452 0003011 190.6433 176.6065  1.00270283 36999',
  },
];
