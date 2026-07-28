# Architecture

LITHOSPHERE is a client-side React application with one WebGL renderer, one
camera owner, versioned local datasets, and no runtime backend dependency.

## System Map

```mermaid
flowchart TD
    sources["Versioned source snapshots"] --> ingest["Ingest and validation scripts"]
    ingest --> runtime["Normalized assets in public/data"]
    runtime --> loaders["Typed data loaders"]
    loaders --> store["Zustand observatory state"]
    store --> ui["Instrument UI and inspector"]
    store --> scene["React Three Fiber scene"]
    store --> worker["Simulation worker"]
    worker --> store
    scene --> earth["Earth shells and materials"]
    scene --> overlays["Plates, events, stations, waves, boreholes, volume"]
```

## Ownership

| Area | Primary modules | Responsibility |
| --- | --- | --- |
| Application shell | `src/App.tsx`, `src/main.tsx` | loading, error boundaries, layout, global keyboard routing |
| State | `src/store/observatoryStore.ts` | mode, selection, camera presets, layers, timeline, simulations, URL state |
| Renderer | `src/scene/EarthScene.tsx` | canvas, camera, lights, quality profile, frame telemetry |
| Earth system | `src/scene/earth/EarthSystem.tsx` | surface, atmosphere, clouds, shells, cutaway and exploded transforms |
| Geometry | `src/scene/earth/geometry/` | closed shell generation and equirectangular sphere mapping |
| Materials | `src/scene/earth/materials/` | geological surface and interior material families |
| Overlays | `src/scene/overlays/` | plate boundary line batching and other source-backed context |
| Simulation | `src/utils/simulation.ts`, `src/workers/` | wave arrivals, traces, field work, non-render-thread calculations |
| Instrument UI | `src/components/` | inspector, timeline, layer controls, export, responsive controls |
| Data pipeline | `scripts/` | ingestion, normalization, deterministic fixtures, validation |

## Render Model

The application owns a single React Three Fiber `Canvas`. Modes do not swap in
separate renderers; they change visibility, material state, camera preset, and
layout transforms within the same scene graph.

The Earth model uses one normalized radius:

```text
normalizedRadius = (6371 - depthKm) / 6371
```

Cutaway shells contain:

1. an outer spherical surface,
2. an inner spherical surface,
3. two orthogonal radial caps,
4. shared boundary radii between neighboring layers.

Exploded mode reuses the same geometries and changes only their presentation
offsets.

## Coordinate Pipeline

All geographic inputs enter as longitude and latitude in degrees. They are
converted to 3D unit vectors with one shared convention before rendering.
PB2002 paths are interpolated on the sphere, which avoids a false chord at the
antimeridian. Event depth is applied radially after coordinate conversion.

See [Coordinate System And Precision](COORDINATES.md).

## Data Pipeline

```mermaid
flowchart LR
    upstream["NASA / GEBCO / PB2002 / USGS / EarthScope"] --> snapshots["data/sources"]
    snapshots --> scripts["scripts/ingest-*.mjs"]
    scripts --> validation["scripts/validate-datasets.mjs"]
    validation --> output["public/data and public/assets"]
    output --> app["typed browser loaders"]
```

Source snapshots and generated metadata retain access dates, record counts,
classification, coordinate reference information, checksums, and documented
uncertainty. The online pipeline can refresh upstream products; the offline
pipeline rebuilds the main datasets from committed snapshots.

## State And Interaction

Zustand owns renderer-independent application state. Selection, active mode,
timeline range, filters, layer settings, quality mode, camera preset, and
simulation state are shared between the 3D scene and the instrument UI.

Shareable state is serialized into the URL hash. The timeline and inspector
therefore remain synchronized with deep links without a backend session.

## Performance Strategy

- Adaptive device pixel ratio and geometry detail through quality profiles.
- Batched screen-space plate lines rather than one React object per segment.
- Bounded deterministic timeline sampling for dense ranges.
- Web Worker calculations for simulation work.
- Lazy export tooling.
- Local immutable textures and datasets with deployment cache headers.
- Render-loop telemetry separated from React's per-frame state path.

## Failure Modes

If WebGL is unavailable or the context cannot start, the app renders a
data-first fallback rather than a blank screen. Missing datasets produce an
explicit loading error. Browser tests exercise both paths.

## Verification

The test suite covers:

- coordinate transforms and antimeridian behavior,
- cutaway bounds, normals, and finite geometry,
- canonical layer boundaries,
- timeline windows and deterministic sampling,
- wave constraints and great-circle calculations,
- generated data ranges and checksums,
- desktop and mobile user workflows,
- static fallback and external-request isolation.
