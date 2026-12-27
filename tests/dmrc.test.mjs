import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseMap } from "../src/app/components/map/parse.mjs";
import { km, measure } from "../src/app/lib/spatial.mjs";
import { atYear } from "../src/app/lib/insights.mjs";

const read = (name) => JSON.parse(readFileSync("data/dmrc-" + name + ".json"));
const sections = read("sections"),
  lines = read("lines");
const open = sections.filter((s) => !s.status || s.status === "completed");
const stops = (list) => list.flatMap((s) => s.stations.map(([name]) => name));

test("DMRC operating sections reconcile with the agency's line counts", () => {
  assert.equal(lines.length, 12);
  assert.equal(lines.filter((l) => l[4]).length, 10);
  assert.equal(
    lines.reduce((n, l) => n + Math.round(l[4] * 1000), 0),
    374466,
  );
  assert.equal(stops(open).length, 271);
  for (const [id, , , color, length, expected] of lines) {
    const rows = open.filter((s) => s.line === id);
    assert.match(color, /^#[a-f0-9]{6}$/i);
    assert.equal(stops(rows).length, expected, id);
    assert.equal(new Set(stops(rows)).size, expected, id);
    const distance = rows.reduce(
      (sum, s) =>
        sum +
        s.coordinates
          .slice(1)
          .reduce((d, p, i) => d + km(s.coordinates[i], p), 0),
      0,
    );
    assert(Math.abs(distance - length) < Math.max(0.7, length * 0.05), id);
    for (const s of rows)
      for (const [, x, y] of s.stations) {
        assert(
          rows.some((r) => r.coordinates.some((p) => km(p, [x, y]) < 0.03)),
          s.title,
        );
      }
  }
  assert.equal(stops(open).filter((x) => x === "Kashmere Gate").length, 3);
  assert(!stops(open).includes("Soorghat"));
});
test("interchanges, the Pink ring, Magenta gap and first year of service", () => {
  const ring = open.filter((s) => s.line === "pink");
  const end = ring.at(-1).coordinates.at(-1);
  assert(ring[0].coordinates.some((p) => km(p, end) < 0.1));
  const magenta = open.filter((s) => s.line === "magenta");
  assert(
    km(magenta.at(-2).coordinates.at(-1), magenta.at(-1).coordinates[0]) > 5,
  );
  const first = atYear(
    open.map((row) => ({
      ...row,
      events: [{ status: "completed", date: row.date }],
    })),
    2002,
  );
  assert.equal(stops(first).length, 6);
  assert.equal(first[0].line, "red");
});
test("line archives combine to the full network without changing geometry or station data", async () => {
  const load = (file) => parseMap(file, readFileSync("public/" + file));
  const whole = await load("dmrc.kmz");
  const rows = await Promise.all(
    lines.map(([id]) => load("dmrc/" + id + "-line.kmz")),
  );
  for (const key of ["geojson", "stationsGeojson"])
    assert.deepEqual(
      whole[key].features,
      rows.flatMap((row) => row[key].features),
    );
  assert.equal(
    whole.geojson.features.length,
    sections.filter((s) => s.coordinates.length).length,
  );
  assert.equal(whole.stationsGeojson.features.length, 351);
  assert.equal(
    whole.stationsGeojson.features.filter(
      (f) => f.properties.Status === "Operational",
    ).length,
    271,
  );
  const regions = measure(whole).metrics.regions;
  for (const state of ["DELHI", "HARYANA", "UTTAR PRADESH"])
    assert(regions[state].km > 0);
  for (const f of whole.stationsGeojson.features.filter(
    (f) => f.properties.name === "Kashmere Gate",
  )) {
    assert.equal(f.properties.Interchange.split(" · ").length, 2);
  }
});

test("DMRC contract records have line links and traceable evidence", () => {
  const { contracts, sources } = read("contracts");
  const paths = new Set(
    lines.map(([slug]) => "metros/delhi/" + slug + "-line"),
  );
  assert.deepEqual(new Set(contracts.map((c) => c.line)), paths);
  const codes = new Set();
  for (const c of contracts) {
    assert.ok(c.contractor && c.scope);
    assert.equal(new URL(sources[c.source]).protocol, "https:");
    if (c.package) {
      assert.ok(!codes.has(c.package), c.package);
      codes.add(c.package);
    }
    if (c.page) {
      assert.ok(c.package && Number.isInteger(c.page) && c.page > 0);
      assert.ok(
        c.crore > 0 || (c.crore === null && c.note?.includes("Register terms")),
      );
      assert.equal(new Date(c.awarded).toISOString().slice(0, 10), c.awarded);
    } else {
      assert.ok(c.note);
      assert.equal(c.awarded, null);
      assert.equal(c.crore, null);
    }
  }
});

import { disciplines, lineAwards } from "../src/app/lib/metroContracts.mjs";

test("Delhi awards follow work type and first location on each linked route", () => {
  const { contracts } = read("contracts"),
    routes = read("contract-order");
  const paths = lines.map(([s]) => "metros/delhi/" + s + "-line");
  assert.deepEqual(Object.keys(routes), paths);
  for (const c of contracts) {
    const links = [c.line, ...(c.otherLines || [])];
    assert.equal(new Set(links).size, links.length);
    for (const path of links) assert.ok(paths.includes(path));
    assert.ok(disciplines.includes(c.category || "Civil"));
  }
  for (const path of paths) {
    const route = routes[path],
      rows = lineAwards([...contracts].reverse(), path, route);
    const codes = route.stops.flatMap(([, ...codes]) => codes);
    assert.equal(new Set(codes).size, codes.length);
    assert.equal(rows.filter((c) => c.station).length, codes.length, path);
    assert.ok(rows.every((c) => c.line === path));
    assert.deepEqual(rows, lineAwards(contracts, path, route));
    for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1],
        b = rows[i];
      if (a.category === b.category)
        assert.ok((a.index ?? Infinity) <= (b.index ?? Infinity));
      else
        assert.ok(
          disciplines.indexOf(a.category) < disciplines.indexOf(b.category),
        );
    }
  }
  const locate = (index, code) =>
    lineAwards(contracts, paths[index], routes[paths[index]]).find(
      (c) => c.package === code,
    )?.station;
  assert.equal(locate(0, "TRAIN-OPS-03/2023"), "Shahdara crew control");
  assert.equal(locate(4, "TRAIN-OPS-03/2023"), "Mundka");
  assert.equal(locate(7, "DC-06"), "Krishna Park Extension");
});

test("Unassigned awards stay out of line lists and retain register evidence", () => {
  const { unassigned, contracts, sources } = read("contracts");
  const ids = new Set(contracts.map((c) => c.package));
  for (const row of unassigned) {
    assert.ok(!row.line && !row.otherLines);
    assert.ok(row.package && !ids.has(row.package));
    ids.add(row.package);
    assert.ok(
      disciplines.includes(row.category) &&
        row.contractor &&
        row.scope &&
        row.terms,
    );
    assert.equal(new Date(row.awarded).toISOString().slice(0, 10), row.awarded);
    assert.ok(sources[row.source]?.startsWith("https://") && row.page > 0);
  }
});
