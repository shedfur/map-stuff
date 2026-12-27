# Atlas checkpoint · 26 December 2026

The current development dataset combines Delhi–Mumbai, UPEIDA and Delhi Metro. Open /upeida for the collection and /expressway/ganga for an example package view. The researched database must stay separate from sample seeds and destructive DME replacement. The Atlas implementation was pushed to main. Inspect Git before editing.

Five UPEIDA alignments have 33 approximate package splits. Eight proposals have location references only. For future work prioritize verified DPR or survey alignments for these links, then replace their references through reviewed revisions. Confirm official opening or construction dates independently of tender awards.

Use the corridor skill and the UPEIDA section in README.md for sources, checks and local import. Recheck local ports 27018 and 3000 on resume.

Verification on 26 December passed npm test, npm run lint, TypeScript, an isolated production build, the offline generator and all six skill metadata checks. The local browser test opened the collection on desktop and mobile, filtered to Ganga package 12, checked the Delhi–Mumbai package list, fetched the 95 expressway layer geometries and downloaded all 14 UPEIDA archives. The repeated local import inserted zero records. No deployment was performed.

Expressway marker preference updated on 26 December. Omit junction markers. The eight UPEIDA proposals use 13 town references, including Lucknow for the Lucknow Link. The live API matched the regenerated archives. Existing route geometry and rail station behavior are unchanged.

The map now has a responsive India zoom-out limit. Verified desktop and mobile zoom controls, resize and a shared URL below the limit. Tests and lint passed.

Delhi Metro is available at /metros/delhi. The local demo has 15 projects and 150 layers including 55 DMRC layers. See the metro skill for sources, generation and checks. The line directory includes 10 active lines and two Golden lines. The full archive includes 271 operating station entries plus 80 non-operating markers. Use the Stations tab or search for an interchange. Repeat import inserted no duplicates. The sample Delhi project conflicts with this dataset.

Watch for passenger opening notices for Soorghat and Krishna Park Extension to Deepali Chowk. The expansion geometry is indicative. Replace estimates with verified track data when available. The local application was tested on desktop and mobile. No deployment was performed.

The production alias is https://map-stuff.vercel.app/. Check GitHub deployments against the current commit and inspect /api/atlas before assuming local project data is hosted. The release request covers code and committed assets. A subsequent upload to MongoDB was authorized.

Vercel rejected commit 755348e before installation because the project default was Node 18.x. The repository now selects Node 26.x via package.json and its lockfile. Use Node 26 for release checks.

The Node 26 release d8b5c87 deployed but the hosted catalog returned HTTP 503 even on retry. Added a production read-only fallback generated from the three research datasets. The isolated Node 26 build without MongoDB served the map, DMRC, UPEIDA, DME, station search, geometry and statistics. Verify the production database separately via /api/atlas?live=1 after deployment. The subsequent Atlas upload reported 1 category, 15 projects, 100 components and 150 layers inserted into the default test database.

Delhi Metro now has a Contracts tab and global search backed by data/dmrc-contracts.json. The 54 selected records cover all 12 line paths. The 52 register citations were checked against DMRC PDF pages for code, award date and value. Two Afcons scope records lack dates and values. The line references describe contract limits in text. Package geometry and a complete historical inventory remain open. Extend coverage using the metro skill. Published and verified 54 records for all 12 lines in dmrcContracts in both atlas_demo and Atlas test. The viewer and search now use these records with a bundled fallback. Removed URI logging locally.

Local checks passed npm test, lint and an isolated production build on Node 22. Chromium checked the snapshot network list, DC-05 filtering and CC-87 global search with a mobile line view. Production deployment of this change remains pending.

Local MongoDB and the development server started on ports 27018 and 3000. Chromium confirmed 54 contracts, DC-05 filtering and CC-87 search against the local app. Lint, tests and TypeScript passed. Recheck services before resuming.

The hosted Metro page lacked the contractor viewer despite the Atlas records. Added the Contractors tab label, an Explore preview of firms on network and line pages, and a link from selected metro routes. Check /metros/delhi?contract=all after deploying.
