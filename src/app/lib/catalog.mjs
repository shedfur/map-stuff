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
  const items = merge([], projects);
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
    categories: [...cats.values()],
    projects: [...items.values()],
    components,
    layers: rows,
  };
}

export function scopeFor(data, path) {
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
