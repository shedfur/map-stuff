import { kml } from "@tmcw/togeojson";
import { DOMParser } from "xmldom";
import JSZip from "jszip";
import { optimize } from "../../lib/geometry.mjs";

export async function parseMap(filename, buffer) {
  const features = [];
  function read(xml) {
    const doc = new DOMParser().parseFromString(xml, "text/xml");
    for (const feature of kml(doc).features) features.push(feature);
  }
  if (/\.kmz$/i.test(filename)) {
    const archive = await JSZip.loadAsync(buffer);
    const entries = archive.file(/\.kml$/i);
    if (!entries.length) throw Error("No KML in this archive");
    for (const entry of entries) read(await entry.async("string"));
  } else read(new TextDecoder().decode(buffer));
  return optimize(features);
}
