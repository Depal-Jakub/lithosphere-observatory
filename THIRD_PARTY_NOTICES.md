# Third Party Notices

This project uses open-source npm packages listed in `package.json`, including
React, Vite, Three.js, React Three Fiber, drei, three-mesh-bvh, d3-contour,
d3-geo, Motion, Zustand, html-to-image, Vitest, Testing Library, and Playwright.

Runtime geophysical content combines observational, interpretive, derived,
schematic, and deterministic demonstration layers. NASA imagery, GEBCO relief,
PB2002 boundaries, USGS catalog records, and EarthScope station metadata retain
their upstream attribution and usage terms. See `ATTRIBUTIONS.md` and
`docs/DATA_SOURCES.md`.

`html-to-image` is loaded dynamically only when full-dashboard export is requested.
No third-party API keys or paid services are required.

For the resolved transitive package graph, run:

```bash
npm install
npm ls --all
```

For package-level license text, inspect each installed package's `license` metadata
or included `LICENSE` file. The project's lockfile pins the resolved dependency
graph.
