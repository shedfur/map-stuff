# National Infra Atlas redesign proposal

Planning draft. The examples use the current catalog. Counts and labels should come from the catalog at runtime.

## 1. Start on the map

```text
[Atlas]   Expressways ▾   Metros ▾      [⌕ Search roads, stations, builders…]  Share
─────────────────────────────────────────────────────────────────────────────────
 [Filters] [Map style]                                                    [ + ]
                                                                          [ − ]
                                                                          [ ⌂ ]
                          Full-width map

 [━━ Open   ┄┄ Under construction   ··· Proposed]                 [Compare] [⋯]
```

Use the logo and home control to restore the national view. Omit the country breadcrumb, Overview, Projects, permanent drawer, raw layer count and empty categories. Preserve the existing India zoom limit. Keep the catalog at /projects for bookmarks and make it reachable through search. Keep map attribution visible. Show a short notice when the catalog is a snapshot, with technical diagnostics in the admin view.

At national scale, draw major road alignments and one labeled metro symbol per network. Zooming into Delhi reveals individual lines, then station dots and names. Show proposal locations as points when the alignment is unknown. No expressway junction markers. Use the current geography and source accuracy. Avoid inventing endpoints for incomplete traces.

Use a quiet light basemap, dark navy text, white surfaces, thin borders and one teal interaction color. Reserve route colors for the actual lines. Pair colors with names, line numbers and stroke patterns. A compact legend follows the visible features. Use “Open” only where passenger or traffic access has been verified. Otherwise use the recorded construction stage, including “Completed” where applicable.

## 2. Browse from the header

**Expressways** opens a single wide panel over the map. The first action is **Show all expressways on map**. Follow with all 14 current roads, using a clear proposed label where applicable. Include **UPEIDA** as a collection shortcut. Keep all roads discoverable even when they belong to a collection. Show a short state or endpoint subtitle when it disambiguates similar names. As the catalog grows, use a bounded, scrollable list, a local search field and a state filter. Keep one result per road, even when it crosses multiple states.

**Metros** opens a two-column panel. With one network its lines are immediately visible. With many, use the selected network or the most recently viewed network and make its name explicit. Selecting the network heading fits all its lines.

```text
Metros ▾
┌────────────────────────┬───────────────────────────────────────────────┐
│ Find a city or network │ Delhi Metro               Show network →      │
│ Delhi Metro          › │  1  Red Line             7  Pink Line          │
│                        │  2  Yellow Line          8  Magenta Line       │
│                        │  3  Blue Line            9  Grey Line          │
│                        │  4  Blue · Vaishali     10  Golden Line        │
│                        │  5  Green Line          11  Golden · Saket      │
│                        │  6  Violet Line             Airport Express    │
└────────────────────────┴───────────────────────────────────────────────┘
```

Use a colored swatch next to each line. On a precise pointer start with a 350 ms hover delay. Clicking opens immediately. A hover can highlight a route, but the camera stays still until selection. Keep the panel open while the pointer travels between columns. Support keyboard activation, Tab, Escape, outside click and return focus. No nested flyouts. Never fetch all route geometry on hover.

On phones put search and a Browse button above the map. Browse opens a sheet with Expressways and Metros. Selecting a network shows its lines with a visible Back control. Preserve scroll position on return. Give each row a generous touch target. Let the user collapse, expand or close the sheet with buttons as well as dragging.

## 3. Select once, get the right details

Every path to a feature should resolve to one selected object. Map strokes, search results, dropdowns and shared URLs should show the same facts. Keep the map mounted. Fit a newly selected route inside the unobscured map area. A direct map click should preserve zoom when the selected feature is already visible. Back restores the previous selection and camera. Close removes the card and keeps the current map extent.

On desktop open one floating detail card, about 360 px wide, only when a feature is selected. On mobile use a bottom sheet with a compact summary and expandable detail. Replace the card content when the selection changes. Never stack the general catalog below a selected feature.

### Metro line

```text
‹ Delhi Metro                                      ×
8   Magenta Line
49.195 km in service · 33 operating stops

Contractors                          8 firms · 10 contracts
Afcons Infrastructure                CC-15 · CC-29 · DC-05  ›
S. P. Singla Construction             CC-08                  ›
… remaining firms in the same list …

Stations in order                                          ›
Construction and extensions                                ›
Opening history                                            ›
Sources and downloads                                      ›
```

Show firms inline with package IDs. Click a firm to expand its awards, scope, dates, original values and sources in place. Label revisions and overlaps. Do not sum overlapping awards. Only highlight a package segment when its precise limits are supported by evidence. Keep contractors tied to the selected line. The network view has no contractor rollup. At overlapping routes, show a short route chooser before showing firms. A station opens its name, operating status and connecting lines. Selecting a connecting line opens that line's card.

### Expressway

Start with endpoints, official length, traffic access if known and an as-of date. Show a route strip with sections ordered by chainage, with branches listed separately. Pair it with a searchable list headed **Who built each section?** Each row starts with towns or chainage, then the builder and the package code. Selecting a row highlights the corresponding map section. Clicking a mapped section opens the same row directly.

Example from the catalog — DND Maharani Bagh to Jaitpur Pushta Road, 0–9 km, DND-01. Show builder, stage, reported progress, dated milestones and evidence. For proposals that only have town references, explicitly say “Alignment unavailable” and omit unsupported progress or distance.

## 4. Replace the generic tabs

| Current control | Proposed home |
| --- | --- |
| Explore | The selected route's summary, visible immediately |
| Packages | Road sections by place and builder. Keep official package codes searchable |
| Layers | Filters for category, state and status. Map style for basemap and station visibility |
| Updates | Dated construction history or opening history within the selected feature |
| Year slider | “View map by year” under Filters with a persistent year chip and “Today” reset |
| Compare | Map tool that starts with the selected route, where applicable |
| KMZ and sources | Sources and downloads at the bottom of the card |
| Visible layer count | Omit it. Show a useful error or an actionable empty state when needed |

Search should recognize aliases such as DMRC, DME and UPEIDA, route names, contract IDs, firms, stations and places. Group hits by type and show parent context. For example, “Afcons Infrastructure · Magenta Line · DC-05”. A firm working on multiple lines gets separate line-specific results. A shared station can have a single result with multiple line choices. Show active filter chips and a Clear action. If filters hide a search result, offer to reveal it without silently changing filters.

## 5. Delivery and review

1. Build the header and responsive map shell behind a local preview. Use the full catalog as the navigation source, independent of the current route. Reuse the existing search endpoint. Keep existing public paths and query parameters.
2. Connect map clicks, search, navigation and browser history to shared selection behavior. Move filters and style controls out of the detail panel.
3. Build the metro, station, expressway and section cards. Preserve current geometry loading, historical filters, share links, comparisons, downloads and admin previews.
4. Review the preview at 360, 768 and 1440 px with a mouse, touch and keyboard. Check long names, an empty category, slow geometry, missing evidence, overlapping routes and hundreds of synthetic catalog entries. Keep synthetic records out of production.

**Acceptance tasks** — From home, open Magenta Line with one committed desktop selection after hovering Metros. Find DC-05 and its source. Switch lines at Kashmere Gate. Find the builder for DND-01 by clicking the map and by search. Filter proposed roads in Uttar Pradesh, share the result, then clear the filters. Confirm that Back restores the prior map view and that no interaction depends on hover. These are proposed checks, not observed user testing results.

## Research behind the proposal

- [Google Maps search](https://support.google.com/maps/answer/3092445?hl=en) supports finding a place and selecting it for details. Apply the same selection model to infrastructure.
- [Transport for London’s Victoria line](https://tfl.gov.uk/tube/route/victoria/) provides a route-specific destination with station context. Use line identity throughout the atlas.
- [Baymard’s hover research](https://baymard.com/research-articles/dropdown-menu-flickering-issue) supports a short delay for broad menus. Its studies concern commerce sites. Validate timing with map users.
- [W3C disclosure navigation](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation/) and [hover and focus guidance](https://www.w3.org/WAI/WCAG21/Understanding/content-on-hover-or-focus) inform keyboard behavior and persistent menus.
- [Android bottom sheets](https://developer.android.com/reference/kotlin/androidx/compose/material/BottomSheetScaffold) describe a sheet that coexists with interactive content. Apply this to the mobile map.
