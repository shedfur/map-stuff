import { readPublicCatalog } from "../../lib/publicAtlas";
import { atYear, summarize } from "../../lib/insights.mjs";
export async function GET(req) {
  const q = new URL(req.url).searchParams;
  const { layers } = await readPublicCatalog();
  const state = q.get("state");
  const rows = atYear(layers, +q.get("year")).filter(
    (l) =>
      ["project", "category", "component", "status"].every(
        (k) => !q.has(k) || q.get(k).split(",").includes(l[k]),
      ) &&
      (!state || l.metrics?.regions?.[state]),
  );
  return Response.json(summarize(rows, state));
}
