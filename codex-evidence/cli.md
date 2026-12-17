# One-command handoffs · 15 December 2026

## Request

Integrate the standalone snapshot companion so that developers can switch between Codex, Claude Code and Cursor without preparing evidence JSON by hand.

## Decisions

The owner approved a core CLI. The implementation shares [the comparison engine](../src/verify.ts) with the browser. One terminal command per session boundary avoids tool-specific configuration. No hidden chat access or background monitoring is assumed. The CLI captures the branch, commit ID when present and SHA-256 script fingerprints. Human notes remain unverified. Running tests, builds or releases on behalf of the target project was excluded from this workflow.

Codex inspected the existing source and companion, used the terminal to build and exercise the installed npm command and checked the browser UI. Model family was GPT-6. Exact model selection and effort level were unavailable.

## Observations

- Invoked `init`, `save`, `check`, `resume` and `open --no-browser` through the locally linked `handoffdiff` command. Used a disposable Windows Git checkout and isolated home. No application credentials or live provider accounts were used.
- Switched branches, renamed a script and changed the build command. Two names remained defined, including the changed build. Two earlier claims became stale. One test claim stayed unverified. The terminal preserved an outstanding approval in the notes section. The browser received no notes.
- On desktop the dashboard selected the actual local branch. Applying the replacement put the new command in the Markdown preview. The switching guide was readable at 375 × 820. No browser console warnings or errors appeared during the check.
- A new Git-only assertion initially failed. A Windows short directory alias differed from Git's long path. The discovery loop went above the Git root. The fix canonicalized both paths and bounded parent traversal before reading any manifest. The regression fixture now includes an unrelated parent package and passes.
- Repeated the save using the original companion in another disposable package. The integrated CLI retrieved that baseline and detected the script rename.
- Clean offline `npm ci --ignore-scripts --offline` and `npm run check` on Node.js 25.1.0 passed 13 Vitest checks, TypeScript, both production builds and 4 CLI integration tests. The dry-run package list included the CLI, site, guide and package metadata. No private notes or project snapshots appeared.

## Scope

See [CLI tests](../cli/workflow.test-node.mjs), [project capture](../cli/project.mjs), [dashboard server](../cli/dashboard.mjs) and [usage](../docs/assistants.md). The test exercised the shared terminal interface. Native vendor integrations, default browser launching, remote workspaces and other operating systems were not independently tested. No public release or remote CI run is claimed.
