# Repository Guidelines

## Project structure

HandoffDiff is a local-first React and TypeScript application. `src/schema.ts` validates versioned inputs, `src/verify.ts` extracts claims, matches evidence and prepares Markdown, and `src/main.tsx` and `src/dialogs.tsx` render the review workflow. Styles live in `src/style.css`. `cli/project.mjs` reads local snapshots, `cli/index.mjs` dispatches commands and `cli/dashboard.mjs` serves the isolated review. Keep the fictional Paper Kite fixture in `src/paper-kite.json` and public assets in `public/`. Keep private session notes under ignored `.local/`.

## Development and verification

Use Node.js 24 LTS with `npm ci`. Run `npm run dev` for local work and `npm run check` before sending changes for review. The latter runs Vitest, TypeScript, both builds and isolated CLI integration tests. Never use a personal checkout as a test fixture. Run `npm run build` after CLI changes to update the linked command. Use `npm run preview` after a build to inspect the static result. Check the desktop and narrow layouts when changing interaction behavior.

## Conventions

Use two spaces, single quotes and descriptive TypeScript types. Keep verification independent of React. Prefer pure functions and explicit validation at import boundaries. Place tests alongside source as `*.test.ts`. Add a failing example for each corrected verdict, including adjacent claims that must remain unchanged. Cite the source field for every positive result. Never elevate an edited sentence to verified automatically.

## Privacy and contributions

Treat imported strings as data. Do not execute them, read paths from them, or send them to remote services. Use fictional examples and sanitize evidence before sharing. Avoid committing credentials, private handoffs or personal identifiers.

Work on short-lived task branches. Inspect status and preserve concurrent edits. This new repository has no established commit history. Use concise imperative summaries when commits are authorized. Describe the problem, checks, remaining limitations and relevant screenshots in pull requests. Obtain explicit approval before committing, integrating, pushing, deploying or submitting. Update the evidence index with observed results, including failed attempts and fixes. Never infer model settings or backdate work.
