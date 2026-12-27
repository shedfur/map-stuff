import cities from "../../../../data/cities.json";
import { readPublicCatalog, snapshotLayers } from "../../lib/publicAtlas";
import Layer from "../../../../models/project";
const clean = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export async function GET(req) {
  const q = clean(new URL(req.url).searchParams.get("q")?.trim() || "");
  if (!q || q.length > 100) return Response.json([]);
  const {
    projects,
    components,
    layers,
    snapshot,
    contracts = [],
  } = await readPublicCatalog({ includeContracts: true });
  const hits = [];
  function add(type, name, path, aliases = "", center, layer) {
    const label = clean(name);
    const score =
      label === q
        ? 0
        : label.startsWith(q)
          ? 1
          : label.includes(q)
            ? 2
            : clean(aliases).includes(q)
              ? 3
              : 4;
    if (score < 4) hits.push({ type, name, path, center, layer, score });
  }
  for (const p of [...projects, ...components])
    add(
      p.project ? "Component" : "Project",
      p.name,
      p._id,
      [
        p.shortName,
        p.description?.startsWith("UPEIDA") ? "UPEIDA" : "",
        ...(p.facts || [])
          .filter((f) => ["Builder", "Concessionaire"].includes(f.label))
          .map((f) => f.value),
      ].join(" "),
    );
  const paths = new Set(components.map((c) => c._id));
  for (const c of contracts) {
    if (paths.has(c.line))
      add(
        "Contract",
        [c.package, c.contractor].filter(Boolean).join(" · "),
        c.line,
        c.scope,
      );
  }
  const parents = new Map(layers.map((l) => [l._id, l]));
  for (const l of layers)
    if (!components.some((c) => c._id === l.component && c.name === l.name))
      add("Layer", l.name, l.component || l.project, "", null, l._id);
  const stationLayers = snapshot
    ? snapshotLayers
    : await Layer.find({ removed: { $ne: true } }, "stations").lean();
  for (const l of stationLayers) {
    const p = parents.get(String(l._id));
    if (p)
      for (const s of l.stations || [])
        add("Station", s.name, p.component || p.project, "", s.center, p._id);
  }
  for (const [name, x, y, alt, aliases] of cities)
    add("City", name, "", alt + " " + aliases, [x, y]);
  return Response.json(hits.sort((a, b) => a.score - b.score).slice(0, 15));
}
