# Data Sources

LITHOSPHERE deliberately separates observations, interpretive models, derived
visual products, schematic physics, and synthetic demonstrations.

## Source Matrix

| Dataset | Classification | Runtime representation | Resolution and uncertainty |
| --- | --- | --- | --- |
| NASA Blue Marble | observational composite | 5400 x 2700 color texture | about 7.4 km/pixel at the equator; visual context, not terrain data |
| GEBCO_2024 Grid | derived visualization | 2048 x 1024 official WMS shaded-relief image | about 19.5 km/pixel at runtime; source grid interval 15 arc-sec is not positional or depth accuracy |
| PB2002 | interpretive model | 1,696 contiguous semantic boundary runs from 5,824 source steps | published mean source-step length 44.7 km, range 1-109 km; no uniform global positional uncertainty |
| USGS ComCat | observational catalog | 17,833 M >= 4 earthquakes from 2025-07-28 through 2026-07-28 | event quality varies; catalog digits are retained but do not imply 10 m location accuracy |
| EarthScope FDSN Station | observational metadata | six selected active IU stations | station-level coordinates/elevation; site-specific survey uncertainty is not in the response |
| Boreholes | synthetic | 24 deterministic paths and lithology intervals | explanatory fixtures; depth is displayed at 14x in the scene |
| Field volume | synthetic | 28 x 14 x 28 temperature-anomaly samples | explanatory field, not measured tomography |
| Interior layers and waves | schematic | canonical radial shells and piecewise wave model | explanatory, not an inversion or full seismic ray solver |

## Primary Sources

- NASA Blue Marble:
  https://visibleearth.nasa.gov/collection/1484/blue-marble
- GEBCO grid products:
  https://www.gebco.net/data-products-gridded-bathymetry-data/gebco2025-grid
- GEBCO official WMS:
  https://wms.gebco.net/mapserv
- Bird, P. (2003), PB2002:
  https://doi.org/10.1029/2001GC000252
- PB2002 source page:
  https://peterbird.name/publications/2003_pb2002/2003_pb2002.htm
- USGS FDSN Event service:
  https://earthquake.usgs.gov/fdsnws/event/1/
- EarthScope FDSN Station service:
  https://service.earthscope.org/fdsnws/station/1/

## Processing

- PB2002 coordinates are ingested without jitter or simplification. Contiguous
  steps of the same source class are grouped, then geodesically resampled to at
  most 28 km between rendered vertices.
- USGS events retain catalog coordinates, depth, magnitude, timestamp, review
  status, and quality fields when present.
- The nearest PB2002 boundary is a derived contextual association. It does not
  establish causality.
- Focal mechanisms are shown as unavailable when the summary catalog does not
  provide them.
- EarthScope station coordinates are rendered directly on the same spherical
  longitude/latitude convention.
- NASA and GEBCO assets are sampled only by materials; no scientific elevation
  values are inferred from their pixels.

## Reproducibility

Raw source snapshots and their checksums are recorded in `data/sources/` and in
the generated JSON metadata. `npm run generate-data:offline` rebuilds PB2002,
USGS, and EarthScope products from those caches.

This project must not be used for hazard, drilling, navigation, engineering, or
public-safety decisions.
