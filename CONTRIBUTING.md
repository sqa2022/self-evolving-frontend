# Contributing

Start with a correction you made twice. Include a small, fictional component in both states and one similar case where the change would be wrong. A fixture that reproduces a bad suggestion is useful on its own.

Use Node 22 or newer and Git.

```sh
npm ci
npx playwright install chromium
npm run check
```

`npm test` covers the learner, disk state, CLI and Git comparisons. `npm run build` creates the single-file demo. `npm run test:browser` opens that file, checks the interactive examples and replays the table edit.

For changes to cross-project matching, install the pinned report generators with `npm ci --prefix bench --ignore-scripts` and run `npm run reports`. The [trial notes](bench/README.md) describe the expected results and the browser checks.

## Where to change things

- [observe.mjs](skills/self-evolving-frontend/scripts/observe.mjs) runs inside the preview and Playwright. Keep it self-contained and avoid collecting literal page text.
- [source.mjs](skills/self-evolving-frontend/scripts/source.mjs) compares simple CSS. Keep pasted content inert.
- [engine.mjs](skills/self-evolving-frontend/scripts/engine.mjs) infers and checks changes. Add both a transfer test and a counterexample when extending it.
- [memory.mjs](skills/self-evolving-frontend/scripts/memory.mjs) handles scope and undo. Test new formats with a separate `FRONTEND_MEMORY_HOME`.
- [demo](demo) uses the same detector as the installed skill. Run `npm run demo` for a local URL.

Run `npm run field` for the two-session browser replay. `npm run components -- --download` fetches pinned public examples once. After that `npm run components` reads the local cache. See [the component checks](bench/COMPONENTS.md).

When upgrading `@babel/parser` or esbuild, run `npm run parser` to regenerate the bundled parser from the lockfile. `npm run check` compares its contents with a fresh build. Keep its original MIT notice intact.

The installed folder must work without this repository's node_modules for source-only tasks. Keep the two license copies identical.

Run `npm run sequence` after changing how rules are saved or recalled. Run `node tools/review-example.mjs` to inspect a local review of the sample table and `npm run workshops` for the five recorded planners. Both write to `out/`. Leave original submissions unchanged.

For a release, update the version in the package, lockfile and plugin manifest. Stage new skill files before packaging. `npm run package` uses Python 3.10+ and Git to archive the tracked skill files, checks them in a temporary project, then writes the ZIP, offline demo and checksums under `dist/`. Python is only needed for packaging.

When reporting a bug, include the command, Node and browser versions, and the expected and actual rule. Recreate the problem with sample data. Keep draft files, private UI screenshots and local paths out of public issues.
