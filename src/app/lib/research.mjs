import { dmeFacts, planningHistory } from "./dme-history.mjs";
import { hierarchy } from "./hierarchy.mjs";

// Add the bundled collection only until the database has MSRDC records.
// Geometry is requested by snapshot revision alongside ordinary live revisions.
export function includeResearch(data, snapshot) {
  const dme = "expressway/delhi-mumbai";
  const project = data.projects.find((p) => p._id === dme);
  if (project) {
    project.facts ??= [];
    for (const fact of dmeFacts)
      if (!project.facts.some((f) => f.label === fact.label))
        project.facts.push(fact);
    for (const row of [...data.layers, ...data.components]) {
      if (row.project !== dme) continue;
      const code = (row.component || row._id).split("/").at(-1).toUpperCase();
      if (row.component || code === "VM-18-18A")
        row.events = planningHistory(code, row.events);
    }
  }
  const roads = snapshot.projects.filter((p) => p.authority === "MSRDC");
  const ids = new Set(roads.map((p) => p._id));
  if (data.projects.some((p) => p.authority === "MSRDC" || ids.has(p._id)))
    return;
  data.projects.push(...roads.map((p) => ({ ...p })));
  data.components.push(
    ...snapshot.components
      .filter((c) => ids.has(c.project))
      .map((c) => ({ ...c })),
  );
  for (const {
    geojson,
    stationsGeojson,
    stations,
    ...layer
  } of snapshot.layers)
    if (ids.has(layer.project))
      data.layers.push({
        ...layer,
        status: layer.status === "u/c" ? "uc" : layer.status,
      });
  data.authorities = hierarchy(data.projects, data.components, data.layers);
}
