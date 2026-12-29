import test from "node:test";
import assert from "node:assert/strict";
import snapshot from "../data/public-atlas.json" with { type: "json" };
import { catalog, scopeFor } from "../src/app/lib/catalog.mjs";
import { navigationFor, filterTree } from "../src/app/lib/hierarchy.mjs";

const { projects, components, layers } = snapshot;
const data = catalog([], projects, components, layers, []);
const tree = navigationFor(data);
const children = (id) => tree.find((n) => n.id === id).items;

test("authorities, networks and direct corridors end at routes", () => {
  const roads = children("expressway");
  assert.deepEqual(
    roads.map((p) => [p.name, p.items.length]),
    [
      ["MSRDC", 15],
      ["NHAI", 1],
      ["UPEIDA", 13],
    ],
  );
  assert.equal(scopeFor(data, "nhai").layers.length, 54);
  assert.equal(scopeFor(data, "upeida").layers.length, 41);
  const [metro] = children("metros");
  assert.equal(metro.items.length, 12);
  const [rail] = children("high-speed-rail");
  assert.equal(rail.id, "high-speed-rail/mahsr");
  const routes = [rail, ...metro.items, ...roads.flatMap((g) => g.items)];
  assert.equal(routes.length, 42);
  for (const r of routes) {
    assert.equal(r.items.length, 0);
    const scope = scopeFor(data, r.id);
    assert.equal((scope.part || scope.item).role, "route");
    assert.ok(
      scope.layers.length && scope.layers.every((l) => l.routeId === r.id),
    );
  }
  const part = scopeFor(data, rail.id + "/c-8").part;
  assert.equal(part.role, "package");
  assert.equal(part.routeId, rail.id);
});
test("menu filtering retains ancestors and filters individual routes", () => {
  assert.equal(
    filterTree(children("expressway"), "upeida")[0].items.length,
    13,
  );
  assert.equal(filterTree(children("expressway"), "ganga")[0].id, "upeida");
  assert.equal(filterTree(children("metros"), "yellow")[0].items.length, 1);
  assert.equal(filterTree(children("high-speed-rail"), "mahsr").length, 1);
});
test("legacy records resolve without mutation, unknown roads stay ungrouped", () => {
  const old = projects.map(({ role, authority, ...row }) => row);
  const rows = components.map(({ role, ...row }) => row);
  assert.deepEqual(navigationFor(catalog([], old, rows, layers, [])), tree);
  assert.equal(old[0].authority, undefined);
  const other = { _id: "expressway/new", category: "expressway", name: "New" };
  assert.equal(
    navigationFor(catalog([], [other], [], [], []))[0].items[0].id,
    other._id,
  );
});
test("new categories may combine authority, network and route", () => {
  const network = {
    _id: "rail/city",
    category: "rail",
    name: "City",
    authority: "Transit Board",
    role: "network",
  };
  const line = { _id: "rail/city/loop", project: network._id, name: "Loop" };
  const atlas = catalog(
    [{ _id: "rail", name: "Rail" }],
    [network],
    [line],
    [],
    [],
  );
  const [authority] = navigationFor(atlas)[0].items;
  assert.equal(authority.items[0].items[0].id, line._id);
  assert.equal(
    scopeFor(atlas, authority.id).category.shortName,
    network.authority,
  );
});
