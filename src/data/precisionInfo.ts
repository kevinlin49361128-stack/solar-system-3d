import type { LangText } from '../i18n';

/**
 * Authoritative table of which physical quantity comes from which model,
 * and what its expected accuracy is. Surfaced to users via the
 * "ⓘ 模型精度" modal and (selectively) inline in InfoPanel rows.
 *
 * Adding a new physics module? Add an entry here so users can verify
 * the assumptions behind the number we show them. This is the single
 * source of truth — README and docs/precision-and-limits.md cross-link
 * back to it via item ids.
 *
 * Philosophy: the project differentiates from generic planetariums by
 * being *explainable*. Every number a user sees should answer:
 *   - what model produced it?
 *   - what's the expected error?
 *   - what time/space range is the model valid over?
 *   - what's NOT included that might surprise the user?
 */

export interface PrecisionEntry {
  /** Stable id, used for cross-referencing from other modules / docs. */
  id: string;
  /** Short display label (e.g. "行星位置"). */
  label: LangText;
  /** What model / formula produces this number. */
  source: LangText;
  /** Expected accuracy in plain language. */
  accuracy: LangText;
  /** Time range over which the accuracy claim holds. */
  validRange: LangText;
  /** What's deliberately NOT modelled (so users don't over-trust). */
  notIncluded?: LangText;
}

export const PRECISION_INFO: PrecisionEntry[] = [
  {
    id: 'planet-position',
    label: { 'zh-Hant': '行星位置（八大行星）', 'en': 'Planet position (8 majors)', 'ja': '惑星位置（八大惑星）' },
    source: { 'zh-Hant': '木星、土星用 VSOP87（截斷至約 540 項）；其餘用 JPL 近似根數 + 線性變率', 'en': 'VSOP87 for Jupiter and Saturn (truncated to ~540 terms); JPL approximate elements with linear rates for the rest', 'ja': '木星・土星は VSOP87（約540項に短縮）、その他は JPL 近似軌道要素 + 線形変化率' },
    accuracy: { 'zh-Hant': '從地球看的最大誤差：木星 7″、土星 5″；水星 0.013°、金星 0.025°、火星 0.053°、天王星 0.035°、海王星 0.017°（1800–2050 對 JPL Horizons 實測）', 'en': 'Largest error as seen from Earth: Jupiter 7″, Saturn 5″; Mercury 0.013°, Venus 0.025°, Mars 0.053°, Uranus 0.035°, Neptune 0.017° (measured against JPL Horizons, 1800–2050)', 'ja': '地球から見た最大誤差：木星 7″、土星 5″、水星 0.013°、金星 0.025°、火星 0.053°、天王星 0.035°、海王星 0.017°（1800〜2050年、JPL Horizons と比較した実測）' },
    validRange: { 'zh-Hant': '1800–2050（木星、土星 1600–2400）', 'en': '1800–2050 (Jupiter and Saturn 1600–2400)', 'ja': '1800–2050（木星・土星は 1600–2400）' },
    notIncluded: { 'zh-Hant': '光行時與光行差（約 0.01° 等級）；木星、土星以外的行星間攝動（除非切到 N-body 模式）', 'en': 'Light-travel time and aberration (of order 0.01°); planet–planet perturbations except for Jupiter and Saturn (unless N-body is enabled)', 'ja': '光行時間と光行差（0.01°程度）。木星・土星以外の惑星間摂動（N-bodyモード以外）' },
  },
  {
    id: 'moon-position',
    label: { 'zh-Hant': '月球位置', 'en': 'Moon position', 'ja': '月の位置' },
    source: { 'zh-Hant': 'Meeus AA Ch.47 / ELP-2000 截斷（60 LR + 60 B 項）', 'en': 'Meeus AA Ch.47 / ELP-2000 truncated (60 LR + 60 B terms)', 'ja': 'Meeus AA Ch.47 / ELP-2000 短縮版（60 LR + 60 B 項）' },
    accuracy: { 'zh-Hant': '黃經最大差 11″、黃緯最大差 3″（2023–2028 對 JPL Horizons 實測）', 'en': 'Within 11″ in longitude and 3″ in latitude (measured against JPL Horizons, 2023–2028)', 'ja': '黄経 11″以内、黄緯 3″以内（2023〜2028年、JPL Horizons と比較した実測）' },
    validRange: { 'zh-Hant': '1500–2500', 'en': '1500–2500', 'ja': '1500–2500' },
    notIncluded: { 'zh-Hant': '高階潮汐項、行星攝動細節', 'en': 'Higher-order tidal terms, detailed planet perturbations', 'ja': '高次潮汐項、惑星摂動詳細' },
  },
  {
    id: 'sun-position',
    label: { 'zh-Hant': '太陽位置（從地球視角）', 'en': 'Sun position (geocentric)', 'ja': '太陽位置（地心）' },
    source: { 'zh-Hant': 'Meeus AA Ch.25 截斷 + 行星攝動主項', 'en': 'Meeus AA Ch.25 truncated + main planetary terms', 'ja': 'Meeus AA Ch.25 短縮版 + 主要な惑星摂動項' },
    accuracy: { 'zh-Hant': '黃經最大差 14″（2023–2028 對 JPL Horizons 實測）', 'en': 'Within 14″ in longitude (measured against JPL Horizons, 2023–2028)', 'ja': '黄経 14″以内（2023〜2028年、JPL Horizons と比較した実測）' },
    validRange: { 'zh-Hant': '1800–2200', 'en': '1800–2200', 'ja': '1800–2200' },
  },
  {
    id: 'eclipse-timing',
    label: { 'zh-Hant': '日 / 月食接觸時刻', 'en': 'Solar / lunar eclipse contact times', 'ja': '日食・月食の接触時刻' },
    source: { 'zh-Hant': '由太陽 + 月球位置幾何計算（含 Danjon 大氣修正 +2%）', 'en': 'Computed from sun + moon positions (with Danjon +2% atmospheric enlargement)', 'ja': '太陽 + 月の位置から幾何計算（Danjon大気補正 +2%）' },
    accuracy: { 'zh-Hant': '食甚 3 分鐘內、日食中心線約 0.4° 內（2023–2027 對 NASA 實測）', 'en': 'Greatest eclipse within 3 min; central line within ~0.4° (measured against NASA, 2023–2027)', 'ja': '食の最大は3分以内、日食の中心線は約0.4°以内（2023〜2027年、NASA と比較した実測）' },
    validRange: { 'zh-Hant': '受太陽 / 月球模型限制', 'en': 'Limited by sun / moon model ranges', 'ja': '太陽 / 月モデルに依存' },
    notIncluded: { 'zh-Hant': '月球邊緣地形、ΔT 精細歷史值', 'en': 'Lunar limb profile, fine historical ΔT values', 'ja': '月縁の地形、ΔTの詳細な歴史値' },
  },
  {
    id: 'satellite-passes',
    label: { 'zh-Hant': '人造衛星肉眼可見時段', 'en': 'Naked-eye satellite passes', 'ja': '人工衛星の可視パス' },
    source: { 'zh-Hant': 'CelesTrak TLE + SGP4，錐形地球本影', 'en': 'CelesTrak TLE + SGP4, conical Earth umbra', 'ja': 'CelesTrak TLE + SGP4、円錐形の地球本影' },
    accuracy: { 'zh-Hant': '時刻與 Heavens-Above 相差 10 秒內（台北，3.5 天實測）；亮度僅為估計', 'en': 'Times within 10 s of Heavens-Above (measured for Taipei over 3.5 days); brightness is an estimate', 'ja': '時刻は Heavens-Above と10秒以内（台北、3.5日間の実測）。明るさは推定値' },
    validRange: { 'zh-Hant': 'TLE 曆元前後 10 天，超過就不顯示', 'en': 'Within 10 days of the TLE epoch; nothing is shown beyond that', 'ja': 'TLE 元期の前後10日。それを超えると表示しません' },
    notIncluded: { 'zh-Hant': '衛星變軌、當地地形遮蔽、雲量', 'en': 'Orbital manoeuvres, local terrain, cloud', 'ja': '軌道変更、地形による遮蔽、雲量' },
  },
  {
    id: 'retrograde',
    label: { 'zh-Hant': '行星逆行日期', 'en': 'Planet retrograde dates', 'ja': '惑星の逆行期間' },
    source: { 'zh-Hant': '由行星位置求地心黃經變化率為零的時刻', 'en': 'Zero of the geocentric ecliptic-longitude rate, from the planet positions above', 'ja': '上記の惑星位置から、地心黄経の変化率がゼロになる時刻を計算' },
    accuracy: { 'zh-Hant': '與公布的留點日期相差 1.5 天內（水星、火星、木星、土星測試）', 'en': 'Within 1.5 days of published station dates (tested for Mercury, Mars, Jupiter and Saturn)', 'ja': '公表されている留の日付と1.5日以内（水星・火星・木星・土星で検証）' },
    validRange: { 'zh-Hant': '1800–2050', 'en': '1800–2050', 'ja': '1800–2050' },
    notIncluded: { 'zh-Hant': '光行時、光行差', 'en': 'Light-travel time, aberration', 'ja': '光行時間、光行差' },
  },
  {
    id: 'analemma',
    label: { 'zh-Hant': '日行跡與時差', 'en': 'Analemma and equation of time', 'ja': 'アナレンマと均時差' },
    source: { 'zh-Hant': '太陽位置 + 恆星時，每天同一時刻取樣', 'en': 'Sun position + sidereal time, sampled at the same clock time each day', 'ja': '太陽位置 + 恒星時。毎日同じ時刻に計算' },
    accuracy: { 'zh-Hant': '時差與 JPL Horizons 相差 1 秒內（2026 年四個極值實測）', 'en': 'Equation of time within 1 s of JPL Horizons (measured at its four 2026 extremes)', 'ja': '均時差は JPL Horizons と1秒以内（2026年の4つの極値で実測）' },
    validRange: { 'zh-Hant': '1800–2200', 'en': '1800–2200', 'ja': '1800–2200' },
    notIncluded: { 'zh-Hant': '大氣折射、日光節約時間', 'en': 'Atmospheric refraction, daylight-saving time', 'ja': '大気差、夏時間' },
  },
  {
    id: 'star-position',
    label: { 'zh-Hant': '恆星位置', 'en': 'Star position', 'ja': '恒星位置' },
    source: { 'zh-Hant': 'Hipparcos / BSC J2000 + Hipparcos 自行 + IAU 1976 歲差 + 年度光行差', 'en': 'Hipparcos / BSC J2000 + Hipparcos proper motion + IAU 1976 precession + annual aberration', 'ja': 'Hipparcos / BSC J2000 + 固有運動 + IAU 1976 歳差 + 年周光行差' },
    accuracy: { 'zh-Hant': '亮星 < 1″、暗星 ≲ 5″', 'en': 'Bright stars < 1″, faint stars ≲ 5″', 'ja': '明るい星 < 1″、暗い星 ≲ 5″' },
    validRange: { 'zh-Hant': '1900–2100（自行限制）', 'en': '1900–2100 (proper motion limited)', 'ja': '1900–2100（固有運動の制約）' },
    notIncluded: { 'zh-Hant': '長期視向速度、雙星軌道運動', 'en': 'Long-term radial velocity, binary star orbital motion', 'ja': '長期視線速度、連星軌道運動' },
  },
  {
    id: 'topocentric',
    label: { 'zh-Hant': '地表觀測（仰角 / 方位）', 'en': 'Topocentric (alt / az)', 'ja': '地心地表（仰角 / 方位）' },
    source: { 'zh-Hant': 'GMST (Vallado 1982) + ECEF→ECI→ecliptic + Bennett 折射 (含 T/P 修正)', 'en': 'GMST (Vallado 1982) + ECEF→ECI→ecliptic + Bennett refraction (T/P corrected)', 'ja': 'GMST (Vallado 1982) + ECEF→ECI→ecliptic + Bennett大気差（T/P補正）' },
    accuracy: { 'zh-Hant': '< 5″ 仰角誤差於 alt > 5°；地平面附近誤差較大', 'en': '< 5″ altitude error above 5°; larger near horizon', 'ja': '仰角5°以上で<5″誤差、地平面付近で誤差増大' },
    validRange: { 'zh-Hant': '所有現代日期', 'en': 'All modern dates', 'ja': '現代の全日付' },
    notIncluded: { 'zh-Hant': '天頂距大氣延遲、極移、章動高階項', 'en': 'Zenith atmospheric delay, polar motion, higher-order nutation', 'ja': '天頂大気遅延、極運動、章動の高次項' },
  },
  {
    id: 'time-scales',
    label: { 'zh-Hant': '時間尺度（UTC / TT / ΔT）', 'en': 'Time scales (UTC / TT / ΔT)', 'ja': '時刻系（UTC / TT / ΔT）' },
    source: { 'zh-Hant': 'ΔT 用 Espenak-Meeus 2006 多項式；模擬 JD 視為 UTC ≈ UT1', 'en': 'ΔT from Espenak-Meeus 2006 polynomials; simulation JD treated as UTC ≈ UT1', 'ja': 'ΔTはEspenak-Meeus 2006多項式；シミュレーション JD は UTC ≈ UT1 として扱う' },
    accuracy: { 'zh-Hant': '現代 ΔT ±10s；古代（−500 至 +500）±30 min', 'en': 'Modern ΔT ±10s; antiquity (−500 to +500) ±30 min', 'ja': '現代 ΔT ±10s、古代（−500〜+500）±30分' },
    validRange: { 'zh-Hant': '−1999 至 +3000', 'en': '−1999 to +3000', 'ja': '−1999〜+3000' },
    notIncluded: { 'zh-Hant': '所有計算目前未把 UTC ↔ TT 區分傳到 propagator —— 現代日期影響可忽略，歷史日食可能有 ±tens 秒誤差', 'en': 'Propagators don\'t currently distinguish UTC vs TT — negligible for modern dates, ~tens of seconds error for historical eclipses', 'ja': '伝搬関数は現在 UTC vs TT を区別していない —— 現代の日付では無視できるが、歴史日食では±数十秒の誤差あり' },
  },
  {
    id: 'nbody',
    label: { 'zh-Hant': 'N-body 重力模擬（可選）', 'en': 'N-body gravity (optional)', 'ja': 'N-body重力（オプション）' },
    source: { 'zh-Hant': 'Velocity Verlet 或 Yoshida 4 階；可選水星近日點 GR 修正', 'en': 'Velocity Verlet or Yoshida 4th order; optional Mercury perihelion GR correction', 'ja': 'Velocity Verlet または Yoshida 4次；水星近日点GR補正は任意' },
    accuracy: { 'zh-Hant': '能量守恆 ~10⁻⁶ 級；長期演化才看得到攝動效果', 'en': 'Energy conservation ~10⁻⁶; perturbation effects only visible over long simulations', 'ja': 'エネルギー保存 ~10⁻⁶；摂動効果は長期シミュレーションでのみ顕在化' },
    validRange: { 'zh-Hant': '步長相關；預設 1 day/step 對行星穩定', 'en': 'Step-size dependent; default 1 day/step is stable for planets', 'ja': 'ステップ依存；デフォルト1日/ステップで惑星は安定' },
    notIncluded: { 'zh-Hant': '彗星與太空船不參與攝動；非重力項（彗星 outgassing、輻射壓）未建模', 'en': 'Comets and spacecraft don\'t feed back perturbations; non-gravitational forces (comet outgassing, radiation pressure) not modelled', 'ja': '彗星と宇宙船は摂動に寄与しない；非重力項（彗星アウトガス、放射圧）はモデル化されていない' },
  },
];
