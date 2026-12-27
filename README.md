# Self-Evolving Frontend

A frontend skill that learns from the edits you make after your coding agent finishes.

You tighten the rows in a table, line up the numbers and leave the mobile layout alone. The next time your agent builds a table, it can reuse those decisions and check the result in a browser.

```sh
npx skills add sqa2022/self-evolving-frontend --agent codex
```

**[Download the interactive demo](https://github.com/sqa2022/self-evolving-frontend/releases/latest/download/demo.html)** · [Skill ZIP](https://github.com/sqa2022/self-evolving-frontend/releases/latest/download/self-evolving-frontend.zip) · [Read the skill](skills/self-evolving-frontend/SKILL.md)

[![Edit a bundle report, compare two versions of a test run and choose which rules to keep](docs/transfer.gif)](https://github.com/sqa2022/self-evolving-frontend/releases/latest/download/demo.html)

Open `demo.html` in a browser. Change the table or form, then pick between two versions of a different screen. **Your CSS** accepts your own before and after snippets. You can download the selected changes as a standalone `SKILL.md`. The demo works offline.

## Try it on a change you already made

Install from your project root with the command above. Start a new Codex session and point it at a file you just edited.

> $self-evolving-frontend Compare my edits to src/table.css with HEAD. Show me what you'd carry over to the next table.

Review the proposed changes. You can keep just one.

> Remember the tighter rows for this project. Only use them from 900px up. The alignment change was a one-off.

On a later task, ask for a new screen.

> $self-evolving-frontend Build the test history table. Use my saved preferences and check the desktop and phone layouts.

Your agent writes the component. The helper compares source or rendered elements, remembers the choices you approve and flags old values that show up again. It needs Node 22+. Git is required for revision comparisons. There is no separate model API or background service.

For other agents, use the [skills installer](https://github.com/vercel-labs/skills) or unpack the ZIP into your agent's skills directory. Keep the entire `self-evolving-frontend/` folder together.

## What it can learn

| Edit | What carries over | Where it stops |
| --- | --- | --- |
| Reduce vertical padding in desktop table cells | The observed change, scoped to the matching view | Untouched phone layouts and rows with a different starting value |
| Right-align measured quantities | Numeric cells and headers can be selected separately | Text columns and common ID columns |
| Remove “Enter your workspace name” below “Workspace name” | A short English hint that only restates its label | Consequences, constraints, errors, links and shared descriptions |
| Change a CSS token | The old and new declarations for that selector | Other selectors, nested rules and ambiguous duplicates |
| Revise a React component or Tailwind classes | A reviewed instruction with a specific exception | Unapproved inferences about the purpose of a diff |

**Source mode** works with named files. The automatic CSS reader handles simple selectors and common spacing, type, alignment and radius declarations. The agent can propose a written rule for more complex changes.

**Rendered mode** works with a local app or HTML fixture. Ask the agent to mark a finished component before you edit it. It captures the same region before and after at 1280 and 390 CSS pixels. A local review page shows both versions. For this mode, have Playwright and a Chromium browser available in your app.

```sh
npm install -D playwright
npx playwright install chromium
```

Already have Chrome or Edge? The helper can use either. See the [command guide](skills/self-evolving-frontend/references/learning.md) for capture settings, dark mode and manual review.

## What changes over time

Preferences stay in the project by default. You can explicitly save one across projects. Project choices take precedence for overlapping cases.

When you reject a preference on another screen, it stops appearing there. Two distinct rejections pause a rule if they outnumber approvals. Later feedback can restore it. The helper keeps 20 revisions for undo. The learning happens in the rule set. The model weights and installed scripts stay fixed.

Drafts can contain source and screenshots. They live under `~/.self-evolving-frontend` and are removed on keep or discard. The helper sends no telemetry. Use sample data for captures and review any selectors or handwritten notes before sharing an export.

## Reproduce a transfer

An agent received an edited **Test suites** table and a separate **Build history** page. It recovered the 900px breakpoint from the source diff and applied three approved changes to the second page.

| Build history, 1280px | Matching old values before | After |
| --- | ---: | ---: |
| Cell padding | 6 | 0 |
| Numeric cell alignment | 4 | 0 |
| Numeric header alignment | 2 | 0 |

These counts describe one two-row fixture. The [browser test](test/browser/transfer.test.mjs) also checks 390, 899, 900 and 1280px. The replay applies the [recorded patch](examples/builds.reviewed.css) and runs the actual CLI on both versions. It does not call a model.

```sh
git clone https://github.com/sqa2022/self-evolving-frontend.git
cd self-evolving-frontend
npm ci
npx playwright install chromium
npm run replay
```

Run `npm run demo` to try the editor locally or `npm run check` for the full test suite.

[Contributing](CONTRIBUTING.md) · [MIT + NO CLAUDE license](LICENSE)
