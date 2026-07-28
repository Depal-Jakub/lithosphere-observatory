# Coordinate System And Precision

## Coordinate Contract

- Longitude: `[-180, 180]` degrees.
- Latitude: `[-90, 90]` degrees.
- Depth: kilometers below the nominal surface.
- Earth radius: `6371 km`.
- Normalized radius: `r = (6371 - depthKm) / 6371`.
- World axes:
  - `x = cos(lat) * sin(lon)`
  - `y = sin(lat)`
  - `z = cos(lat) * cos(lon)`

PB2002 uses service coordinates identified as `EPSG:4326`. USGS and EarthScope
deliver geographic longitude/latitude. Runtime rendering converts every dataset
to a 3D unit vector before drawing; boundaries do not depend on a 2D map seam.

## Precision Versus Accuracy

Decimal coordinate digits are retained for reproducibility. They do not create
measurement accuracy. The application distinguishes:

- stored numeric precision,
- source or grid resolution,
- observational or interpretive uncertainty,
- runtime resampling,
- display exaggeration.

No global dataset is advertised as accurate to 10 m.

## Surface Raster Mapping

NASA and GEBCO assets use equirectangular UVs on the same longitude convention as
events and boundaries. NASA is the visible color layer. GEBCO is a low-amplitude
bump input only. The 2048 x 1024 GEBCO runtime image is roughly 19.5 km/pixel at
the equator even though the underlying source grid interval is 15 arc-seconds.

## Boundaries And Geodesics

PB2002 source steps are joined only when class and topology remain contiguous.
Great-circle interpolation on 3D unit vectors limits the runtime gap to 28 km.
Screen-space line widths are batched by semantic type:

- convergent,
- divergent,
- transform,
- uncertain or other.

Transects also use great-circle interpolation. Distances use the haversine
formula on the canonical spherical radius.

## Canonical Interior Model

| Boundary or layer | Depth km | Status |
| --- | ---: | --- |
| Surface | 0 | nominal |
| display crust | 0-70 physical, 115 displayed when exaggerated | schematic display |
| upper mantle | 70-410 | canonical schematic |
| transition zone | 410-660 | canonical schematic |
| lower mantle | 660-2890 | canonical schematic |
| outer core | 2890-5150 | canonical schematic |
| inner core | 5150-6371 | canonical schematic |

Real discontinuity depths vary laterally. The table is a consistent rendering
model, not a global inversion.

## Display Exaggeration

- Crust can be shown at `115 km` thickness for legibility.
- Borehole scene depth is multiplied by `14`.
- Inspector values retain physical source or fixture units.
- Exploded offsets are layout transforms only and never alter reported depth.

## Validation

`npm run validate-datasets` checks provenance classification, CRS metadata,
coordinate/depth ranges, PB2002 geometry, source counts, station epochs,
borehole continuity, and volume byte size. Unit tests additionally cover
equirectangular alignment, cutaway bounds/normals, wave constraints, and
great-circle calculations.
