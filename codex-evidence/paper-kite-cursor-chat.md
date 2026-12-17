# Paper Kite · Cursor chat readback

On 16 December 2026, the developer supplied a screenshot of Cursor chat reporting the result of `handoffdiff resume`. Cursor identified the project as Paper Kite, found the saved branch `main`, flagged `npm run serve` as stale and identified `npm run dev` as the replacement. It quoted the saved note and asked before continuing.

The latest local resume artifact agreed with the screenshot. Both snapshots recorded `main`. The saved `serve` and current `dev` entries had identical command fingerprints. The bundle contained zero run reports. The displayed package file showed `dev` mapped to `vite`. This checks stale-command detection and conversational readback. Starting Vite was outside this exercise.

The screenshot came from the developer. The CLI artifacts establish the comparison independently. Attribution to Cursor chat comes from the supplied screenshot. The original image is retained in ignored local storage. The earlier [real-project test](cross-assistant-2026-12-16.md) records the separate HandoffDiff checkout run.
Resume Markdown SHA-256: bbb935e1c454882119a272155d3a2afdfc0148c182cb232b1a0944d95f25453b.
