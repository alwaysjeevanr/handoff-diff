# Verification log · 15 December 2026

These are sanitized observations from the first local build session. Runtime was Windows, Node.js 25.1.0 and npm 11.21.3. The proposed CI configuration targets Node 24 and has not run remotely.

## Reproduce

```sh
npm ci --ignore-scripts
npm run check
npm audit --audit-level=high
npm run preview -- --host 127.0.0.1 --port 4183 --strictPort
```

The production preview ran from the project. An independent empty temporary directory received only the manifest, lockfile, TypeScript and Vite configuration, HTML entry, source and public assets. The clean install and check there yielded the following selected lines, with private paths omitted.

```text
added 55 packages, and audited 56 packages in 19s
found 0 vulnerabilities
Test Files  1 passed (1)
Tests  11 passed (11)
Duration  393ms (transform 81ms, setup 0ms, import 106ms, tests 22ms, environment 0ms)
dist/assets/index-Bs2SfGm4.css  12.97 kB | gzip: 4.00 kB
dist/assets/index-DrAoGGjS.js  251.57 kB | gzip: 79.66 kB
built in 533ms
```

TypeScript passed before bundling. Font files and HTML are additional assets. The project audit also reported zero known vulnerabilities. Timings are one local observation and do not measure user-perceived speed.

## Failures and changes

- Installation initially warned that Vitest 5.1.2 excluded the installed Node 25 runtime. Switched to Vitest 4.1.12. Eight tests passed on the first core run.
- Vite failed to resolve the Inter Latin stylesheet. Inspected the package, switched to the available `wght.css` and added the font license. The next build passed.
- Added two tests for package matching and Markdown commands. Ten passed. Added the 100-claim, 500-report boundary test and reran. Eleven passed. An opposing report at the final index blocked all 100 positive verdicts. Identical records produced a single reference per claim.

## Browser observations

| State | Verified | Stale | Contradicted | Unverified |
| --- | ---: | ---: | ---: | ---: |
| Paper Kite A | 4 | 0 | 0 | 1 |
| Paper Kite B | 1 | 1 | 1 | 2 |
| B with matching test evidence | 2 | 1 | 1 | 1 |
| Two package files with a renamed script and no branch or suite report | 0 | 1 | 0 | 2 |

Observed no false verified verdicts in these controlled examples. The browser showed the before/after script diff, accepted the correction and cited the B test report in the Markdown preview. The failed build and missing release remained separate. The browser registered a Markdown download event. File contents after saving and operating system clipboard behavior were not independently inspected.

Malformed JSON produced a validation message. Pasted synthetic evidence and paired package contents both worked. Inserting a synthetic private Windows path disabled copy and download. Manual editing triggered the review label. Checked the interface at 1366×900, 1280×720 and 390×844 in one browser. No browser warnings or errors were observed in the final check. Further browser and assistive technology coverage is pending.
