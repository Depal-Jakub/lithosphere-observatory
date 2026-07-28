# Quality Assurance

QA date: 2026-07-28

## Data And Provenance

- [x] NASA, GEBCO, PB2002, USGS, and EarthScope sources identified.
- [x] Observational, interpretive, derived, schematic, and synthetic layers labeled.
- [x] Source access dates and checksums stored with generated data.
- [x] PB2002 service count 5,824 versus published 5,819 discrepancy disclosed.
- [x] No coordinate jitter applied to PB2002, USGS, or EarthScope data.
- [x] No global 10 m accuracy claim.
- [x] Missing focal mechanism displayed as unavailable.
- [x] Nearest PB2002 association labeled derived and non-causal.
- [x] Timeline exposes source endpoint, query, sample window, access date, and
      rendered-versus-catalog counts.
- [x] Timeline points use USGS origin timestamps in UTC rather than array order.

## Coordinates And Geometry

- [x] One longitude/latitude-to-sphere convention across all overlays.
- [x] Antimeridian-safe 3D boundary interpolation.
- [x] Event depth converted to normalized radius from 6371 km.
- [x] Closed cutaway outer/inner shells and two radial caps.
- [x] Shared canonical layer radii.
- [x] Display exaggeration separated from inspector values.
- [x] Exploded mode reuses source shell geometry.

## Rendering

- [x] NASA color and GEBCO relief are separate inputs.
- [x] PB2002 lines batched by scientific class.
- [x] Stable screen-space widths and surface offset prevent z-fighting.
- [x] Removed quadrant culls surface overlays.
- [x] Stations, boreholes, and rays are mode-gated.
- [x] S-wave front excluded from the liquid outer core.
- [x] Wave paths limited to three nearest stations.
- [x] Every published capture comes from the live WebGL application.

## Automated Checks

- [x] `npm run validate-datasets`
- [x] TypeScript project build check
- [x] Unit and geometry tests: 37 passing
- [x] Production build: 772 modules transformed
- [x] Playwright end-to-end suite: 12 passing, 10 intentional project skips
- [x] Timeline interaction regression: exact 6-hour window, earlier/later
      navigation, pointer drag-pan, provenance dialog, filters, playback, and
      mobile range selection
- [x] GitHub Pages base-path smoke test: WebGL 2, local datasets, textures,
      worker assets, and fonts load below `/lithosphere-observatory/` with no
      failed requests or console errors

## Published Visual Evidence

- [x] `docs/media/lithosphere-overview.png` - 2048 x 1152
- [x] `docs/media/lithosphere-cutaway.png` - 2048 x 1152
- [x] `docs/media/lithosphere-exploded.png` - 2048 x 1152
- [x] `docs/media/lithosphere-seismic.png` - 2048 x 1152
- [x] `docs/media/lithosphere-timeline.png` - 2048 x 1152
- [x] `docs/media/lithosphere-mobile.png` - 390 x 844

Every published file was captured from the live application, stored as a true
PNG, and visually inspected at its documented viewport.
