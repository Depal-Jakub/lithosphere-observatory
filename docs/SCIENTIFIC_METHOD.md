# Scientific Method And Scope

## Model Status

LITHOSPHERE is a visualization and interaction system, not a forecast, hazard
product, seismic inversion, navigation tool, or drilling model. Each layer carries
one of five statuses: observational, observational composite, interpretive model,
derived visualization, or synthetic/schematic.

## Surface

NASA Blue Marble supplies color context at 5400 x 2700 pixels in balanced/high
quality. GEBCO_2024 official WMS relief is stored at 2048 x 1024 and used only as
a low-amplitude bump map. The GEBCO source grid interval is 15 arc-seconds, but
the underlying measurements and interpolated regions have heterogeneous accuracy.
Neither raster is exposed as analytical elevation.

## Plate Boundaries

The app ingests PB2002 source steps in `EPSG:4326` without jitter or geometric
simplification. It groups only contiguous steps of the same semantic source class.
The renderer uses geodesic interpolation with at most 28 km between vertices and
batches four line classes in 3D, avoiding longitude-seam joins and z-fighting.

The ArcGIS snapshot has 5,824 records while Bird (2003) describes 5,819. The five
record difference is documented and no feature is silently discarded. PB2002 is
an interpretive model with no uniform global positional uncertainty.

## Earthquakes And Stations

The local USGS ComCat snapshot contains 17,833 M >= 4 earthquakes from
2025-07-28 through 2026-07-28. Coordinates, depth, magnitude, time, review status,
and summary quality fields are retained. Focal mechanisms are not invented.

Six selected active IU station epochs come from the EarthScope FDSN Station
service. Station coordinates and elevation are observational metadata; the
response does not provide a universal site-survey uncertainty.

## Seismic Timeline

Timeline positions are computed from each USGS origin timestamp in UTC, not from
array order. The `1H`, `6H`, `24H`, `7D`, `30D`, and `1Y` controls define exact
trailing windows; `ALL` shows the complete local snapshot. Dragging the plot,
using the earlier/later buttons, or moving the navigator changes the window end
within the catalog bounds. Playback advances by a range-aware UTC step.

The plot retains all events for filtering and counts. To keep rendering bounded,
it displays at most 520 deterministic time buckets, preserving the largest event
in each bucket and the selected event. Point color encodes catalog depth only.
The selected-event panel links to the corresponding USGS record and reports the
stored origin time, place, magnitude type, depth, station count, and RMS value.
Nearest PB2002 distance is computed locally on a sphere and is labeled as a
derived, non-causal association. Numeric precision follows the source snapshot;
it is not a claim of equivalent geodetic accuracy.

## Wave Model

Wave arrivals use a piecewise radial velocity approximation. P waves may traverse
the core. S-wave velocity is set to zero in the liquid outer core, and direct
schematic S paths beyond 103 degrees are suppressed. Three nearest-station paths
are shown to limit clutter. Wavefronts, ray curvature, travel times, and 96-sample
traces are teaching approximations, not PREM ray tracing or observed waveforms.

## Interior Geometry

All layers use one canonical `6371 km` Earth radius and shared boundaries at
70, 410, 660, 2890, and 5150 km depth. These values are stable schematic
boundaries; real discontinuities vary laterally. The cutaway is closed shell
geometry with outer/inner surfaces and two orthogonal radial caps. Exploded mode
reuses those shells and changes only their layout offsets.

The crust can be displayed as 115 km thick and boreholes at 14x depth. These are
explicit display exaggerations; inspector values remain physical.

## Synthetic Fixtures

Twenty-four boreholes, lithology intervals, the 28 x 14 x 28 anomaly volume,
trace pulses, and non-catalog transect fields are deterministic demonstrations.
They are not observations, measured tomography, or drilling records.

## Rendering And Telemetry

The renderer uses sRGB output, ACES filmic tone mapping, depth-tested surface
materials, batched screen-space boundary lines, and restrained additive
wavefronts. Camera coordinates, FPS, and frame time come from the active render
loop. `EST VRAM` is explicitly an estimate, not a hardware query.
