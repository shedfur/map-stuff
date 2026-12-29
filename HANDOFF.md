# Atlas checkpoint · 27 December 2026

The bundled dataset combines Delhi–Mumbai, UPEIDA, MSRDC, Delhi Metro and Mumbai–Ahmedabad high-speed rail. Open /upeida for the collection and /expressway/ganga for an example package view. The researched database must stay separate from sample seeds and destructive DME replacement. The Atlas implementation was pushed to main. Inspect Git before editing.

Five UPEIDA alignments have 33 approximate package splits. All eight proposals now have indicative corridor sketches. Replace the illustrative bends with verified DPR or survey alignments through reviewed revisions. Confirm official opening or construction dates independently of tender awards.

Use the corridor skill and the UPEIDA section in README.md for sources, checks and local import. Recheck local ports 27018 and 3000 on resume.

Verification on 26 December passed npm test, npm run lint, TypeScript, an isolated production build, the offline generator and all six skill metadata checks. The local browser test opened the collection on desktop and mobile, filtered to Ganga package 12, checked the Delhi–Mumbai package list, fetched the 95 expressway layer geometries and downloaded all 14 UPEIDA archives. The repeated local import inserted zero records. No deployment was performed.

Expressway marker preference updated on 26 December. Omit junction markers. The original 13 town references have been superseded in public views and archives. Existing route geometry and rail station behavior are unchanged.

The map now has a responsive India zoom-out limit. Verified desktop and mobile zoom controls, resize and a shared URL below the limit. Tests and lint passed.

Delhi Metro is available at /metros/delhi. The current snapshot has 16 projects and 158 layers including 55 DMRC layers. See the metro skill for sources, generation and checks. The line directory includes 10 active lines and two Golden lines. The full archive includes 271 operating station entries plus 80 non-operating markers. Use the Stations tab or search for an interchange. Repeat import inserted no duplicates. The sample Delhi project conflicts with this dataset.

Watch for passenger opening notices for Soorghat and Krishna Park Extension to Deepali Chowk. The expansion geometry is indicative. Replace estimates with verified track data when available. The local application was tested on desktop and mobile. No deployment was performed.

The production alias is https://map-stuff.vercel.app/. Check GitHub deployments against the current commit and inspect /api/atlas before assuming local project data is hosted. The release request covers code and committed assets. A subsequent upload to MongoDB was authorized.

Vercel rejected commit 755348e before installation because the project default was Node 18.x. The repository now selects Node 26.x via package.json and its lockfile. Use Node 26 for release checks.

The Node 26 release d8b5c87 deployed but the hosted catalog returned HTTP 503 even on retry. Added a production read-only fallback generated from the three research datasets. The isolated Node 26 build without MongoDB served the map, DMRC, UPEIDA, DME, station search, geometry and statistics. Verify the production database separately via /api/atlas?live=1 after deployment. The subsequent Atlas upload reported 1 category, 15 projects, 100 components and 150 layers inserted into the default test database.

Delhi Metro now has a Contracts tab and global search backed by data/dmrc-contracts.json. The 54 selected records cover all 12 line paths. The 52 register citations were checked against DMRC PDF pages for code, award date and value. Two Afcons scope records lack dates and values. The line references describe contract limits in text. Package geometry and a complete historical inventory remain open. Extend coverage using the metro skill. Published and verified 54 records for all 12 lines in dmrcContracts in both atlas_demo and Atlas test. The viewer and search now use these records with a bundled fallback. Removed URI logging locally.

Local checks passed npm test, lint and an isolated production build on Node 22. Chromium checked the snapshot network list, DC-05 filtering and CC-87 global search with a mobile line view. Production deployment of this change remains pending.

Local MongoDB and the development server started on ports 27018 and 3000. Chromium confirmed 54 contracts, DC-05 filtering and CC-87 search against the local app. Lint, tests and TypeScript passed. Recheck services before resuming.

The hosted Metro page lacked the contractor viewer despite the Atlas records. Added the Contractors tab label, an Explore preview of firms on network and line pages, and a link from selected metro routes. Check /metros/delhi?contract=all after deploying.

Local Metro navigation now attaches contractors to individual lines using the existing MongoDB line keys. The network directory lists lines only. A single selected line shows firms and package IDs, while mixed selections require choosing a route. Search results identify the line. Lint and tests passed. Chromium at 1250 and 375 pixels verified no network Contractors tab, eight Magenta firms via title and map clicks, and three Magenta Afcons awards. These latest viewer changes are local only.

Local UI overhaul implemented from docs/atlas-redesign.md. The map opens full width with category menus, mobile Browse, search, filters, sharing, compare and contextual detail cards. Verified local desktop and mobile interactions, station and package search, filter sharing, comparison, selection history, production build, type checks, lint and tests. The new viewer remains local. Improvements still open include retaining exact camera across full route navigations, verifying order across disconnected station sections and a large synthetic catalog review.

## Delhi Metro contracts by work type and route

The current local viewer replaces the earlier contractor previews and tab. It groups awards into eight disciplines on each line and orders them by their first mapped location in data/dmrc-contract-order.json. Shared packages appear on every confirmed line. Unlocated work comes last within each discipline. Original values cover the whole award. The metro skill now covers this workflow.

The research file contains 366 line-linked records, including the original 54, and 46 additional unassigned awards. The local publisher inserted 312 new records and verified 366 in atlas_demo. The CSV at /api/dmrc-contracts exports the bundled 412 records once each, including unassigned work. No remote database publication or deployment for this change.

Chromium compared awardee names and counts across all 12 local lines, checked mobile filtering at 375 pixels, the DC-06 deep link, shared TRAIN-OPS-03/2023 search and CSV totals. Tests cover duplicate positions, deterministic ordering, categories and source links. npm test, skill discovery, lint, TypeScript and git diff --check passed.

Coverage is partial. Reviewed selected entries from registers covering 2011–19, 2021–25 and February and March 2026, plus the major contractors list, the DC-06 certificate and the Afcons report. Next reconcile original Phase I and II packages, the 2020 annual register, other 2026 periods and remaining rows including property lots, amendments and specialist departments. Check dated route changes, particularly the Inderlok extension attributed to Line 5 in the D2C-06 award, against the current map. Review the 46 unassigned awards for line-specific evidence. Do not infer completeness from the browser tests.

## Mumbai–Ahmedabad high-speed rail

Added /high-speed-rail/mahsr and /mahsr.kmz. Use the new atlas-high-speed-rail skill for sources, extraction and checks. The official 2021 NHSRCL drawing replaces the exploratory OSM trace. It supplies 12 station references and eight continuous civil sections, with only partial C-1 and C-8 coverage. Geometry measures 509.54 km using the atlas distance routine. Published corridor length is 508.17 km. Ten additional contract records are grouped by work type and displayed without duplicating geometry. Sources include the JTTRI contract summary and NHSRCL records. Old authority permalinks route to current archives in the viewer and generated KMZ.

The additive local import inserted 18 records including the category and repeated with zero inserts. MongoDB restarted on port 27018 and the dev app responded on port 3000. Verified desktop Surat marker selection, station and contractor search, mobile menu, downloadable KMZ, Delhi Metro and DME cards. Full tests, skill discovery, snapshot check, lint, TypeScript, isolated production build and git diff --check passed. The working tree includes the previous local redesign and DMRC work. No remote publish or deployment.

Next obtain a revised mainline drawing for the terminal limits and reconcile specialist awards against the complete procurement register. Check exact commencement dates separately from signing months. The earlier local publication script for remote Atlas still covers the original datasets only.

## Release checkpoint

The main branch release includes the local viewer redesign, Delhi contract expansion, MAHSR and its archive, and the refreshed 16-project fallback. GitHub main matched the local base before staging. Verify the deployment for the pushed revision and compare the live and fallback catalog before treating the release as a database update.

## Route hierarchy checkpoint

The local change groups expressways by authority, metros by network and high-speed rail by direct corridor. The 27 routes include 14 expressways, 12 Delhi Metro lines and MAHSR. See the atlas-map skill for the hierarchy checks. New records and the refreshed fallback snapshot store roles. Catalog reads infer missing roles and known authorities for legacy records and derive routeId on layers. Existing paths remain valid. The directory and search now use route metadata. The admin form supports an optional authority and a structure choice on creation.

Verified desktop hover, UPEIDA and line filtering, mobile MAHSR to C-8, NHAI navigation and authority and corridor search on localhost. Tests, skill discovery, lint, TypeScript, isolated production build, snapshot verification and diff checks passed. No database writes, push or deployment for this change. Before release, exercise admin creation on disposable data. The earlier release was pushed at 422c3d2 and served the fallback. Recheck live database availability separately.

## Single map viewer

Removed Compare, paired map controls and synchronized zoom. Updated the map skill and documentation. Verified on desktop and mobile widths that an old comparison URL opens the standard map, filters open and close, and fresh links retain status and theme while omitting comparison fields. Search, full tests, skill tests, lint, TypeScript and diff checks passed. Changes remain local alongside the hierarchy work. Admin creation verification remains pending for that earlier change.

## Directory cleanup

Removed unused panel styles and an unused icon. The directory now caches route and status groupings and trims search text. Local HTML contained 27 route cards with status labels. Tests, skill checks, lint, TypeScript and diff checks passed. No deployment or data changes. The prior admin verification remains open.

## State filters removed

Removed state selection from menus, map controls, sharing and the stats endpoint. Retained boundaries and regional measurements for future use. Old state parameters are ignored. Verified desktop and mobile controls, shared URL, search, expressway menu and stats on localhost. Tests, skill discovery, lint, TypeScript and diff checks passed. Local only. Earlier admin verification remains open.

## UPEIDA proposed corridors

Rechecked the authority inventory and mapped all eight proposals as indicative connections in the viewer, KMZ archives and public snapshot. Published lengths appear separately in the collection. The proposal-sketch role excludes illustrative lines from measured mileage. Public reads recognize legacy town markers. Existing route lines take precedence. No database mutation or deployment. Delhi Metro contractor details remain line-specific with 366 linked and 46 unassigned records in the bundled inventory.

The offline generator, snapshot check, npm test, skill tests, lint, TypeScript and diff checks passed. A snapshot comparison found only the eight proposal projects and layers changed. Browser and live database verification remain open. Check /upeida?status=proposed and individual routes on desktop and mobile before release. Survey traces and reviewed live revisions remain outstanding. Retain the earlier admin verification task.

## MSRDC and Delhi–Mumbai planning history

Added /msrdc with 15 routes including the Missing Link and related freight corridor, 68 package or grouped section records, 73 layers and 16 archives. Of the 68 records, 38 identify builders. Other rows distinguish bids from unverified awards. The three operating entries use generalized OSM traces. Twelve routes use indicative geometry excluded from mileage. Public reads supplement a catalog lacking MSRDC with bundled metadata and geometry. No database writes, deployment or push. The snapshot now contains 31 projects, 176 components and 231 layers.

Delhi–Mumbai now shows the 1993 Gujarat land reservation in context, 2008 Vadodara–Mumbai proposal, 2010 approval report, 2013 environmental scoping, January 2015 Panvel concept and April 2018 full alignment announcement. Current package lines approximate historical coverage. The 2026 notice remains specific to the revised extension.

Verified generator output, snapshot consistency, npm test, skill discovery, diff checks and isolated production build including lint and types. Chromium checked the MSRDC collection, all 73 geometries, mobile Pune and Shaktipeeth details, search and the 2018 Delhi–Mumbai early sources panel. The 2013 stats query returned only proposed southern mileage. Check mixed live and bundled batches against a running database before release. Follow the corridor skill to replace sketches with verified alignments and reconcile outstanding awards, particularly the October eastern tenders and Virar–Alibaug. Earlier admin verification remains open.

## Production release and local run

Prepared main from 422c3d2 with the authority navigation, directory and filter updates, UPEIDA sketches, MSRDC collection and DME chronology. Started the local demo MongoDB and Next development server on loopback. Verified 16 projects and 158 layers live, 31 and 231 public, a mixed geometry batch and all 73 MSRDC layers, updated UPEIDA geometry, Delhi–Mumbai announcement, search, admin response, four archives and contractor export. Tests, skills and lint passed. No seed or database publication. Verify the pushed commit’s deployment and production catalog separately.
