# Designing the first screen

Use this when a task has little visual direction or the project has no history. Keep the plan short. Start building as soon as you know enough.

## Pick the shape of the page

Ask what a visitor should be able to do after a five-second glance. Put the real material in the first viewport. Choose a composition before adding decoration.

| The visitor needs to | Start with | Spend the detail on |
| --- | --- | --- |
| Compare alternatives | A shared axis, aligned rows or a compact comparison | Differences, units and the decision that follows |
| Read an argument | A title, a strong opening and an unbroken reading column | Type, captions, sources and examples |
| Work through records | A list with a separate working area, or a table with a useful sort | Selection, keyboard movement and recovery |
| Complete a sequence | The current step, a short recap and a clear next action | Reversibility and an accurate preview of the consequence |
| Inspect a visual object | A large, well-framed subject with controls near the work | Scale, crop and direct manipulation |

For an existing product, inspect two nearby views. Preserve their primitives, page width, control rhythm, type scale and language unless the user has asked to change them. For a new product, decide on one distinctive motif drawn from its subject. Let it determine a piece of the layout, such as how sections meet, how an image is framed or how a selection reads. Remove any ornament that could be dropped unchanged into an unrelated product.

## Work with real content

Write the shortest honest heading. Keep nouns from the user's domain. Pair verbs with actual outcomes. Explain a constraint at the decision it affects. Remove captions that repeat a label and generic introductions. Never invent usage numbers, endorsements or customer observations.

Choose a few type sizes and space increments, then name the ones that repeat. Set reading text around 16–18 CSS pixels when the existing product allows it. Check the longest label, numeric alignment, zoom and line lengths. Distinguish supporting information with position and weight before reducing its size. Put focus and selected states on the actual interactive surface. Keep a non-color cue. Prefer one continuous surface when rows belong to one collection.

## Implement the behavior

List the states in which an action is legal. Derive counts, visibility and action availability from one model. Treat filters as a view of that model. Reconcile stored identifiers with current data and handle missing or corrupt state. Reuse DOM nodes where possible. When an action replaces its own control, return focus to the next useful control by stable identity. Use native controls and keep live regions mounted before changes.

## Inspect the result

1. Take an actual screenshot at a wide and a narrow width. First inspect the whole composition. Can the visitor locate the next action, current state and useful content without reading the entire interface?
2. Use `ui review TOPIC --url PATH --widths 320,768,1280` on a trusted fixture. Add both sides of the page's actual breakpoint as needed. Check the reported locators against the running page. Use `--report` only when it is appropriate to save screenshots locally.
3. Try the densest state, the longest content and enlarged text. Check the edge of the screen for cut-off controls and the bottom for content hidden under fixed UI. Check the fallback font and reduced motion.
4. Operate the main path without a mouse, then with touch or a pointer. Check activation, focus after an update, the reverse action and reload. Make one corrective pass for observed problems, then rerun the failing path.

When a preference harms legibility, contradicts a user instruction or removes a necessary state, preserve the working behavior. State the reason briefly. Ask about the scope of the preference only when that decision will affect future work.
