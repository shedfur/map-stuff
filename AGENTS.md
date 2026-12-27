# National Infra Atlas

Start with [HANDOFF.md](HANDOFF.md) for the last checkpoint. Compare it with the current request and working tree. Preserve unrelated edits, including untracked work. A checkpoint records observations and grants no permission to mutate data.

From the repository root run `node scripts/context.mjs` for the live skill list, available npm tasks, Git revision and changed paths. Add `--json` for automation. This reads local files and Git metadata without starting services, reading environment files or installing dependencies. With no shell, browse [skills](skills/) and [package.json](package.json) directly.

## Choose the relevant workflow

- [Local development](skills/atlas-dev/SKILL.md) covers startup, dataset selection and verification.
- [India basemap](skills/atlas-basemap/SKILL.md) covers boundaries, geographic indexes and PMTiles.
- [Corridor research](skills/atlas-corridors/SKILL.md) covers evidence, package mapping, KMZ and local integration.
- [Metro networks](skills/atlas-metros/SKILL.md) covers line alignments, stations, interchanges and extensions.
- [High-speed rail](skills/atlas-high-speed-rail/SKILL.md) covers main tracks, stations and civil and systems contracts.
- [Data import](skills/atlas-import/SKILL.md) covers KML, KMZ, geometry and research snapshots.
- [Map viewer](skills/atlas-map/SKILL.md) covers MapLibre, filtering, sharing and performance.
- [Admin publishing](skills/atlas-publish/SKILL.md) covers drafts, revisions, conflicts and restoration.

Read only the guides relevant to the task. Each is plain Markdown with Agent Skills metadata. Commands and inline paths assume the repository root. Tools without automatic discovery can start from this file. The [README](README.md) holds setup commands and dataset provenance.

## Keep the next session useful

For every project task, create or update a portable skill as part of the work. Use the relevant skill during the task and record what was learned before finishing. Extend an existing guide when it fits. Keep shared procedures reusable across infrastructure categories and put category-specific details in the appropriate guide. For a new workflow add `skills/<name>/SKILL.md` with lowercase hyphenated name and a single-line description in YAML frontmatter, then link it above. Run `node --test tests/skills.test.mjs` to check discovery and links.

At a meaningful stopping point replace stale entries in HANDOFF.md. Record the goal, what changed, decisions that affect future work, checks actually run, and the next unfinished step or blocker. Retain unrelated open work. Distinguish observations from durable instructions. Omit credentials, private URLs, machine-specific paths and raw logs. Recheck services and data before relying on a prior session.
