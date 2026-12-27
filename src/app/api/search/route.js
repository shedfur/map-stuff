import rail from "../../../../data/mahsr.json";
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
  const { projects, components, layers, snapshot } = await readPublicCatalog({
    includeContracts: true,
  });
  const hits = [];
  const parentsById = new Map(
    [...projects, ...components].map((p) => [p._id, p.name]),
  );
  function add(type, name, path, aliases = "", center, layer, crore) {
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
    if (score < 4)
      hits.push({
        type,
        name,
        path,
        center,
        layer,
        score,
        crore,
        context:
          parentsById.get(path) === name
            ? parentsById.get(path.split("/").slice(0, -1).join("/"))
            : parentsById.get(path),
      });
  }
  if (projects.some((p) => p.description?.startsWith("UPEIDA")))
    add("Collection", "UPEIDA expressways", "upeida");
  for (const p of [...projects, ...components])
    add(
      p.project
        ? p.project.startsWith("metros/")
          ? "Line"
          : p.project.startsWith("high-speed-rail/")
            ? "Rail section"
            : "Road section"
        : "Project",
      p.name,
      p._id,
      [
        p.shortName,
        p._id === "high-speed-rail/mahsr"
          ? "Bullet train Mumbai Ahmedabad NHSRCL"
          : "",
        p.project === "high-speed-rail/mahsr" ? p.description : "",
        p.description?.startsWith("UPEIDA") ? "UPEIDA" : "",
        ...(p.facts || [])
          .filter((f) => ["Builder", "Concessionaire"].includes(f.label))
          .map((f) => f.value),
      ].join(" "),
    );
  if (projects.some((p) => p._id === "high-speed-rail/mahsr"))
    for (const c of rail.contracts)
      add(
        "Contract",
        c.code + " · " + c.builder,
        "high-speed-rail/mahsr",
        c.scope + " " + c.group,
        undefined,
        undefined,
        c.crore,
      );
  for (const line of components) {
    for (const c of line.contracts || []) {
      add(
        "Contract",
        [c.package, c.contractor, line.name].filter(Boolean).join(" · "),
        line._id,
        [c.scope, c.category, c.station].join(" "),
        undefined,
        undefined,
        c.crore,
      );
    }
  }
  const parents = new Map(layers.map((l) => [l._id, l]));
  for (const l of layers)
    if (!components.some((c) => c._id === l.component && c.name === l.name))
      add("Section", l.name, l.component || l.project, "", null, l._id);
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
  const stations = new Map();
  const ranked = hits
    .sort((a, b) => a.score - b.score)
    .filter((hit) => {
      if (hit.type !== "Station") return true;
      const id = hit.path.split("/").slice(0, 2).join("/") + "/" + hit.name;
      const existing = stations.get(id);
      if (!existing) {
        stations.set(id, hit);
        return true;
      }
      if (existing.context !== hit.context)
        existing.context += ", " + hit.context;
      return false;
    });
  const groups = new Map();
  for (const hit of ranked.slice(0, 15)) {
    if (!groups.has(hit.type)) groups.set(hit.type, []);
    groups.get(hit.type).push(hit);
  }
  return Response.json([...groups.values()].flat());
}
