# HandoffDiff plan

## Understand

When switching coding assistants, an accurate old handoff can recommend a deleted command or imply a new revision passed tests. A developer should be able to see the exact record supporting each statement and decide what to send next. This is a personal workflow hypothesis. No user research or quantified time saving is claimed.

## Plan

Start with Paper Kite and a readable local comparison. Keep parsing, validation and presentation separate. Use deterministic rules to make each verdict reproducible. Check only relevant fields and reports. Offer direct package comparisons for developers without a full evidence bundle. Require explicit review of corrections. Avoid accounts, background collection, automatic command execution and remote inference.

| Check | Acceptance condition |
| --- | --- |
| CB-01 | A verifies four cited claims. Release stays unknown. |
| CB-02 | B shows the script change. Unrelated changes have no effect. |
| CB-03 | A foreign or old report never verifies B. Failures contradict success. Conflicts require review. |
| CB-04 | A B pass report affects only the tests claim. |
| CB-05 | Invalid inputs are rejected. Unsupported instructions go to manual review. |
| CB-06 | Markdown includes references, corrections and unresolved checks without raw command bodies or private prose. |

The target is zero false positives on these fixtures. Test the maximum documented report and claim counts. Check both mobile and desktop. Inspect the public file list before release.

## Local assistant handoffs

A developer should be able to save and resume in a second terminal in the same checkout without composing JSON. The command and dashboard use the same verifier. Initialization preserves history. Only a save advances the baseline after initialization. Verification covers branch, commit and npm script availability. Test, build and deployment claims still require matching reports. Keep human notes out of the browser link.

## Release path

1. Validate a clean installation, core tests, production bundle, mobile review and export.
2. Review limitations, accessibility, evidence and public content. Freeze features before final rehearsal.
3. With owner approval, publish the repository and a runnable release or hosted build. Verify all public links while signed out. Obtain submission authorization separately.

The [evidence index](codex-evidence/README.md) tracks observed progress.
