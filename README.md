# Self-Evolving Frontend

**An Agent Skill that learns from the UI edits you make between tasks.**

You trim the padding in a table from 14px to 8px. When you next ask for a report, your coding agent notices the edit. You can see which other tables it would affect before saving the change. If the team later settles on 10px, the agent can catch both older values and leave the finance page alone.

[**Try it in your browser**](https://sqa2022.github.io/self-evolving-frontend/) &nbsp; · &nbsp; [Install as a Codex plugin](#installation-options) &nbsp; · &nbsp; [Offline demo](https://github.com/sqa2022/self-evolving-frontend/releases/latest/download/demo.html) &nbsp; · &nbsp; [Read the skill](skills/self-evolving-frontend/SKILL.md) &nbsp; · &nbsp; [Tests on real components](bench/COMPONENTS.md)

```sh
npx skills add sqa2022/self-evolving-frontend --agent codex
```

[![Change the typography and poster ink on a festival home page. See the program inherit the edits and review the ticket page.](docs/studio.gif)](https://sqa2022.github.io/self-evolving-frontend/)

Change the poster ink again on the program page. On the tickets page, try setting the new color as the default, undo it, and inspect the exported `SKILL.md`. Or [try your own React or CSS](https://sqa2022.github.io/self-evolving-frontend/#code). Paste two versions and check a third component. The demo parses the snippets locally without running them.

## Start with a real task

After installation, open a new session in your project. Here is a prompt to start an ongoing workflow.

> $self-evolving-frontend Build the test suites table. Learn from the frontend edits I make in this project between tasks.

The agent saves style observations for the UI files it just finished. Edit the code as usual. In a later session, ask for another screen.

> $self-evolving-frontend Add a build history page. I tightened the rows on the suites page. Keep that change on desktop. Leave the new mobile layout alone.

The agent reads the changes, saves the approved preference, implements the page and checks the result. It handles the commands. If you have an existing change in Git, start there instead.

> $self-evolving-frontend Compare src/table.css with HEAD. Show me what you would carry over to another table.

## Installation options

Choose one. Both run the same [Agent Skill](https://agentskills.io/specification) and use the same local memory. Node 22+ is required. Git enables revision comparisons and patch export.

- **Standalone skill.** Use the command above from your app root. For other agents, choose a target with the [skills CLI](https://github.com/vercel-labs/skills) or unpack the [skill ZIP](https://github.com/sqa2022/self-evolving-frontend/releases/latest/download/self-evolving-frontend.zip) into the agent's skills folder.
- **Codex plugin.** Add this repository as a plugin source and install the bundled skill.

```sh
codex plugin marketplace add sqa2022/self-evolving-frontend
codex plugin add self-evolving-frontend@frontend-tools
```

You can ask your agent to add an optional reminder to `AGENTS.md`. The helper previews the text with `ui init` and appends it with `ui init --write`. The skill runs during a task. There is no file watcher, account or separate model API.

## What the agent learns

| Evidence | What happens on the next task |
| --- | --- |
| One approved change from 14px to 8px in `.suites td` | `.builds td` starting at 14px is flagged with the file and line. |
| Two screens independently favor 8px | A nearby starting value can prompt a review. The helper leaves it out of generated patches. |
| Two screens favor different values | The original scopes stay separate. The agent sees a conflict on an unfamiliar table. |
| You explicitly change the default from 8px to 10px | The agent can now flag 14px and 8px. Named exceptions survive. Earlier approvals do not count as votes for 10px. |
| You reject a preference on another screen | It stops appearing there. Two distinct rejections pause a rule when they outnumber approvals. |
| A form hint repeats the label | A rendered comparison can recognize the removal. Constraints, shared help, links and errors have separate checks. |

The skill updates its preference rules and the evidence behind them. The installed code and model weights stay fixed. Personal scope across projects requires an explicit choice. Project decisions take precedence.

## What it can inspect

**Source files.** Compare two files, an edit against Git, or changes since the agent last worked on a page. The bundled parser reads JSX and TypeScript, including event handlers, literal classes in `cn()`, named slots and static `cva()` variants. It also handles plain CSS, simple width queries and literal classes in HTML, Vue, Svelte and Astro. Runtime values and nested CSS need a browser check. For eligible CSS changes the agent can generate a Git patch without editing your files.

**Rendered pages.** The agent can check a local page at up to six widths in light and dark mode. It compares saved CSS values to computed styles and checks for overflow, clipped text, broken label references, missing names and low contrast on solid backgrounds. [Open a sample report](https://sqa2022.github.io/self-evolving-frontend/review.html) with two deliberate visual defects and an old spacing value. Screenshots in these reports are opt-in. Side-by-side learning captures use 390 and 1280 CSS pixels.

Browser checks need Playwright, @playwright/test or playwright-core and a Chromium browser. If needed, install them in your app.

```sh
npm install -D playwright
npx playwright install chromium
```

**Local memory.** Ongoing learning is opt-in. Handoffs keep relative paths, selectors and observed styles. Explicit comparison drafts can contain source and screenshots until you keep or discard them. The helper stores data under `~/.self-evolving-frontend` and sends no telemetry. Ask your agent to stop tracking, undo a choice or export reviewed preferences to a standalone `SKILL.md`. Review any private selectors or notes before sharing.

[Command guide and storage details](skills/self-evolving-frontend/references/learning.md)

## What worked in testing

- **One blank page.** Five independent sessions built a working workshop planner. The v0.4 candidate and three other skills cleared all 30 checks and six follow-ups. [Compare the five designs without labels](https://sqa2022.github.io/self-evolving-frontend/workshops.html) or [inspect the task and the original submissions](bench/workshops/README.md).
- **Changing a default.** In a [scripted sequence](bench/sequence.mjs) the v0.3.0 workflow got 4 of 12 cases right. Explicit replacement got 12. The cases share one history and include renamed tables, a page exception and an unrelated value.

- **Real TSX files.** On 31 previously unseen shadcn/ui components with controlled edits, the first run found and checked 25. The six misses are now covered by regression tests. [Files, misses and replay](bench/COMPONENTS.md)
- **Two coding sessions.** An agent built a returns queue and then a saved replies editor. All four skills in the comparison passed the same 40 browser checks. [Tasks, submitted files and results](bench/field/README.md)

### Can it recover a written style guide?

We gave three isolated agent sessions the same task on HTML generated by ESLint, Istanbul and JSDoc. The team had four specific preferences per report. A separate browser script checked computed styles, narrow screens and interactions.

| Information available | ESLint | Istanbul | JSDoc |
| --- | ---: | ---: | ---: |
| Task alone | 0/4 | 0/4 | 0/4 |
| Task and a hand-written AGENTS.md | 4/4 | 4/4 | 4/4 |
| Task and two examples learned by the skill | 4/4 | 4/4 | 4/4 |

The skill matched the explicit guide in this trial. The task-only agent had no access to the intended numbers. These are matches to one team's preferences. They say little about which design people would prefer. [Inspect the task, CSS patches and grading method](bench/README.md).

```sh
git clone https://github.com/sqa2022/self-evolving-frontend.git
cd self-evolving-frontend
npm ci
npm ci --prefix bench --ignore-scripts
npx playwright install chromium
npm run reports
```

The replay generates the reports again and uses the saved agent edits. Run `npm run field` for the service desk tasks and `npm run workshops` to rebuild the gallery. Run `npm run sequence` for the changed default and `npm run sequence -- --legacy` for v0.3.0 with full Git history. Run `npm run demo` to try the site locally, `npm run replay` for a small before-and-after capture, or `npm run check` for the test suite.

[Contributing](CONTRIBUTING.md) · [MIT + NO CLAUDE license](LICENSE) · [Bundled Babel parser and its MIT notice](skills/self-evolving-frontend/scripts/vendor/babel.mjs)
