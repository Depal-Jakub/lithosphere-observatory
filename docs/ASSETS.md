# Asset Inventory

## Runtime Assets

All runtime assets are same-origin:

- Local font packages from npm: Space Grotesk and IBM Plex Mono.
- `public/assets/nasa-blue-marble-5400.jpg` - NASA Blue Marble Next Generation surface used by BALANCED and HIGH.
- `public/assets/nasa-blue-marble-2048.png` - NASA Blue Marble surface used by the inspector map and retained as a medium fallback.
- `public/assets/nasa-blue-marble-1024.jpg` - locally resized LOW/mobile surface fallback.
- `public/assets/nasa-clouds-2048.jpg` - NASA Blue Marble cloud composite used by BALANCED and HIGH.
- `public/assets/nasa-clouds-1024.jpg` - locally resized LOW/mobile cloud fallback.
- `public/data/plates.json`
- `public/data/earthquakes.json`
- `public/data/boreholes.json`
- `public/data/volume-field.json`
- `public/data/volume-temperature.bin`

The cutaway geometry, interior textures, core material, atmosphere, contour lines, fault marks, wavefronts, event markers, instrument traces, and interaction overlays are generated and rendered in code.

Full source and use notes are in [`ATTRIBUTIONS.md`](../ATTRIBUTIONS.md).

## Runtime Isolation

The public app does not hotlink images, fonts, models, tiles, APIs, or CDN assets. Every runtime asset is bundled under `public/`.

Portfolio screenshots and videos live under `docs/media/` and are never loaded by
the runtime application.
