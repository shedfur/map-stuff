---
name: atlas-map
description: Trace MapLibre rendering, route interactions, shared filter URLs, historical stages and geometry loading in the Atlas viewer.
---

# Diagnose the viewer

Start with a reproducible URL. Compare the catalog and [Viewer.js](../../src/app/Viewer.js) selection with [useGeometry](../../src/app/lib/useGeometry.js) and the [renderer](../../src/app/components/map/map.js). Missing IDs before fetch suggest a filter or route issue. For stale layers inspect repeated id and revision parameters. Cache keys use revision or upload time. Preserve request cancellation and partial results when changing batches.

Retain geographic indexes and state outlines. The map and statistics API ignore legacy state parameters and measure full routes. Historical views use the last eligible event with a stage and current geography. See [insights](../../src/app/lib/insights.mjs). Check these rules before changing map bounds or totals.

Run `node --test tests/insights.test.mjs tests/basemap.test.mjs`. With WebGL 2 check a shared deep link, rapid filter changes, hover and Escape, theme changes and small-screen fit. Check admin preview too for shared style edits.

The shared renderer limits zoom-out to 0.15 zoom levels beyond the fitted India bounds. Check the minus control, viewport resizing and shared camera URLs when changing fit or padding.

For Delhi Metro, keep contractors on the numbered line. The network directory lists routes only. Check the directory title and an actual route click at desktop and phone widths. For a shared interchange ask the user to select a route before showing awards. Verify a firm opens only its contracts for that line. A line award does not establish exact segment boundaries.

For the local navigation redesign consult the [proposed interaction plan](../../docs/atlas-redesign.md). Distinguish proposed behavior from the running app. Compare selection via menu, map, search and URL, including Back and touch-only navigation. Test with a large catalog without loading every project's geometry to populate a menu.

## Route hierarchy

Use [hierarchy.mjs](../../src/app/lib/hierarchy.mjs) to normalize records and build the menu. Follow the role and routeId fields across project and component collections. A network contains routes. A route owns packages, contracts, stations and timeline details. Keep the menu at route level. For expressways supply a verified authority on the project. Leave unknown authorities ungrouped. Metro networks contain selectable lines. A standalone high-speed rail corridor is directly selectable.

Keep existing public IDs and archives independent of grouping. Test a new authority with its scoped map, route back link, and search by parent and child. Run `node --test tests/hierarchy.test.mjs` and verify the same menu on hover and touch. Check that an existing package link still opens inside the correct route.

The viewer uses one map. When changing sharing, open an old comparison URL and verify that ordinary filters still apply and new shared links omit obsolete comparison parameters.

For route directory changes, group layer statuses by routeId. Verify a metro line only lists its own stages and an expressway collects stages from all its packages.
