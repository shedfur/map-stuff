import { snapshotLayers } from "../../lib/publicAtlas";
import { publicGeometry } from "../../lib/proposal.mjs";
import Layer from "../../../../models/project";
import dbConnect from "../../lib/dbConnect";
import { NextResponse } from "next/server";

export async function GET(req) {
  const params = new URL(req.url).searchParams;
  const ids = params.getAll("id");
  if (
    !ids.length ||
    ids.length > 12 ||
    ids.some((id) => !/^[a-f0-9]{24}$/i.test(id))
  )
    return NextResponse.json({ error: "Invalid layers" }, { status: 400 });
  const revisions = new Map(
    params.getAll("revision").map((value) => value.split(":")),
  );
  let layers;
  const fromSnapshot = () =>
    snapshotLayers
      .filter((l) => ids.includes(l._id))
      .map(({ _id, revision, geojson, stationsGeojson }) => ({
        _id,
        revision,
        geojson,
        stationsGeojson,
      }));
  const bundled = fromSnapshot().filter(
    (l) => revisions.get(l._id) === l.revision,
  );
  const liveIds = ids.filter((id) => !bundled.some((l) => l._id === id));
  if (!liveIds.length) {
    layers = bundled;
  } else {
    try {
      await dbConnect();
      layers = await Layer.find(
        { _id: { $in: liveIds }, removed: { $ne: true } },
        "geojson stationsGeojson revision",
      ).lean();
      layers.push(...bundled);
    } catch (error) {
      if (process.env.NODE_ENV !== "production") throw error;
      layers = fromSnapshot();
    }
  }
  if (
    layers.some(
      (l) =>
        revisions.has(String(l._id)) &&
        revisions.get(String(l._id)) !== l.revision,
    )
  )
    return NextResponse.json(
      { error: "Layer changed. Refresh the map." },
      { status: 409 },
    );
  return NextResponse.json(
    layers.map((layer) => publicGeometry(layer, snapshotLayers)),
  );
}
