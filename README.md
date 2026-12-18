# HandoffDiff

[![Verify HandoffDiff](https://github.com/alwaysjeevanr/handoff-diff/actions/workflows/check.yml/badge.svg)](https://github.com/alwaysjeevanr/handoff-diff/actions/workflows/check.yml) · [Download v0.2.0](https://github.com/alwaysjeevanr/handoff-diff/releases/tag/v0.2.0) · [Assistant guide](docs/assistants.md)

**Verify before you resume.** HandoffDiff checks a saved AI handoff against your current checkout. In the Paper Kite demo, Codex saved `npm run serve`. By the time Cursor resumed, the script had moved to `npm run dev`. HandoffDiff flagged the old command and cited the matching script definition so the developer could review the replacement.

## Quick start

With Git, Node.js 24 LTS and npm installed, install the packaged CLI from the GitHub release:

```sh
npm install --global https://github.com/alwaysjeevanr/handoff-diff/releases/download/v0.2.0/handoff-diff-0.2.0.tgz
```

1. Before leaving your project, run `handoffdiff save`.
2. Open the same checkout and package in the next assistant and run `handoffdiff resume`.
3. Review the changed claims and their evidence in the terminal, or run `handoffdiff open` for the browser view.

The commands work with assistants that have local terminal access. HandoffDiff captures Git and npm evidence automatically. Test, build and release claims need separate records.

## Install from source

Install once from the HandoffDiff source directory with Git, Node.js 24 and npm. This links the CLI to your local build. Keep that directory in place. No registration or published package is required.

```sh
npm ci
npm run build
npm install --global . --offline --ignore-scripts
handoffdiff --help
```

In the project you are leaving, run one command. The note is optional.

```sh
handoffdiff save --note "Review the new preview. Release needs approval."
```

In the next assistant, open the same checkout and package, then run

```sh
handoffdiff resume
```

The terminal prints the fresh comparison and previous notes. An assistant with terminal access can run these commands directly. If you run them yourself, share only the reviewed Markdown. You can also run `handoffdiff open` for a preloaded browser comparison. No evidence file preparation is needed.

| Command | Behavior |
| --- | --- |
| `handoffdiff init` | Optional first baseline. Existing baselines are preserved. |
| `handoffdiff save` | Capture branch, HEAD if present and npm script fingerprints. Start a new session while retaining prior notes. |
| `handoffdiff check` | Compare with the last save, print verdicts, write review and evidence. |
| `handoffdiff resume` | Recheck, print Markdown and write `resume.md` including unverified notes. |
| `handoffdiff open` | Start a private local snapshot review for 15 minutes. Use `--no-browser` to print the link only. |

See [assistant prompts and storage](docs/assistants.md) for working examples, privacy boundaries and troubleshooting.

## Develop or try the browser demo

Use Node.js 24 LTS and npm. From the project directory run

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. No account, API key, database or external AI service is required.

| Command | Purpose |
| --- | --- |
| `npm test` | Run the deterministic comparison and export tests once |
| `npm run build` | Type-check, build the browser site in `dist/` and bundle the CLI in `dist-cli/` |
| `npm run check` | Run engine tests, both production builds and CLI integration checks |
| `npm run preview` | Serve the built site locally |

## Try the one-minute demo

1. Open **View original** to see the five claims about fictional project Paper Kite.
2. Select **Revision A**. Four claims have evidence. There is no release record.
3. Select **Revision B**. Open the stale start command. Compare the script names and select **Apply fix** to include the replacement in the export.
4. Select the tests claim. The only passing report covers A. Select **Add B test report**. The failed build and unverified release stay unchanged.
5. Select **Export handoff**, check the source references, add any pending permissions and copy or download the Markdown. The original claims remain intact.

## Optional manual imports

Paste one claim per line, optionally with a Markdown bullet. The [sample bundle](src/paper-kite.json) provides two snapshots and three reports. Use these example sentence patterns.

```text
We are on main.
Start with npm run serve.
All 12 tests pass.
The build passed.
The release is live.
```

**Fast script comparison** — In Import, choose Two package files. Paste or select the earlier and current `package.json` from the same named package. HandoffDiff compares the script definitions. Branches and run results remain unknown.

**Full check** — Choose Evidence bundle and paste or select version 1 JSON. Source and target must use distinct revision IDs. Each snapshot contains a complete `scripts` map and optionally a branch. A report includes `project`, `revision`, `type` (tests, build or release) and a boolean `passed`. Test reports require a positive integer `count` for the full suite. A short `step` can explain a failure. Release success means the supplied record attests that the release is live. Use only one project and one suite per revision. Manual browser imports only see the selected records. The CLI performs local discovery.

Select a verdict count to filter, or use the arrow buttons to browse evidence. Use **View original → Edit inputs** to update the bundle. Comparing again resets accepted corrections.

## Interpretation and limits

- **Verified** means the selected records support this exact claim. A script entry establishes availability only.
- **Stale** means earlier evidence supported a branch, commit or script that changed. A suggested rename requires exactly one new name with the same command text. Check any npm pre/post hooks separately.
- **Contradicted** means a supplied current record conflicts with the claim.
- **Unverified** means missing or conflicting evidence, or wording requiring human review. Old test evidence leaves the current result unknown.
- Rules run locally. They cannot authenticate inputs, establish live state, detect every secret or understand arbitrary prose. Browser imports stay in memory. CLI sessions persist locally. Reloading a CLI link restores its original snapshot until the server closes. Exported files and clipboard content persist outside the app.
- Limit inputs to 100 lines of claims, 12,000 characters, 256 KiB per evidence file, 200 scripts per snapshot and 500 reports. Do not include secrets. Unsupported prose is referenced by line number in exports. Preserve any pending approvals yourself during review.
- The app never executes imported commands. Codex assisted development. No model decides the verdicts.

See the [plan](PLAN.md), [contributor guide](AGENTS.md) and [Codex evidence](codex-evidence/README.md). The Inter typeface is distributed under its [included license](public/inter-license.txt).
