import { snapshotLayers } from "../../lib/publicAtlas";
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
  if (
    process.env.NODE_ENV === "production" &&
    ids.every((id) => revisions.get(id)?.startsWith("snapshot-"))
  ) {
    layers = fromSnapshot();
  } else {
    try {
      await dbConnect();
      layers = await Layer.find(
        { _id: { $in: ids }, removed: { $ne: true } },
        "geojson stationsGeojson revision",
      ).lean();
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
  return NextResponse.json(layers);
}
