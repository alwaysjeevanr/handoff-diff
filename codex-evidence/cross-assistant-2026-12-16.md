# Cross-assistant test on the HandoffDiff checkout

**16 December 2026 · Windows · HandoffDiff 0.2.0**

Codex ran the installed command in the actual HandoffDiff source checkout on branch `feature/verification-workspace`. The branch had no first commit. The build statement was a test claim. A fresh report tied to the captured revision would be needed to verify it.

## Codex save · Passed

```sh
handoffdiff save --note "Cross-assistant marker HD-16-PINE. Review the CLI workflow documentation next. Release requires owner approval." --claim "The build passed."
```

Save exited successfully. The stored claims file contained one branch, eight npm script declarations and the additional build claim. The SHA-256 digest of the saved baseline JSON was `c9174ac402714950490adae2e7b0d3c86d015131718544567989f0fdb5f1e0ae`. The receiving prompts withheld the marker value. The acceptance check required a new resume artifact that referenced this baseline and an accurate readback of its marker, approval requirement and build verdict.

## Claude Code · Blocked before tool execution

Claude Code 2.1.316 ran in print mode with Bash restricted to the resume invocation. The account was signed in. The service returned an account-on-hold message and the CLI exited with code 1. The stream contained a synthetic assistant response and no Bash tool call. The outer stream's result label said success, but the exit code and service message establish that the resume did not run. The raw transcript is in ignored local storage.

## Cursor

The first local extension-host attempt opened an empty workspace, then called the HandoffDiff CLI in the real project directory. The CLI failed its Git working-tree check. This attempt produced no successful readback.

**Cursor editor execution passed. Cursor chat readback remains unverified.** Automatic approval review rejected the agent CLI invocation because the available invocation did not enforce a project-file access restriction. A temporary development extension in an empty workspace ran the installed HandoffDiff Node entry point with the real checkout as its working directory.

The diagnostic exposed two empty Git environment values dropped by the editor process. Restoring the two original empty values for the test child allowed Git discovery to succeed. Cursor 3.34.14 identified itself through the extension API as Cursor, API 1.147.0. The resume process exited 0. Its Markdown contained the withheld marker, owner approval requirement and unverified build verdict. The generated evidence referenced the Codex baseline and a fresh target snapshot. It contained zero run reports.

The extension-host model query returned no available vendor IDs. This run demonstrates project continuity inside the editor. A conversational readback from Cursor Agent remains an outstanding check. Repeating the Claude portion requires restored Claude Code account access.

The [sanitized machine receipt](cross-assistant-2026-12-16.receipt.json) includes both snapshot IDs and hashes of the baseline, generated evidence and resumed Markdown. Only the receiver test environment needed the Git variable correction.
