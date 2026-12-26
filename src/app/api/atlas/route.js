import { readPublicCatalog } from "../../lib/publicAtlas";
import { readCatalog } from "../../lib/atlas";
export const dynamic = "force-dynamic";
export async function GET(req) {
  try {
    return Response.json(
      await (new URL(req.url).searchParams.has("live")
        ? readCatalog()
        : readPublicCatalog()),
    );
  } catch {
    return Response.json({ error: "Cannot load atlas data" }, { status: 503 });
  }
}
