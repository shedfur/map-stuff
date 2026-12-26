import { NextResponse } from "next/server";
import dbConnect from "../../lib/dbConnect";
import Project from "../../../../models/project";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const scope = searchParams.get("scope") || "currentUcProposed";

    const filter = { removed: { $ne: true } };

    if (scope === "all") {
      // no status filtering
    } else if (scope === "current") {
      filter.status = "completed";
    } else if (scope === "currentAndUc") {
      filter.status = { $in: ["completed", "u/c"] };
    } else {
      filter.$or = [
        { status: { $in: ["completed", "u/c", "proposed"] } },
        { status: { $exists: false } },
        { status: null },
        { status: "" },
      ];
    }

    if (category) {
      filter.category = ["high speed rail", "high-speed-rail"].includes(
        category,
      )
        ? { $in: ["high speed rail", "high-speed-rail"] }
        : category;
    }

    await dbConnect();
    const projects = await Project.find(filter).sort({ uploadedAt: -1 }).lean();
    return NextResponse.json(projects);
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to fetch map data" },
      { status: 500 },
    );
  }
}
