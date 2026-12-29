# National Infra Atlas

[Open the hosted atlas](https://map-stuff.vercel.app/)

For agents and contributors, start with [AGENTS.md](AGENTS.md) for reusable workflows and the latest handoff.

A Next.js and MapLibre GL JS map for browsing infrastructure by category, project and optional component. A category supplies its own terminology. For example, Metros uses Network and Line, while High-Speed Rail uses Corridor and Section.

## Local setup

Use Node 26 and run `npm ci`. Set these server variables in an ignored `.env.local` or through the hosting environment.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string including the database name |
| `ADMIN_PASSWORD` | Required for admin sign-in. Set a strong, unique value per environment. |
| `ADMIN_SESSION_TOKEN` | Optional additional secret for signing admin sessions |

Run `npm run dev` and open [the atlas](http://localhost:3000) or [the admin panel](http://localhost:3000/admin). Restart after changing environment variables. Use HTTPS for production sign-in. Rotating the password invalidates existing sessions.

## Publishing a layer

1. Choose a category or create one. Enter the project label and optionally a component label. A blank component label disables that level.
2. Create or select a project. Use short names, descriptions, a source URL and label/value facts for public information. Paths remain stable when names change.
3. Select a component if applicable. Otherwise leave the selection on the whole project.
4. Choose one or more KML or KMZ files. Review each preview, name and construction status before saving a draft. Each file becomes one layer. Use separate files for different stages.
5. Review the draft below the form. Inspect the changed fields, geometry, measurements and any duplicate warnings. Publish each draft explicitly. New parents must be published before child records can reference them.
6. Edit a layer to replace its geometry or add dated milestones. Use Draft removal and publish to hide it. Version history can restore an earlier revision as a new draft. If the published revision has changed, reload and review before resubmitting.

The public directory at `/projects` supports search and category and stage filters. The map accepts shareable combinations such as `/metros?status=uc,proposed`. Existing cumulative category links such as `/metros/uc` redirect to their equivalent selection.

## Geometry and performance

A browser worker reads the KML documents in each archive, extracts route lines and station points, removes adjacent duplicate coordinates, and rounds longitude and latitude to six decimals. It retains station properties. Unsupported geometries are counted in the preview. The database stores the filename and optimized 2D GeoJSON. Keep source files separately for altitude, styling, route attributes and future reprocessing. For very large files, split layers if the host rejects the converted JSON.

The catalog excludes geometry. The viewer requests visible layers in batches of up to 12 via `/api/geometry`, cancels superseded requests and caches up to 80 layer revisions in memory. The national overview starts with all layers visible. Existing geometry keeps its original precision until replaced.

## Existing databases

The original `projects` collection remains the layer store. The catalog reads legacy project groups as projects within each category and exposes ungrouped layers as individual projects. A group spanning categories appears in each applicable category. Old group links open the first matching category. Empty legacy groups lack a category and need to be recreated in their intended category. A layer referenced by multiple legacy groups is read-only until its memberships are separated. Back up existing data before reorganizing it.

The admin panel uses authenticated requests to `/api/admin/drafts`, `/api/admin/publish` and `/api/admin/history` in place of the previous upload, status and group mutation routes. The legacy `/api/getallmapdata` read endpoint remains available.

## Verification

Run `npm test`, `npm run lint` and `npm run build`. The tests use local fixtures and require no database. To test publishing, use a dedicated test database and open the public project URL after saving a layer.

## Local MongoDB demo

Use Node 26. Development and production both use Mongoose. For local development, put the following in the ignored file `.env.development.local` and keep `ADMIN_PASSWORD` in `.env.local`.

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27018/atlas_demo?directConnection=true
```

1. Place the MongoDB server executable at `.atlas-local/bin/mongod` and run `npm run mongo:local`. The server listens on loopback only and saves its data under `.atlas-local/db`. Keep it running in a separate terminal. This unauthenticated demo instance is for sample data only.
2. Run `npm run seed:local` in another terminal. The script always targets the local demo database and skips records with existing IDs. It regenerates 16 illustrative KMZ files in `.atlas-local/kmz/` and processes them through the admin parser.
3. Run `npm run dev` and open `/high-speed-rail/mahsr` or `/metros/delhi/blue-line`. The local demo label identifies the demo connection. Admin changes persist in MongoDB.

Production builds use the deployment's `MONGODB_URI`. Next.js only loads `.env.development.local` in development. Keep the demo folder and local environment files out of Git.

## India basemap

The public map and KMZ preview use the same MapLibre GL JS vector style. WebGL 2 is required. All national, state and union territory outlines come from the [Survey of India](https://onlinemaps.surveyofindia.gov.in/) state polygons distributed in [Indian Open Maps' states release](https://github.com/ramSeraph/indian_admin_boundaries/releases/tag/states). The mirrored archive is dated December 2023. This is an atlas rendering of that snapshot, not a live government service. [OpenFreeMap](https://openfreemap.org/) provides physical features, transport, settlement labels and glyphs using OpenMapTiles and OpenStreetMap data. The style never requests their political boundary layer.

Serve `public/india.pmtiles` with HTTP byte ranges enabled. The archive contains state polygons and their shared exterior outline. Tile generation uses zoom-dependent generalization and quantization, with no hand-drawn boundary edits. The PMTiles archive is already built. To reproduce it with 7-Zip, Node and Python in a virtual environment, run these commands from the repository root.

```sh
mkdir -p .atlas-local
curl -fL https://github.com/ramSeraph/indian_admin_boundaries/releases/download/states/SOI_States.geojsonl.7z -o .atlas-local/soi.7z
7z e -so .atlas-local/soi.7z > .atlas-local/SOI_States.geojsonl
python3 -m pip install pmtiles==3.8.2
node scripts/india-tiles.mjs .atlas-local/SOI_States.geojsonl | python3 scripts/pack-india.py public/india.pmtiles
```

The generator checks the source digest. Review any replacement dataset, its source terms, the generated outlines and tile tests before updating the digest.

## Exploring the atlas

Choose a route or search for projects, lines, contractors, stations and cities. The year control uses the last recorded stage at year end and excludes layers without a matching stage. Present uses the published status. A planned stage is a forecast. Geometry is the current alignment throughout the timeline.

Share creates a link to the current camera, layers, status, year and theme. Light, dark and minimal themes use the vector basemap. To enable satellite, set `NEXT_PUBLIC_SATELLITE_URL` to an authorized XYZ raster template containing `{z}/{x}/{y}` and `NEXT_PUBLIC_SATELLITE_ATTRIBUTION` to the provider credit before building. Browser variables are public.

The public API includes `/api/search?q=Mumbai`, `/api/stats?year=2025` and `/api/updates?project=expressway/delhi-mumbai`. Geometry requests accept repeated `revision=id:revision` values to detect stale catalog entries.

## Existing data and indexing

Back up the database and explicitly export the intended MONGODB_URI. Run `node --experimental-strip-types scripts/migrate.mjs` for a dry run. Append `--apply` to store initial revisions, route lengths, state intersections, fingerprints and station search data. Rerunning skips migrated records. Unmeasured layers are excluded from regional views. Calculated lengths sum individual route traces and deduplicate shared layer IDs. They can differ from contract distances and physical completion percentages.

Regenerate the geographic indexes with `node scripts/geography.mjs .atlas-local/SOI_States.geojsonl /path/to/cities1000.zip`. The local city index filters [GeoNames cities1000](https://download.geonames.org/export/dump/) to Indian entries and retains names, aliases and coordinates. © GeoNames, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Keep data/edges.gz available to the server.

## Delhi–Mumbai Expressway

Open [the corridor](http://127.0.0.1:3000/expressway/delhi-mumbai) and choose Packages. The [KMZ](public/delhi-mumbai.kmz) is a static research snapshot. Regenerate it from data/dme-*.json with `node --experimental-strip-types scripts/dme.mjs`. The optional `--replace-local` flag **deletes all records in the local atlas_demo database** and imports this snapshot. It ignores deployment credentials. Run the local migration after a replacement to initialize history. Do not run the sample seeder alongside a researched import.

The [March 2026 parliamentary reply](https://sansad.in/getFile/annex/270/AU3756_OAh9Wz.pdf?source=pqars) identifies 54 packages covering 1,445 km. The archive groups 31 Delhi–Vadodara packages, 18 southern packages and five connecting packages. It also marks the known start of the proposed XVIII/XVIII A extension separately. The extension contributes no mapped kilometres. Dates, award values, physical progress and commissioning evidence vary by package. Consult each record's linked sources. A traffic opening, a completion certificate and a construction percentage describe different milestones.

Generalized alignments derive from the [NHAI Data Lake tracker via Kaam Chalu Hai](https://kaamchaluhai.in/c/delhi-mumbai-expressway/). DV-11 and VM-13 use approximate traces © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL via OpenFreeMap. Jewar uses the proposed [technical schedule](https://www.scribd.com/document/794659722/Final-Technical-Schedule-a-to-D-27-09-2022-1) with an approximate initial interchange and 25 m missing at the end. Routes are for exploration only. The map cannot establish lane availability or surveyed boundaries.

The [Delhi–Mumbai announcement](https://www.pib.gov.in/PressReleasePage.aspx?PRID=1529279) dates to 16 April 2018. [Parliamentary records](https://sansad.in/getFile/annex/221/As307.pdf?source=pqars#page=2) document a 1993 land reservation in Gujarat for the earlier southern proposal. The timeline shows Vadodara–Mumbai from [its 2008 NHDP listing](https://eparlib.sansad.in/bitstream/123456789/2964330/1/lsd_14_13_23-04-2008.pdf#page=141). Current geometry represents the broad corridor at historical dates. The January 2015 Panvel concept had different limits from the subsequent Morbe–Adai proposal.

## MSRDC expressways

Open [MSRDC](http://127.0.0.1:3000/msrdc) or download [the KMZ](public/msrdc.kmz). The [inventory](data/msrdc.json) links to evidence per route. The research cutoff is 28 December 2026. Scope follows [Maharashtra’s economic survey, table 9.22](https://data.opencity.in/dataset/e7bbb682-6685-4176-b440-d4bf04dab380/resource/18ee2b9b-826b-492b-9b0a-f0ae9376751d/download/maha-economic-survey-2025-26.pdf#page=216), [MSRDC’s eastern tender](https://msrdc.in/Site/Upload/NITEasternExpressway.pdf) and additional project reports. The 15 entries include the separate Missing Link, Pune Ring Road, Virar–Alibaug multimodal corridor and the related Konsari–Surjagad mining corridor. Sea links, ordinary road upgrades, the coastal highway and projects solely under other authorities are outside this inventory.

[Operating traces](data/msrdc-lines.json) are derived from © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) via OpenFreeMap, snapshot 20261227_080001_pt. The derived lines are available under ODbL. Zoom 10 motorway segments were joined across tile overlaps, selecting one path through the original ghat and a separate path through the Missing Link. Splits use proportional lengths. Grouped contracts and phase openings have approximate boundaries.

Other routes use indicative sketches with illustrative bends and package splits, excluded from measured totals. Some contracts include connectors outside the sketch. Project status may apply to several sections. Check individual package evidence before relying on a start date. Lowest bids do not establish awards. The Pune Ring Road and Jalna–Nanded records use [PNC’s negotiated contract amounts](https://www.pncinfratech.com/pdfs/receipt-of-letters-of-acceptance-from-maharashtra-state-road-development-corporation-15-10-2024.pdf) for E2 and JNE-04.

Run `node --experimental-strip-types scripts/msrdc.mjs` to write archives and `node --experimental-strip-types scripts/snapshot.mjs` to rebuild the catalog. Append `--check` to each for validation only. Public reads include the bundled MSRDC collection if the live database lacks it. The live-only API and admin retain database contents.

## UPEIDA expressways

Open [the collection](http://localhost:3000/upeida) or download [all KMZ folders](public/upeida.kmz). Each project has its own archive under public/upeida/. The 26 December 2026 snapshot follows [UPEIDA’s operational list](https://upeida.up.gov.in/) and [eight proposed plans](https://upeida.up.gov.in/en/page/proposed-plans). The [December update](https://invest.up.gov.in/wp-content/uploads/2026/12/UP_141226.pdf) describes agency selection and planning. A tender or selection alone does not establish that civil work has started.

| Operational corridor | Civil packages | UPEIDA km |
| --- | ---: | ---: |
| [Agra–Lucknow](https://upeida.up.gov.in/en/page/agra-lucknow-expressway) | 5 | 302.222 |
| [Purvanchal](https://upeida.up.gov.in/en/page/the-purvanchal-expressway) | 8 | 340.824 |
| [Bundelkhand](https://upeida.up.gov.in/en/page/bundelkhand-expressway) | 6 | 296.070 |
| [Gorakhpur Link](https://upeida.up.gov.in/en/page/gorakhpur-link-expressway) | 2 | 91.352 |
| [Ganga](https://upeida.up.gov.in/en/page/ganga-expressway) | 12 | 593.947 |

[Project records](data/upeida.json) link to package reports and tenders. Ganga has four concession groups. The package history repeats corridor milestones for filtering. Dates labeled as snapshots represent reporting periods. The collection uses current geometry at every year.

[Generalized route traces](data/upeida-lines.json) derive from © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) via [OpenFreeMap](https://openfreemap.org/), planet snapshot 20261220_080001_pt. The derived route database is available under ODbL. The traces follow a single path through motorway segments at zoom 10. Tile overlaps were joined, endpoints checked and the lines divided in proportion to reported package lengths. Mapped distance can differ from official length. Use only for exploration.

All eight proposals have indicative corridor sketches in [the inventory](data/upeida.json). Each record links to planning evidence and additional geographic context. The dashed map lines illustrate connections between reported areas. Intermediate bends are illustrative and unsuitable for navigation, land acquisition or package boundaries. Lucknow and Jhansi use approximate tie-ins interpolated on the operational traces from published chainages. Vindhya and its spur meet near Atrauli Kalan. The KMZ uses blue lines tagged proposal-sketch. The atlas excludes these from mileage and station counts. Public reads substitute the sketches for older proposal-reference markers without writing to MongoDB.

Run from the repository root with the dependencies installed.

```sh
node --experimental-strip-types scripts/upeida.mjs --check
node --experimental-strip-types scripts/upeida.mjs
node --test tests/upeida.test.mjs
```

The first command validates in memory. The second rebuilds the archives. To add missing records to the local atlas_demo with an existing expressway category, run `node --experimental-strip-types scripts/upeida.mjs --insert-local`. The importer uses loopback port 27018, initializes history and skips existing records. It stops on conflicting identities or geometry. Review revisions through admin for updates. Running the destructive DME replacement later would erase these additions.

## Delhi Metro

Open [Delhi Metro](http://localhost:3000/metros/delhi) or download the [network KMZ](public/dmrc.kmz). Each line has a download under public/dmrc/. The snapshot covers DMRC's own network, including Airport Express. Noida Aqua and Gurugram Rapid Metro are separately owned networks.

The [August 2026 network map](https://delhimetroroute.in/wp-content/uploads/2026/12/delhi-metro-network-map-dmrc-nmrc-ncrtc.pdf) reports 374.466 operating km and 271 line station entries. Interchanges count on each line. Mapped operating distance is approximately 364.4 km, measured between station stops on a single running track. Official lengths can include additional infrastructure beyond the last platform. Use the published value for network size. The station directory filters by visible layers, so it also includes construction and proposed stops by default.

- [DMRC's network chronology](https://delhimetrorail.com/pages/en/present-network) provides opening dates. The Green Line halt at Punjabi Bagh West has its own [2022 opening](https://backend.delhimetrorail.com/documents/3502/DMRC_Annaul_Report_2021-22_Lowres.pdf#page=10). Historical views use current names and alignments. They do not recreate historical service patterns or temporary closures.
- [DMRC’s September progress report](https://backend.delhimetrorail.com/documents/12024/Project-Status-September-2026.pdf) and [approved station list](https://backend.delhimetrorail.com/documents/6248/Delhi-Metro-Phases-IV-Approved-Corridors.pdf) inform the expansion layers. September 30 represents month-end reporting. The Pink Line loop runs through Soorghat, which is marked separately pending passenger service. The [December 26 Magenta trial](https://www.psuconnect.in/psu-news/delhi-cm-flags-off-magenta-line-extension-trial-run/70032) is shown as construction.
- The [Magenta reassignment](https://delhimetrorail.com/pages/en/pressrelease_details/magenta-line-to-become-longest-delhi-metro-corrido?article_id=441252172.0) supersedes older Green Line plans for Indraprastha–Inderlok. Shared Magenta points at Nabi Karim and Indraprastha are shown once. The official [Central Vista release](https://delhimetrorail.com/pages/en/pressrelease_details/dmrc-commences-work-at-central-secretariat-station) includes Yuge Yugeen Bharat.
- The [DMRC study, figures 1.6–1.8](https://backend.delhimetrorail.com/documents/7524/SIA_Nov26_2024.pdf) and [Cabinet corridor maps](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/feb/doc2026225804901.pdf) inform approximate extensions. The Rithala–Nathupur trace was digitized using Rithala and the study map scale. Tughlakabad–Kalindi Kunj uses the Cabinet map anchored to the two existing stations. Some future station locations are estimated along projected tracks. No passenger service or surveyed precision is implied.
- The [normalized geometry](data/dmrc-sections.json) incorporates © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). December 2026 extracts came from [BBBike New Delhi](https://download.bbbike.org/osm/bbbike/NewDelhi/) and [OSM France](https://download.openstreetmap.fr/extracts/asia/india/). The derived route database is available under ODbL. Each operating section identifies its route relation. Follow the ordered rail ways from the first stop, reverse individual ways as needed and trim at station nodes. Split at opening boundaries. Retain shared line stops in the earliest section.

Run `node --experimental-strip-types scripts/dmrc.mjs --check` for in-memory validation, then omit --check to rebuild KMZs. Run `node --test tests/dmrc.test.mjs` against the generated archives. To add the data to the local demo use `node --experimental-strip-types scripts/dmrc.mjs --insert-local`. Existing records are retained. The sample seeder also uses metros/delhi and must stay separate. Back up research data before any destructive demo replacement.

### Public map availability

Production reads MongoDB first. If the catalog read fails, the public viewer shows a read-only snapshot of Delhi–Mumbai, UPEIDA, MSRDC, Delhi Metro and Mumbai–Ahmedabad high-speed rail. The snapshot excludes later admin edits. Admin access to data requires MongoDB. Check `/api/atlas?live=1` to test the database directly. Run `node scripts/snapshot.mjs` after updating research and commit the regenerated `data/public-atlas.json`.

## Mumbai–Ahmedabad High-Speed Rail

Open [MAHSR](http://localhost:3000/high-speed-rail/mahsr) or download the [map archive](public/mahsr.kmz). The [high-speed rail skill](skills/atlas-high-speed-rail/SKILL.md) documents extraction, regeneration and local import. The [NHSRCL overview](https://nhsrcl.in/project-overview.aspx) describes the 12 stations and three depots. The [2021 alignment drawing](https://nhsrcl.in/technical-details.aspx) supplies the design centreline and approximate station locations. The drawing covers chainage 0–508 km. The outer ends of C-1 and C-8 extend beyond it. The measured polyline length differs from the published 508.17 km because the atlas measures geographic coordinates independently of engineering chainage.

Civil packages follow the [JTTRI contract table](https://www.jttri.or.jp/dayori_16.pdf#page=62) and NHSRCL chainages. The package months and rounded contract values are historical estimates. The timeline uses award months as a proxy for entry into the construction stage. No commercial opening is inferred. Other recorded awards cover track, special bridges, rolling stock depots, electrification and systems consultancy. This is a selection from the [awarded tenders archive](https://nhsrcl.in/active-tender.aspx?tab=tab3). Shared work adds no extra map distance.
