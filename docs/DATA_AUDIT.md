# Data Audit

Audit date: 2026-07-28

## Audit Standard

The project records numeric storage precision, source/grid resolution, runtime
resampling, interpretive uncertainty, and display exaggeration separately. More
decimal places do not imply better accuracy. No global layer is claimed to be
accurate to 10 m.

## Dataset Findings

| Layer | Status | Source and runtime facts | Scientific limit |
| --- | --- | --- | --- |
| Surface color | observational composite | NASA Blue Marble, 5400 x 2700, about 7.4 km/pixel at equator | visual context only; not analytical terrain |
| Relief | derived visualization | GEBCO_2024 official WMS, 2048 x 1024, about 19.5 km/pixel at equator; source grid interval 15 arc-sec | heterogeneous source accuracy and interpolation; grid interval is not accuracy |
| Plate boundaries | interpretive model | PB2002, EPSG:4326, 5,824 service records grouped into 1,696 runs; mean source step 44.7 km, range 1-109 km; runtime step <= 28 km | no uniform global positional uncertainty; not surveyed lines |
| Earthquakes | observational | USGS ComCat, 17,833 M >= 4 events, 2025-07-28 to 2026-07-28 | event-specific accuracy varies; summary response does not guarantee full error ellipses |
| Stations | observational metadata | EarthScope IU stations ANMO, PAYG, KIP, MAJO, NWAO, KONO | station digits retained; no universal site-survey uncertainty inferred |
| Interior layers | schematic | shared boundaries at 70, 410, 660, 2890, 5150, and 6371 km | globally variable Earth structure reduced to canonical shells |
| Waves | schematic | piecewise radial velocity; S=0 in liquid outer core; direct S suppressed beyond 103 degrees | not PREM, not full ray tracing, no waveform inversion |
| Boreholes | synthetic | 24 deterministic fixtures; physical inspector depth, 14x scene display | not real drilling records |
| Field volume | synthetic | 28 x 14 x 28 deterministic anomaly samples | not measured tomography |
| Transect derived fields | synthetic/schematic | great-circle position with generated topography, Moho, slab, and temperature context | not an observational cross section |

## Pipeline Audit

### Reprojection

- All geographic inputs are normalized to longitude/latitude and converted to 3D
  unit vectors with one shared axis convention.
- PB2002 line rendering is based on spherical interpolation, so the antimeridian
  is not joined by a spurious 2D chord.
- Event depth uses `r = (6371 - depthKm) / 6371`.

### Geometry

- The globe uses closed shell geometry, not clipped overlapping spheres.
- Each cut shell has outer and inner surfaces plus two orthogonal radial caps.
- Neighboring canonical shells share boundaries; geometry tests check finite
  normals and radius bounds.
- Exploded offsets alter display position only.

### Overlays

- PB2002 classes map to convergent, divergent, transform, and uncertain styles.
- Lines are batched with stable screen-space width and a small surface offset to
  avoid z-fighting.
- Earthquakes are not jittered.
- Focal mechanisms are unavailable unless supplied; a decorative mechanism is not
  substituted.
- Nearest-boundary association is explicitly contextual, not causal.

### Rendering

- NASA color and GEBCO relief are separate material inputs.
- ACES and sRGB are configured once on the live renderer.
- Wavefronts use low-opacity shells with Fresnel edges; three nearest station
  paths limit occlusion.
- Observational and synthetic layers are labeled in the Inspector Method tab.

## Reproducibility

Source caches:

- `data/sources/pb2002-arcgis-2026-07-28.json`
- `data/sources/usgs-earthquakes-m4-2025-07-28--2026-07-28.geojson`
- `data/sources/earthscope-iu-stations-2026-07-28.txt`

Checksums are included in generated metadata. `npm run generate-data:offline`
rebuilds PB2002, USGS, and EarthScope products without a network request.
