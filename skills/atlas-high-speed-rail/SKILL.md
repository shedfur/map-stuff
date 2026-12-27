---
name: atlas-high-speed-rail
description: Research high-speed rail corridors and civil, track and systems contracts, trace alignments, and verify station order and section pages in the Atlas.
---

# High-speed rail

Use the [corridor workflow](../atlas-corridors/SKILL.md) for evidence, packaging and additive imports. Start with the implementing authority's station list and civil package table. Check tender revisions against later contract notices. Record the chainage edition, letter of acceptance or signing date and contractor consortium. Distinguish public progress from scheduled service. Keep the station-to-station distance separate from limits that include approaches and depots.

Choose one continuous main track, checking the route direction, tunnels, river crossings and terminal locations. Exclude yard tracks, crossovers and parallel duplicates. Preserve OpenStreetMap way references, extract date and attribution. Check station positions against the alignment and authoritative sequence. Explicitly flag interpolation and missing geometry. Never count rolling stock facilities, electrical contracts or overlapping track packages as additional main line kilometres.

Use one parent corridor, stable ordered civil section paths and station points. Show shared awards by discipline with their own limits and evidence. Distinguish maintenance of infrastructure from passenger operations. Give partially verified awards a coverage note. Test ordered station names, continuous section boundaries, unique station ownership, lengths, funding or contractor claims and KMZ round-trip. Test station clicks, category menu, builder search and deep links on desktop and mobile. Check the [map workflow](../atlas-map/SKILL.md) before changing shared controls.

## Mumbai–Ahmedabad

The researched project uses `high-speed-rail/mahsr`. The demo seed reuses that path with different records. Do not combine them. Keep evidence and scope in [mahsr.json](../../data/mahsr.json), ordered geometry in [mahsr-line.json](../../data/mahsr-line.json) and derived layers in the [generator](../../scripts/mahsr.mjs).

* To reproduce the centreline, download the authority KMZ identified by the kmz field and run `python3 scripts/mahsr-alignment.py FILE.kmz` with Shapely 2. The [extractor](../../scripts/mahsr-alignment.py) checks the source digest. This CAD export has 198,042 line strings. Block 508B59C:1 merges into one path after rounding endpoints to seven decimals. The final mainline chainage series continues beyond it. Use those markers through 508+000. A generic KMZ import would include text and yard drawings. The earlier OSM comparison trace is not part of the dataset.
* Station text is offset from the track. Project the nearest label to the assigned section. The drawing begins at zero and only covers the approach to C-8. Document both missing ends and never inflate track length to match civil scope. Treat the contract month as the earliest documented contract milestone, not a precise commencement date.
* Check the [authority's technical page](https://nhsrcl.in/technical-details.aspx) and [JTTRI table on page 62](https://www.jttri.or.jp/dayori_16.pdf#page=62). One Japanese 億 INR equals ten crore rupees. Preserve estimates, consortium shares and currency distinctions. [Archive links](../../src/app/lib/railSources.mjs) handle superseded NHSRCL URLs. Recheck award amounts against the original bid terms before replacing a figure.
* Run `node --experimental-strip-types scripts/mahsr.mjs --check`, then omit --check to write the archive. Use --insert-local to insert missing demo records. Rebuild the fallback with `node --experimental-strip-types scripts/snapshot.mjs`, then repeat with --check. Run `node --test tests/mahsr.test.mjs tests/snapshot.test.mjs tests/skills.test.mjs`. Inspect /high-speed-rail/mahsr, /high-speed-rail/mahsr/c-4, a station selection and /mahsr.kmz. Verify the live database separately from the bundled snapshot.
