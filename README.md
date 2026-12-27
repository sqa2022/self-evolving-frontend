# Self-Evolving Frontend

**An Agent Skill that learns from the UI edits you make between tasks.**

You trim the padding in a table from 14px to 8px. The next time you ask your coding agent for a report, it picks up the edit and asks if that spacing should apply to other tables. Once you say yes, it checks the new report against the same rule, even if the class names have changed.

[**Try it in your browser**](https://sqa2022.github.io/self-evolving-frontend/) &nbsp; · &nbsp; [Install as a Codex plugin](#installation-options) &nbsp; · &nbsp; [Offline demo](https://github.com/sqa2022/self-evolving-frontend/releases/latest/download/demo.html) &nbsp; · &nbsp; [Read the skill](skills/self-evolving-frontend/SKILL.md) &nbsp; · &nbsp; [Three-project trial](bench/README.md)

```sh
npx skills add sqa2022/self-evolving-frontend --agent codex
```

[![Change the typography and poster ink on a festival home page. See the program inherit the edits and review the ticket page.](docs/studio.gif)](https://sqa2022.github.io/self-evolving-frontend/)

Change the poster ink again on the program page. The ticket page will keep the shared choices and leave the disputed color alone. The demo uses the same rule engine as the installed skill and runs entirely in your browser.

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

Explicitly invoke the skill if the agent does not select it. The skill runs during a task. There is no file watcher, account or separate model API.

## What the agent learns

| Evidence | What happens on the next task |
| --- | --- |
| One approved change from 14px to 8px in `.suites td` | `.builds td` starting at 14px is flagged with the file and line. |
| Two screens independently favor 8px | A nearby starting value can prompt a review. The helper leaves it out of generated patches. |
| Two screens favor different values | The original scopes stay separate. The agent sees a conflict on an unfamiliar table. |
| You reject a preference on another screen | It stops appearing there. Two distinct rejections pause a rule when they outnumber approvals. |
| A form hint repeats the label | A rendered comparison can recognize the removal. Constraints, shared help, links and errors have separate checks. |

The skill updates its preference rules and the evidence behind them. The installed code and model weights stay fixed. Personal scope across projects requires an explicit choice. Project decisions take precedence.

## What it can inspect

**Source files.** Compare CSS, simple pixel-width media queries and literal utility classes on native tags in JSX, TSX, Vue, HTML, Svelte and Astro. Dynamic class expressions and nested CSS need a browser check or a reviewed instruction. For eligible CSS changes the agent can generate a Git patch without editing your files.

**Rendered pages.** Use a trusted local fixture and a stable selector. Playwright captures the same component at 390 and 1280 CSS pixels with light or dark mode. A local HTML review shows both versions. The adapter uses Playwright, @playwright/test or playwright-core from your project and a Chromium browser. If needed, install them in that project.

```sh
npm install -D playwright
npx playwright install chromium
```

**Local memory.** Ongoing learning is opt-in. Handoffs keep relative paths, selectors and observed styles. Explicit comparison drafts can contain source and screenshots until you keep or discard them. The helper stores data under `~/.self-evolving-frontend` and sends no telemetry. Ask your agent to stop tracking, undo a choice or export reviewed preferences to a standalone `SKILL.md`. Review any private selectors or notes before sharing.

[Command guide and storage details](skills/self-evolving-frontend/references/learning.md)

## How well does it transfer?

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

The replay generates the reports again and uses the saved agent edits. Run `npm run demo` to try the site locally, `npm run replay` for a small before-and-after capture, or `npm run check` for the test suite.

[Contributing](CONTRIBUTING.md) · [MIT + NO CLAUDE license](LICENSE)
