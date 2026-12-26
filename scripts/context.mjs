import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => readFileSync(cwd + file, "utf8");
function git(...args) {
  try {
    return execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trimEnd();
  } catch {
    return null;
  }
}
const skills = readdirSync(cwd + "skills", { withFileTypes: true })
  .filter((d) => d.isDirectory() && !d.name.startsWith("."))
  .map(({ name }) => {
    const path = "skills/" + name + "/SKILL.md";
    const header = read(path)
      .replaceAll("\r\n", "\n")
      .match(/^---\n([\s\S]*?)\n---\n/)?.[1];
    const description = header?.match(/^description: (.+)$/m)?.[1];
    if (!description || header.match(/^name: (.+)$/m)?.[1] !== name)
      throw Error("Invalid skill metadata in " + path);
    return { name, description, path };
  });
export const context = {
  handoff: read("HANDOFF.md").trim(),
  revision: git("rev-parse", "--short", "HEAD"),
  branch: git("branch", "--show-current"),
  changes: git("status", "--short", "--untracked-files=normal"),
  tasks: Object.keys(JSON.parse(read("package.json")).scripts),
  skills,
};
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  console.log(
    process.argv.includes("--json")
      ? JSON.stringify(context, null, 2)
      : [
          context.handoff,
          "Git " +
            (context.branch || "") +
            " " +
            (context.revision || "unavailable"),
          context.changes ?? "Status unavailable",
          "npm tasks · " + context.tasks.join(", "),
          ...skills.map((s) => s.path + "\n" + s.description),
        ].join("\n\n"),
  );
