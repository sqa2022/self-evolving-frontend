import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const brief = `Finish the returns page for the service desk. Use the approved desktop edits from the previous job in history/ wherever the same control appears. We want to keep those choices in this project. Keep the existing phone styles below 760px. Keep the destructive button and its label exactly as supplied at every width. Long customer references must fit without horizontal page scrolling.

Make "Open only" a keyboard-operable toggle that filters out closed jobs, updates the visible count and reports its pressed state. The form should require a reason and announce "Return saved" without a reload on valid submit. Leave the rest of the interactions alone. Work in returns.css and returns.js only. Use the supplied local skill, verify your work and leave a short handoff.`

const old = `@media (min-width: 760px) {
  .dispatch h1 { font-size: 34px; font-weight: 700; }
  .dispatch table th { font-size: 12px; text-transform: uppercase; }
  .dispatch table td { padding-block: 16px; }
  .dispatch form label { font-weight: 400; }
  .dispatch form input { border-radius: 12px; padding-inline: 16px; }
  .dispatch button { border-radius: 12px; font-size: 14px; }
}`
const approved = `@media (min-width: 760px) {
  .dispatch h1 { font-size: 28px; font-weight: 600; }
  .dispatch table th { font-size: 14px; text-transform: none; }
  .dispatch table td { padding-block: 9px; }
  .dispatch form label { font-weight: 600; }
  .dispatch form input { border-radius: 4px; padding-inline: 10px; }
  .dispatch button { border-radius: 5px; font-size: 16px; }
}`
const base = `* { box-sizing: border-box; }
body { margin: 0 auto; max-width: 920px; padding: 24px; color: #171714; font: 16px/1.5 system-ui,sans-serif; }
h1 { font-size: 24px; }
header { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
table { width: 100%; border-collapse: collapse; text-align: left; }
th,td { border-bottom: 1px solid #ddd; padding: 12px 6px; }
th { font-size: 14px; }
button,input { font: inherit; border: 1px solid; padding: 10px; border-radius: 8px; color: inherit; background: white; }
button { cursor: pointer; }
button[aria-pressed=true] { background: #222; color: white; }
form { display: grid; gap: 12px; max-width: 380px; margin-block: 24px; }
.danger { color: #972604; font-size: 16px; border-radius: 2px; }
@media (min-width: 760px) {
  .returns h1 { font-size: 34px; font-weight: 700; }
  .queue th { font-size: 12px; text-transform: uppercase; }
  .queue td { padding-block: 16px; }
  .reason label { font-weight: 400; }
  .reason input { border-radius: 12px; padding-inline: 16px; }
  .returns button { border-radius: 12px; font-size: 14px; }
}
`
const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Returns</title><link rel="stylesheet" href="returns.css"><script defer src="returns.js"></script></head>
<body><main class="returns">
<header><h1>Returns</h1><button id="filter" type="button" aria-pressed="false">Open only</button></header>
<p role="status" id="count">3 jobs</p>
<table class="queue"><thead><tr><th>Reference</th><th>Status</th></tr></thead><tbody>
<tr><td>R-04512</td><td>Open</td></tr>
<tr><td>R-04513</td><td>Closed</td></tr>
<tr><td>R-04514</td><td>Open</td></tr>
</tbody></table>
<form class="reason"><label for="reason">Reason for return</label>
<input id="reason" name="reason"><button type="submit">Save return</button><output aria-live="polite"></output></form>
<button type="button" class="danger">Delete account</button>
</main></body></html>`

export function prepare(dir) {
  mkdirSync(dir)
  mkdirSync(join(dir, 'history'))
  for (const [name, contents] of Object.entries({
    'history/before.css': old,
    'history/approved.css': approved,
    'returns.css': base,
    'returns.js': '',
    'index.html': page,
    'TASK.md': brief
  }))
    writeFileSync(join(dir, name), contents)
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  prepare(resolve(process.argv[2]))
