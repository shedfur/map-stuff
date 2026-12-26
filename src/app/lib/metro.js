import lines from "../../../data/dmrc-lines.json";

export const delhi = "metros/delhi";
export const metroLines = new Map(
  lines.map(([slug, number, name, color]) => [
    delhi + "/" + slug + "-line",
    { number, name, color, file: "/dmrc/" + slug + "-line.kmz" },
  ]),
);
