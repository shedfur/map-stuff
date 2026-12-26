import { readCatalog } from "../../lib/atlas";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    return Response.json(await readCatalog());
  } catch {
    return Response.json({ error: "Cannot load atlas data" }, { status: 503 });
  }
}
