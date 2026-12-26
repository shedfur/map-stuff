---
name: atlas-publish
description: Modify or verify Atlas admin draft review, publication, concurrent edits, layer removal and history restoration.
---

# Review publication safely

Trace [AdminPanel](../../src/app/admin/AdminPanel.js) and [Review](../../src/app/admin/Review.js) through [publish.js](../../src/app/lib/publish.js). Preserve server-side authentication and validation. Publish parents before referencing them. Keep stable identifiers on rename. Review duplicate geometry warnings, source links, dates and measurements.

Draft version detects changed drafts. Base revision detects changes to published data. On HTTP 409 reload and reconcile both before resubmitting. The history insert can precede a failed conditional write. Follow only the winning revision chain.

Exercise mutations on dedicated test data. Verify a draft stays invisible publicly, publish and compare the catalog and geometry revision, then try a stale edit. Check that restoring history creates a reviewable draft and removal hides a layer only after publication. Do not publish changes to a live database without authorization.
