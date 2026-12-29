import { hierarchy } from "./hierarchy.mjs";
export const stages = {
  completed: "Completed",
  uc: "Under construction",
  proposed: "Proposed",
};
export const statusKey = (status) =>
  status === "u/c" ? "uc" : Object.hasOwn(stages, status) ? status : "proposed";
export const presets = {
  completed: ["completed"],
  uc: ["completed", "uc"],
  proposed: Object.keys(stages),
};
export const slugify = (name) =>
  name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export const reserved = [
  "admin",
  "upeida",
  "msrdc",
  "nhai",
  "projects",
  "proposed",
  "api",
  "groups",
  "_next",
  "favicon",
  "expressways",
];
const defaults = [
  ["high-speed-rail", "High-Speed Rail", "HSR", "Corridor", "Section"],
  ["expressway", "Expressways", "Expressways", "Expressway", "Package"],
  ["metros", "Metros", "Metros", "Network", "Line"],
].map(([_id, name, shortName, projectLabel, componentLabel]) => ({
  _id,
  name,
  shortName,
  projectLabel,
  componentLabel,
}));

// Old uploads lived in projects and could belong to multiple project groups.
// Resolve memberships without writing to the original collections.
export function catalog(categories, projects, components, layers, groups) {
  const merge = (base, saved) =>
    new Map([...base, ...saved].map((row) => [row._id, row]));
  const cats = merge(defaults, categories);
  const items = merge(
    [],
    projects.map((p) => ({ ...p })),
  );
  components = components.map((c) => ({ ...c }));
  const rows = [];
  const memberships = new Map();
  for (const group of groups) {
    for (const id of group.projects || []) {
      const key = String(id);
      if (!memberships.has(key)) memberships.set(key, []);
      memberships.get(key).push(group);
    }
  }
  for (const layer of layers) {
    const _id = String(layer._id);
    const category = slugify(layer.category || "other");
    if (!cats.has(category))
      cats.set(category, {
        _id: category,
        name: layer.category || "Other",
        projectLabel: "Project",
      });
    const base = { ...layer, _id, category, status: statusKey(layer.status) };
    if (layer.project) {
      rows.push(base);
      continue;
    }
    const owners = memberships.get(_id) || [layer];
    for (const owner of owners) {
      const name = owner.name || "Untitled";
      let slug =
        slugify(owner.slug || name.replace(/\.km[lz]$/i, "")) ||
        String(owner._id);
      if (Object.hasOwn(presets, slug)) slug += "-project";
      const project = category + "/" + slug;
      if (!items.has(project))
        items.set(project, {
          _id: project,
          category,
          name,
          description: owner.description,
        });
      rows.push({ ...base, project, legacySlug: owner.slug || name });
    }
  }
  return {
    authorities: hierarchy([...items.values()], components, rows),
    categories: [...cats.values()],
    projects: [...items.values()],
    components,
    layers: rows,
  };
}

export function scopeFor(data, path) {
  const authority = data.authorities?.find((a) => a.id === path);
  if (authority) {
    const scope = scopeFor(data, authority.category);
    const ids = new Set(
      data.projects.filter((p) => p.authorityId === path).map((p) => p._id),
    );
    scope.category = {
      ...scope.category,
      authority,
      name: authority.name + " " + scope.category.name.toLowerCase(),
      shortName: authority.name,
      ...(path === "msrdc" && {
        description: "Operating routes use generalized road traces. Other corridors show approximate connections and are excluded from mapped totals. Lowest bids are listed separately from verified builders.",
      }),
      ...(path === "upeida" && {
        description:
          "Dashed blue lines show approximate corridors. Proposed lengths are planning estimates and are excluded from mapped totals.",
        source: "https://upeida.up.gov.in/en/page/proposed-plans",
      }),
    };
    scope.layers = scope.layers.filter((l) => ids.has(l.project));
    return scope;
  }
  const [cat, project, component] = path.split("/");
  const category = data.categories.find((c) => c._id === cat);
  const item =
    project && data.projects.find((p) => p._id === cat + "/" + project);
  const part = data.components.find((c) => c._id === path);
  if (
    path &&
    (!category ||
      (project && !item) ||
      (component && !part) ||
      path.split("/").length > 3)
  )
    return null;
  return {
    category,
    item,
    part,
    layers: data.layers.filter(
      (l) =>
        (!category || l.category === cat) &&
        (!item || l.project === item._id) &&
        (!part || l.component === path),
    ),
  };
}
