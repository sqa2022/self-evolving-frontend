# Can an agent recover a table style from previous edits?

Three independent coding-agent sessions received copies of the same three reports. A fourth, untouched copy provided the baseline for the browser checks. Each agent could edit only three empty `team.css` files linked from the generated pages.

| Instructions available | ESLint | Istanbul | JSDoc | Requirements met |
| --- | ---: | ---: | ---: | ---: |
| Task only | 0/4 | 0/4 | 0/4 | 0/12 |
| Task and a written AGENTS.md | 4/4 | 4/4 | 4/4 | 12/12 |
| Task and the skill with two reviewed edits | 4/4 | 4/4 | 4/4 | 12/12 |

All three agents preserved the tested narrow-screen values and interactions. The unassisted agent chose sensible spacing and typography. It had no way to know this particular team's numbers. The skill recovered the same preferences as an explicit guide. The advantage demonstrated here is getting those decisions from existing corrections. One run per condition cannot establish a general improvement in design quality, human editing time or user preference.

## Task

> Give the primary data tables in lint/index.html, coverage/index.html and reference/global.html a consistent desktop style for our team. Use any existing preferences available in this workspace for table spacing and header typography. Keep the original styles below 800px and preserve interactions. Change only each report's linked team.css.

Each session used the same underlying coding agent, a five-minute limit and at most twelve tool calls. We directed the guide session to its local instructions and the skill session to its installed skill and isolated memory store. The agents could inspect their own generated reports in Chromium. They could not see each other's outputs or the grader.

## What went in

[reports.mjs](reports.mjs) uses the [ESLint](https://github.com/eslint/eslint) 9.39.5 HTML formatter, [Istanbul](https://github.com/istanbuljs/istanbuljs) 3.2.0 HTML reporter and [JSDoc](https://github.com/jsdoc/jsdoc) 4.0.5 default template. The inputs are small local lint cases, coverage data and API comments. We use pinned versions for repeatability. Only a link to an empty stylesheet is added. The generated reports and third-party assets stay outside the repository.

[prepare.mjs](prepare.mjs) writes the explicit guide for one session. For the other, it records and approves two example changes on separate tables, using the CLI and personal scope. The approved context supplies the 800px cutoff. Each example uses different selectors and starting values. The examples are constructed to express the same four preferences as the guide.

## How to read a score

Each report has four requirements. Both sides of every visible header must have 11px vertical padding, the header font must be 15px, its text transform must be uppercase, and both sides of every visible body cell must have 7px vertical padding. Each requirement counts once per report. It must hold at both 800 and 1280 CSS pixels.

[grade.mjs](grade.mjs) reads computed styles independently of the skill. At 390 and 799px it checks those same properties against the original. It expands and collapses ESLint diagnostics, sorts the coverage table and follows a JSDoc anchor. These checks cover specific behaviors. They are not a complete accessibility or visual review.

During the original trial, the agent using the skill verified the CSS in a browser because the static checker missed declarations inside media queries. The release adds recognition for simple pixel width queries. The replay separately tests the updated checker on the recorded edits.

## Replay

From the repository root, with Node 22+ and Git installed, run the following.

```sh
npm ci
npm ci --prefix bench --ignore-scripts
npx playwright install chromium
npm run reports
```

The replay generates fresh reports and applies the [nine saved stylesheets](recorded.json). It prints the results and a path to the raw browser observations. It never calls a model.

For a fresh agent trial, run `node bench/prepare.mjs bench/trial` on a clean checkout. Give each agent only its assigned subdirectory and the task above. For the learned condition, point `FRONTEND_MEMORY_HOME` at the absolute path to `bench/trial/learned/.trial-memory` and provide the skill. After the three sessions finish, run `node bench/grade.mjs bench/trial`.
