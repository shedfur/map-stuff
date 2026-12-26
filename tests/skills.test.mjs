import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { context } from "../scripts/context.mjs";

test("portable skill discovery works and local links resolve", () => {
  const root = new URL("../", import.meta.url);
  const index = readFileSync(new URL("AGENTS.md", root), "utf8");
  assert(context.skills.length);
  for (const { name, path } of context.skills) {
    assert.match(name, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert(index.includes("(" + path + ")"));
    const file = new URL(path, root);
    for (const [, target] of readFileSync(file, "utf8").matchAll(
      /\]\(([^)#]+)/g,
    )) {
      if (!target.startsWith("https://"))
        assert(existsSync(new URL(target, file)), target);
    }
  }
});
