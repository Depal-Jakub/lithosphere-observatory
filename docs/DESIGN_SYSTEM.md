# Design System

LITHOSPHERE uses an "obsidian seismograph" design language: a dark mineral
scientific instrument with a dominant 3D Earth, narrow technical panels, a right
inspector, and a bottom seismic timeline. The app is a one-screen observatory,
not a landing page.

## Palette

| Role | Token | Value |
| --- | --- | --- |
| Background | `--bg` | `#07090B` |
| Surface | `--surface` | `#0D1114` |
| Raised surface | `--surface-2` | `#12181C` |
| Text | `--text` | `#E7E2D8` |
| Muted text | `--muted` | `#7E898E` |
| Measurement cyan | `--cyan` | `#55E6E0` |
| Magma orange | `--magma` | `#FF6B35` |
| Mineral lime | `--lime` | `#B8F26D` |
| Fault red | `--fault` | `#E84A5F` |
| Hairline | `--line` | `rgba(255,255,255,.12)` |

No cream backgrounds, glassmorphism, broad bloom, or random neon effects. Accent color must encode state or data.

## Typography

- Main labels and names: Space Grotesk, upper-case, short phrases.
- Data, coordinates, magnitudes, depths, timestamps: IBM Plex Mono with tabular numerals.
- Letter spacing is non-negative and restrained.
- UI chrome is explicitly sized; no browser default button/input typography.

## Geometry And Layout

- Radius range: 2-6 px.
- Panels behave like instrument inserts: thin lines, angular clipped corners, no soft cards.
- Desktop:
  - full-viewport 3D scene;
  - left instrument rail, 232 px;
  - right inspector, 360 px;
  - bottom seismic timeline, 190 px;
  - top telemetry strip;
  - floating layer controls over the scene.
- Mobile:
  - scene remains first;
  - inspector becomes a snapped bottom sheet;
  - tools move to a bottom dock;
  - timeline compacts above the sheet;
  - labels are reduced automatically.

## Component Families

- `InstrumentButton`: mode and tool actions, icon-first with concise label.
- `TelemetryCell`: mono numeric readouts.
- `ParameterTable`: dense inspector rows.
- `LayerRow`: layer toggle, opacity, isolate, x-ray.
- `TimelineControl`: histogram, brush, speed, range, play/pause.
- `BottomSheet`: mobile inspector.
- `MiniSignal`: SVG seismogram previews.

Cards are allowed only for repeated data rows and compact overlays. Sections are bands or instrument rails.

## Motion

- One shared simulation clock drives seismic playback and wave propagation.
- UI transitions use 160-420 ms cubic easing.
- Camera transitions are short, interruptible, and avoid uncontrolled auto-rotation.
- `prefers-reduced-motion` disables intro flourish and animated wave pulses, using static keyframes instead.

## First And Final Frame

First frame: half-lit Earth with subtle atmosphere, sparse seismic points, visible text "LITHOSPHERE" and "Drag to orbit. Scroll to inspect depth.", and a single "Enter observatory" CTA.

Post-entry frame: instrument rails reveal, seismogram activates, one synthetic wave passes through the globe, and the user can take over the camera immediately.

## Named Camera States

1. Planet Overview
2. Tectonic Focus
3. Cutaway
4. Borehole Descent
5. Transect Inspection

## Icon Treatment

Icons are geometric, line-based, and instrument-like. Stroke is consistent with the panel hairlines. Icons must be useful controls, not decoration.

## Focus And Accessibility States

Focus states use a cyan outline plus a dark offset outline. Disabled controls lower opacity and keep labels readable. Data encoded by color is paired with text, shape, or stroke pattern.
