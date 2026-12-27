---
name: atlas-metros
description: Research and map metro networks, line branches, interchanges, stations, construction stages and expansion plans in the infrastructure atlas.
---

# Build a metro network

1. Establish the operator, reporting date and scope from agency maps and project reports. Separate networks supervised by the same operator. Check opening announcements after the map date. Record passenger openings separately from trials, approvals, construction starts and foundation ceremonies.
2. Create one network project and one component per numbered line. A branch with its own line number gets its own component. Map disconnected operating sections as separate layers. Split on opening dates when supported. Do not draw a connector through a gap in service. Follow rings through the closing edge and preserve spurs without retracing them.
3. Compare open railway traces and station locations against the published station order. Check unmatched names, aliases, transferred stations, skipped stops and terminals. Use one running alignment per section. Exclude depots and sidings. Preserve attribution, source dates, estimated positions and gaps. Mark uncertain future routes as unmapped where no defensible alignment exists.
4. Count each served station once per numbered line, including interchanges on each line. Distinguish those counts from unique sites. Keep interchange names searchable and record connecting lines. Avoid counting a shared branch point twice on the same line. Store line colour independently of status. Use distinct patterns for construction and proposals.
5. Round-trip the KMZ via [the import workflow](../atlas-import/SKILL.md). Verify line totals, station counts, marker positions, section connectivity and missing geometry before importing. Preserve existing records and initialize history. Test station search, line isolation, stage and year filters, theme changes, downloads and mobile legibility. See [publication](../atlas-publish/SKILL.md).

## Delhi Metro reference implementation

Read [source decisions](../../README.md#delhi-metro), [line metadata](../../data/dmrc-lines.json) and [sections](../../data/dmrc-sections.json). Keep the line slug stable across [KMZ generation](../../scripts/dmrc.mjs) and [viewer colours](../../src/app/lib/metro.js). For a new operating section verify the DMRC commissioning date, replace overlapping works, and assign the shared stop to the earlier section. Treat stations opened after their tracks as point-only layers. Recheck interchange relationships when a line opens. The Pink loop closes at Maujpur-Babarpur and Soorghat has separate station status.

Run `node --experimental-strip-types scripts/dmrc.mjs --check` before rebuilding archives. After rebuilding, run `node --test tests/dmrc.test.mjs`. A repeated local insert skips matching IDs. Use reviewed revisions for existing data. Verify /metros/delhi, one line page, the station search for Kashmere Gate and an earlier year. Keep published operating km separate from computed trace lengths.

## Contractor coverage

Check line and section inputs for contract awards before diagnosing missing builder names in the viewer. For each verified award record the package ID, scope, limits, contractor or joint venture, date and source. Match the limits to affected sections independently of opening dates. Keep civil works, track and systems separate. Never attribute a package to an entire line without evidence of that scope.

For Delhi, maintain [contract records](../../data/dmrc-contracts.json) alongside the line catalog. The viewer and search API use dmrcContracts in MongoDB with a bundled fallback. Run `node scripts/publish-dmrc-contracts.mjs --local` for atlas_demo. For an authorized Atlas publication use the same command without --local and supply ATLAS_MONGODB_URI privately for the test database. The script checks line IDs, inserts missing records, rejects conflicting data and compares the readback. Deploy the viewer separately. Use the register's awardee and letter of acceptance columns, check the PDF page, preserve original crore amounts and note later amendments or overlapping awards. Where a contractor report confirms only scope, leave unverified fields null and explain the gap. Verify a network search, a line filter and a shared ?contract=DC-05 link.

Check the default Explore preview and the Contractors tab on both the network and an individual line. A database upload alone cannot add these controls to an older deployment. Compare local and production /metros/delhi?contract=all for visible contractor names and verify a package search.
