import msrdc from "../../../data/msrdc.json" with { type: "json" };
import inventory from "../../../data/upeida.json" with { type: "json" };

// Only infer ownership for the researched legacy records.
const legacy = new Map([
  ["expressway/delhi-mumbai", "NHAI"],
  ...msrdc.map(p => ["expressway/" + p.slug, "MSRDC"]),
  ...[...inventory.operational, ...inventory.proposals].map((p) => [
    "expressway/" + p.slug,
    "UPEIDA",
  ]),
]);

export function hasUpeidaArchive(id) {
  return legacy.get(id) === "UPEIDA";
}

export function hierarchy(projects, components, layers) {
  const parents = new Map();
  const authorities = new Map();
  for (const p of projects) {
    p.role ??= p.category === "metros" ? "network" : "route";
    if (p.role === "route") p.routeId = p._id;
    if (p.authority == null && legacy.has(p._id))
      p.authority = legacy.get(p._id);
    if (p.authority) {
      const slug = p.authority.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const id =
        p.category === "expressway" && ["nhai", "upeida", "msrdc"].includes(slug)
          ? slug
          : "groups/" + p.category + "/" + slug;
      p.authorityId = id;
      authorities.set(id, { id, name: p.authority, category: p.category });
    }
    parents.set(p._id, p);
  }
  const parts = new Map();
  for (const c of components) {
    const parent = parents.get(c.project);
    c.role ??= parent?.role === "network" ? "route" : "package";
    c.routeId = c.role === "route" ? c._id : parent?.routeId;
    parts.set(c._id, c);
  }
  for (const l of layers)
    l.routeId =
      parts.get(l.component)?.routeId || parents.get(l.project)?.routeId;
  return [...authorities.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function navigationFor({
  categories,
  authorities,
  projects,
  components,
  layers,
}) {
  const segments = new Map();
  for (const layer of layers) {
    if (!segments.has(layer.routeId)) segments.set(layer.routeId, []);
    segments.get(layer.routeId).push(layer);
  }
  const nodes = new Map();
  function add(node, parent) {
    node.items = [];
    nodes.set(node.id, node);
    if (parent) nodes.get(parent)?.items.push(node);
    return node;
  }
  const roots = categories.map((c) => add({ id: c._id, name: c.name }));
  for (const a of authorities) add({ id: a.id, name: a.name }, a.category);
  for (const p of [...projects, ...components]) {
    if (p.role === "package") continue;
    const rows = segments.get(p._id) || [];
    add(
      {
        id: p._id,
        name: p.name,
        alias: p.shortName,
        field: p.project ? "component" : "project",
        proposed: rows.length > 0 && rows.every((l) => l.status === "proposed"),
      },
      p.project || p.authorityId || p.category,
    );
  }
  return roots
    .filter((c) => c.items.length)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function filterTree(items, query) {
  return items.flatMap((p) => {
    const match = [p.name, p.alias, p.id.split("/").at(-1)]
      .join(" ")
      .toLowerCase()
      .includes(query);
    if (!p.items.length) return match ? [p] : [];
    const children = filterTree(p.items, match ? "" : query);
    return children.length ? [{ ...p, items: children }] : [];
  });
}
