# Performance Budget

## Loading

- Initial interactive shell target: below 1.5 MB compressed where practical.
- The Three.js renderer is isolated in a lazy chunk.
- Datasets are local and loaded after the shell.
- No external APIs, paid services, serverless functions, or remote databases.

## Runtime

- Desktop target: stable 60 FPS.
- Reduced quality target: stable 30 FPS on weaker devices.
- Device pixel ratio is capped by quality mode.
- Seismic points render through buffer attributes, not React elements.
- Layer shells use reused geometries and low material count.
- React state is not updated every frame.
- The scene pauses when the tab is hidden.

## Quality Modes

| Mode | DPR | Points | Labels | Volume |
| --- | --- | --- | --- | --- |
| Auto | capped by device | filtered visible set | adaptive | enabled |
| Low | 1.0 | capped | sparse | low opacity / fewer meshes |
| High | 1.75 | full filtered set | fuller | full synthetic isosurfaces |

## Debug Panel

Debug exposes FPS, frame time, renderer, DPR, draw calls, triangles, approximate point count, and quality mode. It remains hidden unless opened from the Method/About panel.

## Recovery

The app detects WebGL support and context loss. If the renderer cannot start, it presents a static data-first observatory with the same inspector, timeline, and accessible tables.
