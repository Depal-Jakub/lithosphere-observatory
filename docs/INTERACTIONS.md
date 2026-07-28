# Interaction Contract

Every visible command in LITHOSPHERE updates local UI or scene state.

## Core Modes

| Mode | Contract |
| --- | --- |
| Surface | Surface texture, plate boundaries, stations, and recent seismic points remain visible. |
| X-Ray | Internal layers become translucent and depth points remain spatially correct. |
| Cutaway | A sector cut reveals internal layers, a depth scale, and a movable angle/depth control. |
| Exploded Layers | Layers separate along one axis while preserving order and relative radii. |
| Seismic | Events, wave propagation, stations, and timeline are prioritized. |
| Boreholes | Borehole traces and lithology column are prioritized; descent controls appear. |
| Field Volume | Temperature anomaly isosurfaces, threshold, opacity, transfer function, and probe controls appear. |

## Signature Interactions

1. Smoothly reveal a cutaway sector.
2. Explode Earth layers along a technical axis.
3. Propagate P, S, and surface waves from a selected event.
4. Draw a transect and generate a synced distance-depth profile.
5. Descend along a selected borehole with depth and lithology sync.
6. Probe the synthetic volume field for temperature anomaly.

## Input Model

- Drag: orbit camera.
- Wheel/pinch: inspect depth/zoom.
- Click/tap event: select earthquake.
- Click/tap borehole: select borehole.
- Transect tool: click two or more surface points, then generate profile.
- Keyboard:
  - `1`-`7`: modes.
  - `Space`: play/pause timeline.
  - `W`: wave propagation.
  - `T`: draw transect.
  - `B`: borehole descent.
  - `R`: reset view.
  - `F`: fullscreen.
  - `?`: shortcuts/about.
  - `Escape`: close overlays or exit drawing.

## Selection Rules

Inspector supports plate, boundary, earthquake, station, borehole, lithology interval, field sample, and transect. Dense point sets have Previous/Next controls and an accessible data table.

## Reset Rules

- Reset view restores the camera state and active mode defaults.
- Reset all clears localStorage, URL state, filters, timeline playback, selections, and quality overrides.

## Export

Export PNG captures the current viewport when supported. If WebGL capture is blocked, the command creates a metadata-only download with the current state rather than doing nothing.
