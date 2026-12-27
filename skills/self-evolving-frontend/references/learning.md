# Learning from a finished screen

Run `node "<skill-dir>/scripts/ui.mjs"` in the project root in place of `ui`. Add `--json` for structured results. Choose short lowercase topic and screen names with hyphens. A topic is a family of components. A screen is one example.

## Project setup

Use `ui init` to preview an optional reminder. Only after the user requests the edit, run `ui init --write`. It appends a marked block to AGENTS.md once. Remove that block to stop the reminder. No paths, examples or preferences are written there. Tracking is separate.

## Continue across tasks

Run these commands for the developer. Turn on handoffs only when the user has asked to learn from ongoing edits in this project.

```sh
ui track on
ui finish tables src/suites.css --on suites
```

The finish command checks the current file and saves a handoff only when tracking is enabled and no repeated or unresolved edits remain. For reviewed exceptions, use `ui handoff tables src/suites.css --on suites`. Hand off only files you finished. At the beginning of the next table task, `ui brief tables --on builds` reads the saved style observations and the current named files. It reports approved decisions separately from unconfirmed changes. For example, the user might have changed a hover state temporarily but wants tighter row padding on all desktop tables.

```sh
ui accept tables 6b2ffb8e23ec --context "Only in desktop tables."
ui skip tables 59f13c3d8ac2
```

When a pending edit changes a previous project preference, confirm its scope. For a screen exception use `ui reject tables ID` with the pending ID. This records negative feedback for the original project rule. Use `skip` for a one-off. Personal rules require separate feedback with `--personal`.

### When the default changes

Suppose the team changed table padding from 14px to 8px. After using the tables for a week they want 10px everywhere except finance. The next edit goes from 8px to 10px.

```sh
ui preview tables ID --revise
ui revise tables ID
```

The preview compares recommendations on the current files of other tracked screens in this topic. It skips the teaching screen and reports missing files. It leaves memory and source untouched. Omit `--revise` to preview adding a choice instead. Use source IDs from `brief` or `learn`. Rendered observations and manual notes require separate review.

Use `revise` only for an explicit replacement. It carries over known starting values and named exclusions, drops old approvals, and preserves other breakpoints. Now either 14px or 8px can suggest 10px. The helper retains up to 16 earlier starting values. Replacement requires a named screen and one unambiguous, active project target for the matching role or semantic family, property and views. It refuses conditional notes, conflicting targets and personal rules. For a comparison draft, use `ui keep tables ID --revise`. To restore the previous rules, use `ui undo`.

Use actual IDs from the current brief. If an edit has changed since review, get a fresh brief. Handoffs save selected style values, selectors and relative file paths. They never start a watcher or store screenshots. They cover up to 16 recent screens per project. A new handoff replaces the previous one for that screen or overlapping file set. A pending change needs a decision before handing off those same files again. Run `ui track off` to remove all handoffs for this project.

## Compare two supplied versions

```sh
ui learn forms --before old.tsx new.tsx --on invitations
```

Use two files with the same extension in the current app. The helper aligns them as two states of one component. It creates a review draft. Confirm the IDs and use `keep` or `discard` below. If the edited source changed after the comparison, refresh the draft with `ui learn forms` and review the new IDs.

## Already edited a file?

```sh
ui learn tables --from HEAD src/table.css --on bundles
```

This reads the named files at a Git revision and compares them with the working tree, including staged and unstaged edits. Choose the revision the user actually edited. Keep both versions local. Use `--diff` to inspect the exact source change. After this first comparison a draft exists. Omit `--from` and filenames on the next `learn`.

## Capture before an edit

```sh
ui status
ui mark tables src/BundleTable.tsx src/table.css --on bundles --url http://localhost:5173/bundles --selector '#report'
```

Use a stable fixture with non-sensitive data. This saves the named files and two screenshots locally at 1280 and 390 CSS pixels. The default color scheme is light. Use `--theme dark` or `--theme both` for other cases. The same selector must be visible at both sizes. The browser starts with a fresh context. Keep fixture data and app state fixed until review.

Use a loopback URL or a relative HTML file. The browser adapter needs Playwright, @playwright/test or playwright-core resolvable from the app or the skill, plus Chromium, Chrome or Edge. `FRONTEND_BROWSER` selects an executable. Get permission before installing anything or capturing sensitive screens.

For a source-only comparison, omit the URL and pass files. CSS supports simple declarations and pixel min/max-width media queries. Static utility tokens on semantic HTML tags can be compared in HTML, JSX, TSX, Vue, Svelte and Astro. In JSX and TSX the local Babel parser reads literal classes on native and custom components, literal arguments to common class helpers and static CVA variants. It keeps named slots and compound names separate. Conditional branches cannot teach a default. Unknown expressions, runtime overrides, generated styles and nested CSS need a browser check. Utility suggestions always require review.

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

## Inspect a transfer

```sh
ui check tables src/builds.css --on builds --patch rows.patch
git apply --check rows.patch
```

For the same starting value on a renamed component, check reports the file, line, selector and old and new values. Ambiguous classes and pseudo-states stay local. Two independent approved screens with the same target can prompt a review of a nearby starting value. The values must use the same unit and differ by at most a factor of two. Conflicting targets require judgment.

The optional patch contains only unambiguous CSS replacements. It excludes manual notes, contextual rules, new nearby values, utilities, colors, font families and token destinations. The helper leaves application files alone. In a monorepo the patch paths include the app directory relative to the Git root. Check the patch against the actual task before applying it. A matching value inside a media query is conditional evidence only. Verify the boundaries in a browser.

## Use and revise

```sh
ui recall tables --on builds
ui check tables --on builds --url http://localhost:5173/builds --selector '#results'
ui list
ui feedback a31b92fd no --on builds
ui forget a31b92fd
ui undo
```

### Check what the browser painted

```sh
ui review forms --url account.html --selector main --widths 320,768,1280 --theme both --report
ui clear-review forms
```

Run the first command on a trusted, stable fixture. Choose up to six widths from 280 to 2560 CSS pixels. Without `--report`, review prints measurements and saves no screenshots. With it, open the file URL in the output to inspect the images and follow links to clipped text and low-contrast pairs. The file may contain private data. Each report replaces the previous review for that topic. The second command deletes it. Learning drafts use separate files.

Review samples text on the selected element and its descendants. It lists common type sizes, text colors and row gaps. The contrast check uses the [WCAG 2.2 minimum contrast thresholds](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) for opaque sRGB text and solid ancestor backgrounds. It skips uncertain pairs including gradients, transparency and text shadows. Check overlays, images, placeholder text, focus, interaction states and disabled controls separately. This check samples at most 5,000 elements and reports up to 40 visual findings per view. The output indicates when either limit is reached. `--exclude` applies to the CSS preference probes only.

```sh
ui check forms --url http://localhost:5173/account --selector main --exclude ".danger" --strict
```

On a page that includes both the original and renamed tables, a selector match on the original cannot verify the others. Use the following command when the same default applies across the selected region.

```sh
ui check tables --url index.html --selector main --related --exclude ".finance,.settlements" --widths 641,1280 --strict
```

This checks all matching native elements in the region, including renamed tables. Use the actual CSS selectors for protected areas. Screen names alone do not identify DOM subtrees. Check those areas and the mobile override separately. This mode requires an explicit selector and refuses multiple applicable rules for the same tag and property at a given width.

For simple CSS selectors the checker first looks for the exact selector. Failing that, it checks matching native elements inside the chosen scope. Results say `selector` or `element` and include the viewport, matches, repeated starting values and other values. CSS media rules apply only at matching widths. For source-to-browser comparisons you can exclude explicitly protected controls using `--exclude`. Check their intended appearance separately. Test intervening breakpoints and intentional variants yourself. The helper flags potential overflow, ambiguous ARIA references and some missing names. It cannot validate a complete interaction or accessibility flow.

Both `check --strict` and `review --strict` exit 2 for repeated starting values or reported browser issues, 3 for unresolved findings, no observed styles or an entirely unmatched set of stored rules, and 1 for command errors. Inspect warnings even on exit 0. A partial match cannot verify other controls.

Each fresh screen gets one vote per rule. Negative feedback excludes that screen. Two distinct negative votes pause the rule when they outnumber positives. A later yes replaces the previous vote on that screen. A project choice takes priority over a personal choice on overlapping views. Add `--personal` to list, feedback, forget or undo to address the personal store. Undo restores the previous revision, including removals, for up to 20 changes per store.

`ui export tables team-tables` writes a new `team-tables/SKILL.md` with the currently active preferences and exceptions. It omits screenshots, source, history and vote IDs. Review all wording and selectors before sharing. Export never overwrites a file.

`ui where` prints local memory paths. By default they are under `~/.self-evolving-frontend`. If needed, set `FRONTEND_MEMORY_HOME` to the same private, writable directory on each run. Keep it outside version control.
