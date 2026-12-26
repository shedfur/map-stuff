import { parseMap } from "./parse.mjs";
self.onmessage = async ({ data: file }) => {
  try {
    self.postMessage(await parseMap(file.name, await file.arrayBuffer()));
  } catch (error) {
    self.postMessage({ error: error.message || "Cannot read this file" });
  }
};
