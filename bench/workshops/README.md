# Open Yard

[Compare the designs](https://sqa2022.github.io/self-evolving-frontend/workshops.html) · [Full brief and schedule](prepare.mjs) · [Original submissions](recorded)

The brief asks for a day planner for a studio in Leeds. Start from a blank page. Make it feel like a printed programme. It has to work from a local file, handle conflicting sessions and survive a change to the schedule.

| Skill supplied | Original checks | Follow-up checks |
| --- | ---: | ---: |
| [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/6232af2d96dd32274d7fbbac67c3ae3f3fffc71d/.claude/skills/ui-ux-pro-max) | 30/30 | 6/6 |
| [Taste Skill](https://github.com/Leonxlnx/taste-skill/tree/033b4aa63209158a6a8dd90c8a20bc2e782efbca/skills/taste-skill) | 30/30 | 6/6 |
| [Impeccable](https://github.com/pbakaus/impeccable/tree/6e7765487e0753ba4ac7fd9cd8af6b6086e7d78a/.agents/skills/impeccable) | 30/30 | 6/6 |
| [Self-Evolving Frontend v0.3.0](https://github.com/sqa2022/self-evolving-frontend/tree/v0.3.0/skills/self-evolving-frontend) | 29/30 | 6/6 |
| Self-Evolving Frontend v0.4 candidate | 30/30 | 6/6 |

The three reference submissions and the new candidate all cleared the same checks. The v0.3.0 submission missed reflow at 320px with enlarged text and an unusually long title. A single attempt per skill cannot establish a consistent difference in design quality. The gallery hides the labels and shuffles the designs when it is built. It collects no votes.

## Sessions

Each completed submission came from a separate session of the same coding agent. The agent received a fresh directory, the task, the schedule and the supplied skill. Standard limits were seven minutes and 18 tool calls per session. The agents had a local browser and Playwright, no network, no scoring scripts and no other submissions. They were asked to implement the page with original HTML, JS, CSS and inline SVG. The reference versions match the [service desk exercise](../field/README.md). Offline testing covers the supplied instructions and available local helpers. Impeccable's separate engine was unavailable.

The two initial Self-Evolving Frontend sessions ended before delivering any application files. Fresh sessions used the same two skill snapshots. The candidate included the new design guide and visual review command. The release subsequently gained the preview command and further checks on saved edits. The planner task uses no previous edits. Each folder under `recorded/` contains the three submitted files. The replay supplies the same `classes.js` to all five.

## Browser checks

[The original suite](grade.mjs) covers ordering, content, full workshops, filtering, removing a filtered choice, free sessions, time conflicts and adjacent slots, prices, persistence, changes in availability, blocked storage, keyboard activation and focus, a live update, layout and reflow. It uses separate browser contexts. The wide and phone screenshots show different states. The wide image shows the initial catalogue. The phone image shows three selections. These are full-page captures, so a sticky bar can appear partway down an image.

[Six follow-ups](stress.mjs) check two previously valid workshops moving into conflict, a cancelled workshop, a failed storage write, corrupt data, totals in view at three scroll positions and keyboard visibility. These checks were added after the first reference submissions cleared the original tests. They do not change the original scores. Keyboard visibility samples the centre of focused controls. The live-update check inspects DOM content. Neither substitutes for operating the site with a screen reader.

### A grading error

The first grader required removal buttons to be visible even when a plan was collapsed. It also mistook a transparent disclosure button covering the total for an opaque obstruction. The v0.4 submission initially scored 25/30 and 1/6. Inspection showed the total was readable and the plan could be opened. The replay now clicks a visible disclosure associated with the plan, verifies the actual controls, then closes it. It tests the stack of elements above the count and cost for opaque backgrounds. We ran the same corrected grader on all five unchanged submissions.

## Reproduce

Run from a checkout with Node 22 or newer.

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run workshops
```

Open `out/workshops.html`. The gallery embeds screenshots and works offline. Use **Compare two** to pin one design and change the second. Selecting either displayed design swaps the sides. **Show skill names** reveals the labels. The script replays recorded work and makes no model calls. To try a new session, run `node bench/workshops/prepare.mjs PATH` for a new directory, supply the skill there and start with `TASK.md`.

## A separate test for changed preferences

The [sequence replay](../sequence.mjs) runs the actual CLI in a disposable project. A team changes table padding from 14px to 8px, records an exception on finance, then changes the default to 10px on a second screen. The original version records the second edit with `accept`. The current version uses the new, explicit `revise` command. The earlier release had no direct replacement operation. A developer could have removed and rebuilt the old rules manually.

| Expected action | v0.3.0 | Current |
| --- | ---: | ---: |
| Suggest 10px for 14px or 8px on three selectors | 1/6 | 6/6 |
| Recognize 10px on all three | 2/3 | 3/3 |
| Stay silent for the two excluded cases and one unrelated value | 1/3 | 3/3 |

Run `npm run sequence` and `npm run sequence -- --legacy`. The latter reads the v0.3.0 scripts from the local Git history. These twelve observations share a single scripted history. They measure the recommendations made by two workflows. They do not measure human effort or the odds of a coding agent choosing the right scope.
