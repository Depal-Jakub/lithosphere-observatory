<div align="center">

# LITHOSPHERE

### Deep Earth Observatory

Interactive WebGL exploration of Earth's surface, interior structure, plate
boundaries, seismic events, stations, wave propagation, boreholes, and derived
geophysical fields.

[![Quality](https://img.shields.io/github/actions/workflow/status/Depal-Jakub/lithosphere-observatory/ci.yml?branch=main&label=quality&style=flat-square)](https://github.com/Depal-Jakub/lithosphere-observatory/actions/workflows/ci.yml)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=081015)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL-ffffff?style=flat-square&logo=threedotjs&logoColor=000000)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/github/license/Depal-Jakub/lithosphere-observatory?style=flat-square)](LICENSE)

[Live observatory](https://depal-jakub.github.io/lithosphere-observatory/)
·
[Watch the desktop demo](docs/media/lithosphere-desktop-demo.mp4)
·
[Watch the mobile demo](docs/media/lithosphere-mobile-demo.mp4)
·
[Scientific method](docs/SCIENTIFIC_METHOD.md)
·
[Architecture](docs/ARCHITECTURE.md)

</div>

[![LITHOSPHERE cutaway observatory](docs/media/lithosphere-cutaway.png)](https://depal-jakub.github.io/lithosphere-observatory/)

## Overview

LITHOSPHERE is a browser-based scientific visualization instrument built around
one live React Three Fiber renderer. It combines a textured globe, custom
closed-shell cutaway geometry, source-backed geospatial overlays, an interactive
seismic timeline, and deterministic explanatory simulations in a single
responsive workspace.

The central scene is always rendered in real time. Cutaway, exploded layers,
wavefronts, borehole descent, field volume, and transects are geometry and data
systems, not prerendered views.

## What It Demonstrates

| Area | Implementation |
| --- | --- |
| Scientific 3D | Custom spherical shell geometry with shared radial boundaries and closed orthogonal cut faces |
| Geospatial rendering | One longitude/latitude convention, great-circle interpolation, antimeridian-safe plate boundaries |
| Data visualization | 17,833-event USGS timeline with exact UTC windows, filters, drag navigation, provenance, and event inspection |
| GPU rendering | ACES tone mapping, sRGB output, adaptive DPR, geological materials, atmosphere, clouds, line batching |
| Simulation | P/S teaching model, worker-driven traces, borehole descent, transect profile, deterministic anomaly volume |
| Product engineering | URL-restorable state, keyboard controls, responsive mobile dock, data table, PNG export, WebGL fallback |
| Quality | Dataset validation, 37 unit/geometry tests, 22 Playwright scenarios across desktop and mobile projects |

## Observatory Modes

| Mode | Experience | Scientific status |
| --- | --- | --- |
| Planet Overview | Surface imagery, relief, atmosphere, clouds, plate classes, seismic context | observational composite + interpretive overlays |
| Cutaway | Quarter-sector removal with canonical crust, mantle, and core shells | schematic interior model |
| Exploded Layers | Shared shells separated along a deterministic presentation axis | schematic educational view |
| Seismic | Catalog event selection, station comparison, wave propagation, timeline exploration | observational events + schematic waves |
| Boreholes | Selectable paths, lithology intervals, synchronized descent | deterministic demonstration fixtures |
| Field Volume | Thresholded temperature-anomaly field and 3D probe | deterministic demonstration field |
| Transect | Great-circle drawing and synchronized distance-depth profile | derived/schematic profile |

## Engineering Highlights

- **Closed cutaway geometry.** Each layer contains outer and inner spherical
  surfaces plus two radial caps. Adjacent layers reuse canonical boundaries to
  avoid gaps and z-fighting.
- **Geodesic plate rendering.** PB2002 source steps are grouped by semantic class
  and interpolated on the sphere with a maximum 28 km rendered step.
- **Source-aware timeline.** Events are positioned by USGS origin timestamp, not
  array order. Dense views use deterministic time buckets while preserving the
  largest and selected events.
- **Honest precision.** Stored coordinate digits, raster resolution,
  interpretive uncertainty, runtime resampling, and visual exaggeration are
  documented separately.
- **Single renderer ownership.** Camera, quality profile, simulation clock,
  interaction state, telemetry, and export all operate against one WebGL canvas.

## Architecture

```mermaid
flowchart LR
    A["Versioned source snapshots"] --> B["Ingest and validation scripts"]
    B --> C["Normalized runtime datasets"]
    C --> D["React application state"]
    D --> E["React Three Fiber scene"]
    D --> F["Inspector and timeline"]
    E --> G["Earth shells and materials"]
    E --> H["Plates, events, waves, boreholes, volume"]
    D --> I["Simulation worker"]
```

See [Architecture](docs/ARCHITECTURE.md) for module ownership, render flow, and
the data pipeline.

## Scientific Data

| Dataset | Runtime use | Important limit |
| --- | --- | --- |
| NASA Blue Marble | 5400 x 2700 surface color | visual context, not analytical elevation |
| GEBCO_2024 | 2048 x 1024 relief shading | grid interval is not positional accuracy |
| PB2002 | 5,824 source steps grouped into 1,696 boundary runs | interpretive model with no uniform global uncertainty |
| USGS ComCat | 17,833 M >= 4 events, 2025-07-28 to 2026-07-28 | event quality and uncertainty vary |
| EarthScope | six selected active IU station epochs | station metadata, not waveform data |

Synthetic and schematic layers are labeled in the interface and documentation.
LITHOSPHERE is not a hazard, navigation, drilling, engineering, or operational
monitoring product.

Read [Data Sources](docs/DATA_SOURCES.md), [Data Audit](docs/DATA_AUDIT.md), and
[Scientific Method](docs/SCIENTIFIC_METHOD.md) for the complete provenance and
uncertainty model.

## Gallery

<table>
  <tr>
    <td width="50%"><img src="docs/media/lithosphere-overview.png" alt="Planet overview with plate boundaries"></td>
    <td width="50%"><img src="docs/media/lithosphere-exploded.png" alt="Exploded Earth layers"></td>
  </tr>
  <tr>
    <td align="center"><strong>Planet overview</strong></td>
    <td align="center"><strong>Exploded layers</strong></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/media/lithosphere-seismic.png" alt="Seismic event and inspector"></td>
    <td width="50%"><img src="docs/media/lithosphere-timeline.png" alt="Interactive seismic timeline"></td>
  </tr>
  <tr>
    <td align="center"><strong>Seismic inspection</strong></td>
    <td align="center"><strong>Source-aware timeline</strong></td>
  </tr>
</table>

## Run Locally

Requirements: Node.js 22+ and a browser with WebGL 2.

```bash
git clone https://github.com/Depal-Jakub/lithosphere-observatory.git
cd lithosphere-observatory
npm install
npm run dev
```

Vite starts the observatory at `http://localhost:5173/`.

## Validate

```bash
npm run check
npm run test:e2e
```

`npm run check` validates source metadata and dataset invariants, runs the unit
and geometry suite, type-checks the project, and produces a production build.

## Rebuild Data

Committed source snapshots make the main scientific datasets reproducible without
a network request:

```bash
npm run generate-data:offline
```

To refresh upstream data where supported:

```bash
npm run generate-data
```

## Project Map

```text
src/
  components/       instrument UI, inspector, timeline, export
  scene/            renderer, Earth system, geometry, materials, overlays
  store/            application and simulation state
  utils/            coordinates, filtering, timeline, export, URL state
  workers/          deterministic simulation work
scripts/            data ingest, fixture generation, dataset validation
data/sources/       versioned upstream snapshots
public/data/        normalized runtime datasets
tests/              unit, geometry, data, and browser tests
docs/               architecture, method, provenance, QA, media
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Scientific Method](docs/SCIENTIFIC_METHOD.md)
- [Data Sources](docs/DATA_SOURCES.md)
- [Data and Coordinates](docs/COORDINATES.md)
- [Data Audit](docs/DATA_AUDIT.md)
- [Quality Assurance](docs/QUALITY_ASSURANCE.md)
- [Design System](docs/DESIGN_SYSTEM.md)
- [Interaction Contract](docs/INTERACTIONS.md)
- [Performance Budget](docs/PERFORMANCE.md)
- [Attributions](ATTRIBUTIONS.md)

## Author

**Jakub Paluszkiewicz**

[GitHub](https://github.com/Depal-Jakub)

## License

Application source is available under the [MIT License](LICENSE). Scientific
datasets, imagery, fonts, and third-party packages retain their upstream terms
and attribution requirements. See [Attributions](ATTRIBUTIONS.md) and
[Third-Party Notices](THIRD_PARTY_NOTICES.md).
