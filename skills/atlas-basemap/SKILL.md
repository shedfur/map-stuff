---
name: atlas-basemap
description: Regenerate or diagnose Survey of India PMTiles, state outlines, city indexes and regional measurements.
---

# Trace a boundary issue

Distinguish missing artwork from incorrect region statistics. The map reads [india.pmtiles](../../public/india.pmtiles). Server measurements use [spatial.mjs](../../src/app/lib/spatial.mjs) and data/edges.gz. Replacing tiles alone leaves stored metrics unchanged.

- For blank boundaries check a byte range request to /india.pmtiles for HTTP 206 and Content-Range. Inspect the india source and states and india source layers in [basemap.mjs](../../src/app/components/map/basemap.mjs). Keep political outlines on the Survey of India source in both viewer and preview.
- For a rebuild follow [India basemap](../../README.md#india-basemap). Check the digest in [india-tiles.mjs](../../scripts/india-tiles.mjs). If it fails, review provenance and extraction before changing the pin. Use a shell with pipefail and write the candidate archive under .atlas-local first. Inspect the header and tiles before replacing the public file.
- For a source update review [geography.mjs](../../scripts/geography.mjs) and the [indexing procedure](../../README.md#existing-data-and-indexing). Preserve GeoNames attribution. Plan remeasurement separately because migration skips previously migrated records.

Run `node --test tests/basemap.test.mjs tests/insights.test.mjs`. Investigate changed tile counts before updating fixtures. Inspect islands, northeast and northern borders at overview and close zoom. Check a state-crossing line for conserved distance.
