---
name: atlas-map
description: Trace MapLibre rendering, route interactions, shared filter URLs, historical stages and geometry loading in the Atlas viewer.
---

# Diagnose the viewer

Start with a reproducible URL. Compare the catalog and [Viewer.js](../../src/app/Viewer.js) selection with [useGeometry](../../src/app/lib/useGeometry.js) and the [renderer](../../src/app/components/map/map.js). Missing IDs before fetch suggest a filter or route issue. For stale layers inspect repeated id and revision parameters. Cache keys use revision or upload time. Preserve request cancellation and partial results when changing batches.

State filters keep whole intersecting routes but measure only in-state distance. Historical views use the last eligible event with a stage and current geography. See [insights](../../src/app/lib/insights.mjs). Check these rules before changing map bounds or totals.

Run `node --test tests/insights.test.mjs tests/basemap.test.mjs`. With WebGL 2 check a shared deep link, rapid filter changes, hover and Escape, theme changes and small-screen fit. Check admin preview too for shared style edits.

The shared renderer limits zoom-out to 0.15 zoom levels beyond the fitted India bounds. Check the minus control, viewport resizing and shared camera URLs when changing fit or padding.

For Delhi Metro, keep contractors on the numbered line. The network directory lists routes only. Check the directory title and an actual route click at desktop and phone widths. For a shared interchange ask the user to select a route before showing awards. Verify a firm opens only its contracts for that line. A line award does not establish exact segment boundaries.

For the local navigation redesign consult the [proposed interaction plan](../../docs/atlas-redesign.md). Distinguish proposed behavior from the running app. Compare selection via menu, map, search and URL, including Back and touch-only navigation. Test with a large catalog without loading every project's geometry to populate a menu.
