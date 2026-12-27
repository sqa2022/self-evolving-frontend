# Learning from a finished screen

Run `node "<skill-dir>/scripts/ui.mjs"` in the project root in place of `ui`. Add `--json` for structured results. Choose short lowercase topic and screen names with hyphens. A topic is a family of components. A screen is one example.

## Already edited a file?

```sh
ui learn tables --from HEAD src/table.css --on bundles
```

This reads the named files at a Git revision and compares them with the working tree, including staged and unstaged edits. Choose the revision the user actually edited. Keep both versions local. To inspect a JSX or utility-class change, add `--diff` and follow the manual review steps below. After this first comparison a draft exists. Omit `--from` and filenames on the next `learn`.

## Capture before an edit

```sh
ui status
ui mark tables src/BundleTable.tsx src/table.css --on bundles --url http://localhost:5173/bundles --selector '#report'
```

Use a stable fixture with non-sensitive data. This saves the named files and two screenshots locally at 1280 and 390 CSS pixels. The default color scheme is light. Use `--theme dark` or `--theme both` for other cases. The same selector must be visible at both sizes. The browser starts with a fresh context. Keep fixture data and app state fixed until review.

Use a loopback URL or a relative HTML file. The browser adapter needs Playwright, @playwright/test or playwright-core resolvable from the app or the skill, plus Chromium, Chrome or Edge. `FRONTEND_BROWSER` selects an executable. Get permission before installing anything or capturing sensitive screens.

For a source-only comparison, omit the URL and pass files. Flat CSS supports automatic proposals for a narrow set of declarations. For JSX, Tailwind, Vue or nested CSS, read the diff and write a specific proposal with an exception. Prefer the rendered adapter when available.

## Review after the user edits

```sh
ui learn tables
ui learn tables --diff --rule "Keep the active sort column visible in the compact table." --except "Allow horizontal scrolling when the header would wrap."
```

Use the second form only for a change the automatic detector missed. `--diff` prints a bounded local source diff using Git. Omit it for sensitive content. Rerunning learn refreshes candidate IDs. Review the supplied HTML locally. The tool cannot identify the editor or decide whether a rule should persist.

For example, “Keep the tighter rows on desktop tables in this project, and leave mobile alone?” If approved, use the latest IDs for exactly that change.

```sh
ui keep tables a31b92fd 41ecc028 --context "Only at 900px and up. Use the compact table token."
ui discard tables
```

Choose one of these commands. The optional `--context` records a shared condition or design token from the source diff. Only include confirmed facts. Two sampled widths cannot tell you the CSS breakpoint. Keep also clears the remaining proposals, baseline and report.

For explicitly approved cross-project preferences, add `--personal` to keep. Avoid project-specific selectors, secrets and private wording in personal memory. If the user wants different scopes for different edits, capture those separately. `mark --replace` replaces a pending draft.

## Use and revise

```sh
ui recall tables --on builds
ui check tables --on builds --url http://localhost:5173/builds --selector '#results'
ui list
ui feedback a31b92fd no --on builds
ui forget a31b92fd
ui undo
```

A repeated starting value is a prompt to check the context. `check --strict` exits 2 if it finds one. Other values and manual notes need human review. If a component intentionally differs, leave it alone.

Each fresh screen gets one vote per rule. Negative feedback excludes that screen. Two distinct negative votes pause the rule when they outnumber positives. A later yes replaces the previous vote on that screen. A project choice takes priority over a personal choice on overlapping views. Add `--personal` to list, feedback, forget or undo to address the personal store. Undo restores the previous revision, including removals, for up to 20 changes per store.

`ui export tables team-tables` writes a new `team-tables/SKILL.md` with the currently active preferences and exceptions. It omits screenshots, source, history and vote IDs. Review all wording and selectors before sharing. Export never overwrites a file.

`ui where` prints local memory paths. By default they are under `~/.self-evolving-frontend`. If needed, set `FRONTEND_MEMORY_HOME` to the same private, writable directory on each run. Keep it outside version control.
