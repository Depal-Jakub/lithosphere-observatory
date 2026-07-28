# Attributions

## NASA Blue Marble

Runtime color assets are derived from NASA Visible Earth Blue Marble / Blue
Marble Next Generation material.

- Collection: https://visibleearth.nasa.gov/collection/1484/blue-marble
- SVS source and credit: https://svs.gsfc.nasa.gov/3539
- Credit: NASA/Goddard Space Flight Center Scientific Visualization Studio;
  Blue Marble Next Generation data courtesy of Reto Stoeckli (NASA/GSFC).

The color imagery is visual context only and is not sampled as analytical terrain.

## NASA Clouds

- Source: https://visibleearth.nasa.gov/images/57747/blue-marble-clouds
- Credit: NASA Goddard Space Flight Center; image by Reto Stoeckli.

The cloud image is mapped to an independent transparent shell.

## GEBCO

- Runtime asset: `public/assets/gebco-2024-relief-2048.jpg`
- Official WMS: https://wms.gebco.net/mapserv
- Product information:
  https://www.gebco.net/data-products-gridded-bathymetry-data
- Citation: GEBCO Compilation Group (2024), GEBCO 2024 Grid,
  DOI `10.5285/1c44ce99-0a0d-5f4f-e063-7086abc0ea0f`.

The WMS image supplies low-amplitude shaded relief. Grid spacing is not treated
as source-data accuracy.

## PB2002

- Peter Bird source page:
  https://peterbird.name/publications/2003_pb2002/2003_pb2002.htm
- Citation: Bird, P. (2003), An updated digital model of plate boundaries,
  Geochemistry, Geophysics, Geosystems, 4(3), 1027.
- DOI: https://doi.org/10.1029/2001GC000252
- Runtime service snapshot:
  https://services.arcgis.com/jIL9msH9OI208GCb/arcgis/rest/services/Tectonic_Plates_Boundaries_and_Orogens/FeatureServer/4

PB2002 is an interpretive model and is rendered with attribution to Bird (2003).

## USGS ComCat

- FDSN Event service: https://earthquake.usgs.gov/fdsnws/event/1/
- Catalog documentation:
  https://earthquake.usgs.gov/data/comcat/
- Credit: U.S. Geological Survey Earthquake Catalog (ComCat).

USGS catalog fields are retained without coordinate jitter. Partner-source and
catalog notices remain applicable.

## EarthScope

- FDSN Station service:
  https://service.earthscope.org/fdsnws/station/1/
- Credit: EarthScope Consortium, NSF SAGE Facility.

## Fonts And Software

Space Grotesk and IBM Plex Mono are installed through npm font packages.
Runtime and development dependencies are recorded in `package-lock.json`; see
`THIRD_PARTY_NOTICES.md`.
