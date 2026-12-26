---
name: atlas-dev
description: Start or troubleshoot the local Atlas stack, select demo data safely, and verify app changes.
---

# Run the atlas

1. Check Node 22.13+ and the scripts in [package.json](../../package.json). Install locked dependencies with `npm ci` on a clean checkout. See [local setup](../../README.md#local-mongodb-demo) for the MongoDB binary and environment variables.
2. Verify the effective development target is loopback port 27018 and database atlas_demo without printing secrets. Shell variables can override local files. Production builds do not load .env.development.local.
3. Reuse healthy services. If absent, run `npm run mongo:local` then `npm run dev` in separate persistent terminals. Use the port Next reports. For startup failures inspect .atlas-local/mongod.log and the Next terminal before changing data.
4. Request /api/atlas and inspect project slugs and layer counts. A successful page response alone can hide an empty or disconnected catalog. Check /admin and a project path from the catalog.

## Choose data deliberately

For an empty, disposable sample setup use `npm run seed:local`. A researched Delhi–Mumbai dataset occupies the same database. Keep it separate from samples. Never seed as a recovery step for a connection failure. The DME replacement flag deletes local records. Confirm the intended replacement and backup first.

Run `npm test` and `npm run lint` for application changes. For production verification use `npm run build` in a separate checkout or while dev is stopped because both write .next. Verify the build environment first. Report which checks ran and whether services remain running.

## Verify a requested release

Compare the remote branch tip with the local base. Review staged files for credentials and local demo data. On an authorized push, follow the GitHub deployment status for that exact revision and verify the production URL from repository metadata. Check the hosted /api/atlas for expected projects and a real deep link. A Git push carries static archives but does not transfer the local MongoDB records. Treat production data changes as a separate operation.
