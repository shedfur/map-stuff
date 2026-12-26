---
name: atlas-import
description: Import or debug KML and KMZ layers, optimize route and station geometry, and regenerate the Delhi–Mumbai research snapshot.
---

# Follow one file through import

Trace [the worker](../../src/app/components/map/import.worker.js) to [parseMap](../../src/app/components/map/parse.mjs) and [optimize](../../src/app/lib/geometry.mjs). Reuse this parser in scripts. The filename selects KMZ decoding. All KML entries in a single archive feed one layer. Split separate construction stages into separate uploads.

Check route features in geojson, station features in stationsGeojson and the skipped count. MultiPoint expands into stations. Points retain properties. Lines lose styling and metadata. Preserve originals separately. Longitude comes first. Six-decimal rounding precedes adjacent duplicate removal, so short segments can collapse and invalidate a line.

Run `node --test tests/atlas.test.mjs tests/insights.test.mjs`. For parser changes include a nested multi-document archive, an empty archive, invalid coordinates and a station-only case. Check preview counts before publishing.

## Research snapshot

For Delhi–Mumbai, review [source notes](../../README.md#delhimumbai-expressway) and data/dme-*.json. Keep evidence for opening dates separate from progress and certificates. Run `node --experimental-strip-types scripts/dme.mjs` to regenerate the public KMZ. Review the resulting archive against the package records and approximate traces. Omit --replace-local during file generation because it wipes the demo database.
