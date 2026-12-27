import inventory from "../../data/upeida.json";
import { notFound, redirect } from "next/navigation";
import { readPublicCatalog } from "./lib/publicAtlas";
import { catalog, presets, scopeFor } from "./lib/catalog.mjs";
import TopBar from "./components/TopBar";
import MapContainer from "./mapcontainer";

export const dynamic = "force-dynamic";
export default async function Atlas({ path }) {
  let data;
  let offline = false;
  try {
    data = await readPublicCatalog({
      includeContracts: path.startsWith("metros/delhi"),
    });
  } catch (error) {
    if (process.env.NODE_ENV !== "development" || error.code !== "ENOTFOUND")
      throw error;
    offline = true;
    data = catalog([], [], [], [], []);
  }
  const [first, slug, status] = path.split("/");
  const directory = path === "projects";
  if (first === "projects" && slug) {
    const targets = [
      ...new Set(
        data.layers.filter((l) => l.legacySlug === slug).map((l) => l.project),
      ),
    ];
    const target =
      targets[0] ||
      data.projects.find((p) => p._id.split("/")[1] === slug)?._id;
    if (!target) redirect("/projects");
    redirect(
      "/" +
        target +
        (Object.hasOwn(presets, status)
          ? "?status=" + presets[status].join(",")
          : ""),
    );
  }
  if (
    slug &&
    Object.hasOwn(presets, slug) &&
    !status &&
    data.categories.some((c) => c._id === first)
  )
    redirect("/" + first + "?status=" + presets[slug].join(","));
  const collection = path === "upeida";
  const scope = scopeFor(
    data,
    directory ? "" : collection ? "expressway" : path,
  );
  const ids = new Set(
    [...inventory.operational, ...inventory.proposals].map(
      (p) => "expressway/" + p.slug,
    ),
  );
  if (scope && collection) {
    scope.category = {
      ...scope.category,
      name: "UPEIDA expressways",
      shortName: "UPEIDA",
      description:
        "Green lines show operational packages. Blue points locate proposed links by nearby towns. They add no route distance.",
      source: "https://upeida.up.gov.in/en/page/proposed-plans",
    };
    scope.layers = scope.layers.filter((l) => ids.has(l.project));
  }
  if (!scope) notFound();
  const projects = data.projects.filter((p) =>
    collection
      ? ids.has(p._id)
      : !scope.category ||
        (p.category === first && (!scope.item || p._id === scope.item._id)),
  );
  const items = projects.map((p) =>
    ids.has(p._id)
      ? { ...p, archive: "/upeida/" + p._id.split("/")[1] + ".kmz" }
      : p,
  );
  if (scope.item) scope.item = items[0];
  const components = data.components.filter(
    (c) =>
      projects.some((p) => p._id === c.project) &&
      (!scope.part || scope.part._id === c._id),
  );
  return (
    <>
      <TopBar
        categories={data.categories}
        active={first}
        snapshot={data.snapshot}
      />
      {offline && (
        <div
          role="alert"
          style={{ background: "#fff2cc", padding: "10px 18px" }}
        >
          Local preview · Cannot resolve the MongoDB host. Saved projects and
          layers are unavailable. <a href={"/" + path}>Retry</a>
        </div>
      )}
      <MapContainer
        key={path}
        directory={directory}
        categories={data.categories}
        projects={items}
        components={components}
        contracts={data.contracts}
        {...scope}
      />
    </>
  );
}
