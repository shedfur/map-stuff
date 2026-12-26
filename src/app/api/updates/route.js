import { readPublicCatalog } from "../../lib/publicAtlas";
import { updates } from "../../lib/insights.mjs";
export async function GET(req) {
  const project = new URL(req.url).searchParams.get("project");
  return Response.json(
    updates(await readPublicCatalog()).filter(
      (e) => !project || e.project === project,
    ),
  );
}
