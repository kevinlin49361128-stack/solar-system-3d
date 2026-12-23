# Changelog

All notable changes to this project are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions roughly follow [SemVer](https://semver.org/) once we hit 1.0.

## [Unreleased]

## [0.11.0] – 2026-12-23

Precision release: every planet is now within 6″ of JPL Horizons as seen from
Earth.

### Added
- A button to clear drawn sky paths after the info panel is closed.

### Changed
- **All eight planets now use VSOP87** instead of approximate elements. As seen
  from Earth, the largest errors against JPL Horizons for 1800–2050 were 0.23°
  (Saturn), 0.17° (Jupiter) and 0.05° (Mars); every planet is now within 6″.
  Orbit lines follow the true paths, so they still pass through the planets.
- **Light time and aberration** in the observer view: the Sun, planets, comets
  and asteroids appear where their light says they were, and moons where they
  were when it left their planet. Retrograde dates and paths include it too.

### Fixed
- The accuracy table claimed ~0.01° for planets that were up to 0.05° off.
- N-body mode starts from the Earth–Moon barycentre and subtracts the Sun's
  own motion, so planets no longer drift away from the drawn Sun.

## [0.10.0] – 2026-12-22

Observer's release: new tools for planning a night outside, and a physics
pass that checks positions against JPL, NASA, USNO and Heavens-Above.

### Added
- **Naked-eye satellite passes** in Tonight's plan: ISS, Tiangong and Hubble
  for the next 3 days, with start time, direction, peak altitude, estimated
  magnitude and whether the satellite fades into shadow. Matches
  Heavens-Above to within 10 s. If the orbit data is more than 10 days from
  the simulated time, it says so and shows no passes.
- **Altitude-through-the-night curve** on the planning card, with day,
  twilight and dark bands, hover and arrow-key readout.
- **Retrograde path**: the planning card gives each planet's next retrograde
  dates and can draw the loop on the sky, with the backward stretch in orange.
- **Analemma**: the Sun's card draws its yearly figure-8 for the current
  clock time (noon after dark). The equation of time behind it matches JPL
  Horizons to 1 s.
- **Scale bar** in real-scale mode, and a one-line note on what each scale
  mode does to sizes and distances.
- Events list and planning card show **local date and time** for moon phases,
  eclipses, equinoxes and solstices, and name the eclipse type.
- Reference tests against JPL Horizons, NASA, USNO and Heavens-Above
  (390 → 483 tests).

### Fixed
- **Mixed reference frames**: the Moon and sidereal time (equinox of date)
  were combined with J2000 planets and stars, about 0.37° apart by 2026.
  Everything now meets in J2000.
- **Missing full moons**: 2 of the 12 in 2025 were never listed, and phase
  times were only good to a few hours. All 24 phases of 2025 now match USNO
  to 2 minutes.
- **Eclipse paths** use the true Sun–Moon axis, ΔT and the WGS-84 ellipsoid;
  the maximum width could be reported at half its value.
- **Moonrise and moonset** were up to 4 minutes off; now about 1 minute.
- Moon longitude error against JPL: 19″ → 4″ rms. Sun: 14″ → 5.5″ rms.
- The Sun's card never showed its distance, angular diameter and magnitude.
- Returning visitors got satellite orbits cached from their previous visit;
  the service worker no longer caches `/api/`.
- Offline support did not always switch on, depending on load timing.
- Accuracy panel claimed ~0.01° for every planet; Jupiter and Saturn are
  worse than that, and it now says so.

### Changed
- Bundled offline satellite elements refreshed (epoch 2026-12-22).
- Vite 8.4, Vitest 4.1.12, puppeteer-core 26, sharp 0.35; `npm audit` for
  shipped dependencies reports 0 issues.

## [0.9.0] – 2026-06-12

Hardening + correctness release. No new headline feature — instead a
broad pass on production-readiness, accessibility, supply-chain hygiene,
and the kind of "every number is traceable" honesty the project is about.

### Added
- **Live satellite TLEs**: the satellite layer now fetches each object's
  current element set from CelesTrak at runtime (`SatelliteLayer.refreshFromCelesTrak`)
  instead of drawing fabricated placeholders. Bundled real snapshots are
  the offline fallback.
- **Production API proxies**: Vercel edge functions `api/horizons.ts` +
  `api/tle.ts` so the JPL Horizons feature (dev-only Vite proxy before)
  and the TLE fetch work in production.
- **WebGL availability guard**: a browser/GPU without WebGL now shows an
  explained, localized message instead of hanging on the loader.
- **Accessibility**: `prefers-reduced-motion` support, keyboard-focusable
  `<button>` close controls, `role="dialog"` + Escape on the mobile sheet,
  a canvas `aria-label`, and localized tooltips on icon-only buttons.
- **SEO**: canonical link, JSON-LD `WebApplication`, `robots.txt`, `sitemap.xml`.
- **In-app CC BY attribution** for the planet textures + Milky Way panorama.
- **Tooling**: ESLint (flat config) + `npm run lint` in CI, Dependabot,
  `test:coverage`, CI least-privilege permissions, baseline security
  headers, and Subresource Integrity on the Leaflet CDN load.
- **Tests**: SimulationClock, jd↔date round-trip, eventScanner golden
  tests, exoplanet derivation, Bennett refraction, readout formatters,
  satellite.js contract (327 → 390).

### Changed
- Decomposed `main.ts` (2460 → ~1600 LOC) into `bootstrap/` modules
  (picking, readouts, atmosphericEffects, uiPersistence) + extracted pure
  helpers (readoutFormat, refraction).
- Deps: Three.js 0.170 → 0.184, Vite 5 → 8 (clears the esbuild dev-server
  advisory GHSA-67mh-4wv8-2f99), lil-gui 0.21, Vitest 4.1.8.
- Planet textures → WebP (−62%); HYG star positions rounded to 4dp
  (−176 KB gzip on the on-demand fetch).

### Fixed
- Lunar-position accuracy docstring corrected (~19″, not the claimed ~10″).
- Per-observer-frame `Matrix4.clone()` allocations removed.

## [0.8.0] – 2026-05-22

Observer-realism release. Makes the ground-based view physically faithful.

### Added
- **Hosek-Wilkie atmospheric scattering** sky shader (selectable vs Preetham),
  with coefficients interpolated across sun elevation.
- **Per-fragment planet-on-planet shadows** via sun-disc-vs-occluder
  geometry — real solar/lunar eclipse silhouettes, Galilean shadow transits.
- **Magnetic declination** (WMM to n=3) so the AR gyro compass shows true north.
- **Habitable-zone** classification + overlay (Kopparapu+2013) for exoplanet hosts.
- **IAU WGCCRE 2015 pole orientations** for all planets + Pluto (Saturn's
  rings now phase correctly).
- Meeus ch. 53 optical lunar libration, proper motion + annual aberration
  on named stars, solar + transit-penumbra limb darkening, chromatic
  stellar scintillation.

## [0.7.0] – 2026-05-17

Telescope + perturbation release.

### Added
- **INDI/ASCOM telescope bridge** (browser WS client): dome reticle +
  slew / sync / park with safety gates.
- **J2 oblateness** perturbation (Brouwer-Kozai secular decorator) wired
  into inner moons, with an N-body Sun-J2 toggle.

## [0.3.0] – 2026-05-10

Galactic flythrough release. Adds a smooth zoom-out from the solar
system through the local stellar neighbourhood to a 3D Milky Way disk
model, with 12 curated exoplanet host stars surfacing as clickable
halos along the way and a "land on TRAPPIST-1" scene-swap that drops
you into a real exoplanet system rendered with the same Kepler
mechanics as our own.

### Added
- **Scale-tier camera dolly** (`src/controls/ScaleTierController.ts`)
  with three nested distance scales (system / neighbourhood /
  galactic), logarithmic-time interpolation, mid-flight
  reparameterisation, and `G` / `Shift+G` / `H` keyboard shortcuts.
- **3D Milky Way disk** (`src/scene/GalacticDisk.ts`) — procedural
  4-arm logarithmic spiral + central bulge, ~38k point sprites,
  oriented from the IAU galactic-NP / galactic-centre vectors, the
  Sun placed at the actual 26 700 ly galactic radius.
- **HYG 3D point cloud** (`src/scene/HygCloud.ts`) — 15 167 stars
  within 10 000 ly and brighter than mag 7, in real 3D positions
  computed from HYG v4.1 parallax data. Lazy-loaded (~600 KB JSON).
- **12 curated exoplanet systems** (`src/data/exoplanetSystems.ts`) —
  Trappist-1, Proxima, α Centauri, Kepler-186/-90/-452, TOI-700,
  51 Pegasi, HD 209458, WASP-12, LHS 1140, GJ 1214 — full Kepler
  elements from NASA Exoplanet Archive + tri-lingual descriptions
  for every host and planet.
- **Exoplanet host halos** (`src/scene/ExoplanetHosts.ts`) —
  distance-tinted ring sprites + name labels, billboarded to the
  camera, clickable via the existing raycast pipeline.
- **Exoplanet scene swap** (`src/scene/ExoplanetSystemView.ts`) —
  click-to-land: hides the solar system and renders the chosen host
  + planets with real Kepler orbits using the moon-distance scale.
  Floating banner with "↩ Return to galaxy" reverses the swap.
- **ESO photographic Milky Way** — replaced the procedural
  Gaussian-noise dome with the ESO Brunier 4K panorama (CC BY 4.0).
  Procedural fallback retained for offline / texture-failed cases.
- **Real galactic frame math** (`src/physics/galacticFrame.ts`) —
  standard IAU rotation matrix replacing the previous
  empirically-tuned Euler triple. 8 unit tests.

### Changed
- OrbitControls maxDistance bumped 50 000 → 200 000 to support
  galactic-tier camera distance.
- Panel transparency: `--panel-bg` 0.82 → 0.55 with 20 px backdrop
  blur + saturate(140 %); panels lift back to 0.78 on hover for
  legibility.
- InfoPanel gains a "🔬 Physics under the hood" collapsible section
  showing each body's propagator type, J2000 elements, current
  state vector, and a link to the original NASA / JPL data source.

### Tests
- 236 passing (previously 221). New unit tests for galactic-frame
  rotations and scale-tier transitions.

## [0.2.0] – 2026-05-10

### Added
- **Lagrange point visualisation (L1–L5)** for three two-body systems:
  Sun–Earth (JWST / SOHO / DSCOVR home), Sun–Jupiter (Trojan camps),
  and Earth–Moon (Queqiao relay). Solver uses Newton–Raphson on Hill's
  collinear equations plus closed-form L4/L5 geometry. Toggle from
  顯示 (Display) panel.
- **Jupiter Trojan asteroids**: Achilles, Hektor (Lucy 2027 target),
  Patroclus (Lucy 2033 target), Eurybates — physically populating the
  L4 / L5 swarms.
- **Additional NEOs / interesting bodies**: Phaethon (Geminids parent,
  DESTINY+ target), Icarus, Ganymed (largest known near-Earth asteroid).
- **CHANGELOG.md** for traceable release history.

### Changed
- Removed Buy Me a Coffee link from footer and SUPPORT.md (Stripe
  Connect doesn't support Taiwan-resident creators without a US
  address). GitHub Sponsors application now in review as the
  replacement.

### Tests
- 8 new unit tests for `physics/lagrange.ts` covering Sun–Earth Hill
  radius, Sun–Jupiter Trojan geometry, and arbitrary frame orientation.
  Total: 221 → 229 passing.

## [0.1.0] – 2026-05-04

Initial public release.

### Highlights
- 3D solar system with Sun + 8 planets + 5 dwarfs + major moons +
  asteroid belt + Kuiper belt.
- J2000 Kepler propagation (`physics/keplerPropagator.ts`) with N-body
  Velocity-Verlet / Yoshida4 symplectic integrator alternative
  (`physics/nbody.ts`) for perturbation studies.
- Observer mode: tonight-plan, eclipse maps (solar + lunar), star
  catalogues (BSC + HYG), Messier objects, IAU 88 boundaries, meteor
  shower radiants, zodiacal light, Milky Way model, atmospheric
  scattering and extinction, Chinese 28 lunar mansions.
- Spacecraft trajectories: Voyager 1, JWST, New Horizons, Parker Solar
  Probe (sampled from JPL Horizons).
- LEO satellite layer (lazy-loaded) with TLE-driven SGP4 via
  satellite.js — ISS, Hubble, Tiangong, Starlink samples.
- Comet tails for Halley + others.
- Three scale modes (real / log / schematic) and two reference frames
  (heliocentric / geocentric).
- Time slider, event scanner (planet alignments, eclipses, peri-helia),
  historical-event jumps (Apollo 11, Voyager launch, Shoemaker-Levy 9,
  great conjunctions, etc.).
- PWA-installable; bilingual UI 繁中 / English / 日本語.
