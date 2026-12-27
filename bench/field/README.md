# Two sessions at a service desk

A developer approved changes to a dispatch page. Can a coding agent carry those decisions to a returns queue and then a saved replies editor? Both tasks include controls that should keep their existing styles.

| Skill supplied | Returns | Saved replies |
| --- | ---: | ---: |
| [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/6232af2d96dd32274d7fbbac67c3ae3f3fffc71d/.claude/skills/ui-ux-pro-max) | 19/19 | 21/21 |
| [Taste Skill](https://github.com/Leonxlnx/taste-skill/tree/033b4aa63209158a6a8dd90c8a20bc2e782efbca/skills/taste-skill) | 19/19 | 21/21 |
| [Impeccable](https://github.com/pbakaus/impeccable/tree/6e7765487e0753ba4ac7fd9cd8af6b6086e7d78a/.agents/skills/impeccable) | 19/19 | 21/21 |
| [Self-Evolving Frontend](https://github.com/sqa2022/self-evolving-frontend/tree/e8460eb418b7d7bba14f3b974f374e72b0040284/skills/self-evolving-frontend) | 19/19 | 21/21 |

All four cleared every check. This is a useful regression suite and a weak way to rank tools. The existing CSS made the intended design fairly clear. We did not measure aesthetic preference, development time, or how many corrections a person would make afterward.

## Procedure

Each row had a separate directory, the same [starter page, change history and request](prepare.mjs), and its own copy of the indicated skill. A fresh session received the [second task](followup.mjs) in the same directory, with access to the same history, the first result and any local memory. That means the source files alone could be enough. The Self-Evolving Frontend session also kept ten approved rules.

We used eight isolated sessions of the same coding agent, one per task per skill. Each received a six-minute limit and up to 16 tool calls. The instruction was to read its local task and skill, use only that project and local dependencies, change the two designated application files, verify the work and give a short handoff. The agents could use Playwright and Edge. They had no access to the scoring scripts. They could neither install software nor access the network. Impeccable's separate engine was unavailable offline. Taste Skill's second session used in-memory browser checks instead of a report-writing command. These are the results of using the bundled instructions in this environment. Hosted services, optional integrations and the full range of design tools are outside the comparison.

## What gets checked

- [Returns](grade.mjs) uses 360, 759, 760 and 1280px. Ten style checks cover headings, row spacing, input styling and ordinary buttons. Nine other checks cover mobile preservation, the destructive control, long references, filtering and pressed state, restoration, validation, save feedback and uncaught page errors.
- [Saved replies](check-replies.mjs) adds 959 and 960px. The 21 checks cover style reuse, the special switch, reflow, list order, initial selection, keyboard focus, validation, trimmed names, save status, long text, Escape, a single default and switching away and back. We inspect browser state and live-region content. We did not listen to a screen reader.
- Each item must hold at every applicable width. During validation, a saved name leaked between widths within the same browser tab. The grader now clears the isolated test tab's storage between widths. All four submissions were rechecked with this fix. The submissions were unchanged.
- After the sessions we added a separate CSS-to-browser check. It compares computed values to the ten applicable stored rules on the returns page and seven on the editor, excluding the two protected controls. The independent graders above still check those controls. This extra step does not contribute to either score.

## Replay

Run from the repository root. Node 22+ and a Chromium browser are required.

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run field
```

This builds the fixtures in a temporary directory, applies the [recorded edits](recorded), runs the browser checks and removes the temporary directory. It needs no model calls and no access to the other projects. The exact prompts are in the two fixture builders. To try a new session, create a fresh directory with `node bench/field/prepare.mjs PATH` and start from `TASK.md`.
