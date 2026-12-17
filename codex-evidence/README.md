# HandoffDiff · Codex evidence

Local development record for 15 December 2026. Links point to files in this working tree. There is no published revision or remote CI run yet.

## Request and decisions

The developer asked for an independent project to detect stale handoffs, verify evidence, and make the workflow fast and approachable. They approved the name HandoffDiff and authorized the build after reviewing the proposed Understand and Plan stages. The scope excludes committing and publishing.

Codex used local file inspection, planning, TypeScript authoring, terminal execution and browser interaction. The session identified the GPT-6 family. Exact model selection and reasoning-effort setting were unavailable. No deliberate model switch, comparative model evaluation or token savings are claimed.

## Stage record

| Stage | Decision and activity | Checkable evidence |
| --- | --- | --- |
| Understand | Reviewed the supplied rubric and described how a command and test result can age differently. Kept the private brief outside the project. | [Problem and acceptance checks](../PLAN.md) |
| Plan | Chose a deterministic comparator over a model deciding truth. Chose a local browser workflow over repository access. | [Paper Kite A/B records](../src/paper-kite.json) |
| Build | Built the comparison, evidence view and reviewed exports in React and TypeScript. Added a two-package mode to avoid requiring custom JSON for script checks. | [Interface](../src/main.tsx), [imports and exports](../src/dialogs.tsx), [validator](../src/schema.ts) |
| Test | Used the shell to run Vitest, type checking and bundling. Used the browser to exercise the production build. | [11 tests](../src/verify.test.ts), [observed results](checks.md) |
| Review | Checked old, foreign, conflicting and absent evidence. Replaced repeated report scans with a grouped lookup that preserves a conflicting witness. Checked manual edits and common private path warnings. | [Comparison and export logic](../src/verify.ts) |
| Document | Wrote setup, claim syntax, limits, demo and contribution guidance. | [README](../README.md), [repository guide](../AGENTS.md) |
| Ship | Rehearsed a clean installation from copied source and inspected a local production preview. Public release, links and signed-out verification remain pending. | [Local rehearsal](checks.md) |
| Automate | Combined tests, type checking and the build under `npm run check`. Prepared a read-only GitHub Actions workflow. Only the local command has run. | [Scripts](../package.json), [workflow](../.github/workflows/check.yml) |

## Core CLI integration

The owner requested one-command handoffs after the first browser build. The [integration record](cli.md) covers the shared engine, Windows path correction, clean installation and 17 passing checks. The original 11-test record above describes the earlier browser milestone.

The [real-project cross-assistant test](cross-assistant-2026-12-16.md) records the Codex save and observed receiver outcomes.

The [Paper Kite Cursor chat readback](paper-kite-cursor-chat.md) records the developer-supplied screenshot and matching local evidence.

## Remaining evidence

After approval, link actual commits and hosted checks. Record the release URL or runnable archive, signed-out verification and submission confirmation only when observed. Record actual model and effort choices on future tasks when visible. Keep raw chats, private paths, real project records and credentials out of this pack.
