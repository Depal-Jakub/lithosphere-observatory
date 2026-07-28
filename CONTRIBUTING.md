# Contributing

Contributions that improve rendering quality, data provenance, accessibility,
performance, or scientific clarity are welcome.

## Development

```bash
npm install
npm run dev
```

Node.js 22 or newer is required.

## Before Opening A Pull Request

```bash
npm run check
npm run test:e2e
```

Keep changes focused and include tests for behavior that affects shared
coordinates, geometry, data contracts, filtering, or user workflows.

## Scientific Integrity

- Preserve source attribution and dataset classification.
- Do not infer measurement accuracy from stored decimal precision.
- Label schematic, derived, and synthetic layers explicitly.
- Do not invent missing catalog fields or focal mechanisms.
- Document any resampling, simplification, display exaggeration, or uncertainty.

## Data Changes

When refreshing a source:

1. retain the source response under `data/sources/`,
2. update access dates and checksums,
3. rebuild the corresponding runtime dataset,
4. run `npm run validate-datasets`,
5. document material record-count or resolution changes.

## Reporting Issues

Use [GitHub Issues](https://github.com/Depal-Jakub/lithosphere-observatory/issues)
and include the browser, GPU/WebGL status, viewport, reproduction steps, and a
screenshot when the problem is visual.
