import assert from "node:assert/strict";
import { km } from "../src/app/lib/spatial.mjs";

// Use the same boundary point on both sides of every split.
export function linearReference(line) {
  const d = [0];
  for (let i = 1; i < line.length; i++)
    d.push(d.at(-1) + km(line[i - 1], line[i]));
  const total = d.at(-1);
  function at(f) {
    assert(f >= 0 && f <= 1);
    if (f === 0 || f === 1) return f ? line.at(-1) : line[0];
    const j = d.findIndex((v) => v >= total * f);
    const t = (total * f - d[j - 1]) / (d[j] - d[j - 1]);
    return line[j - 1].map((v, i) => +(v + (line[j][i] - v) * t).toFixed(6));
  }
  return {
    total,
    slice: (a, b) => [
      at(a),
      ...line.filter((_, i) => d[i] > total * a && d[i] < total * b),
      at(b),
    ],
  };
}
