import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const task = `New session, same service desk. Finish the saved replies editor in replies.html. Our team approved the desk's earlier desktop styling. Reuse the relevant choices on this page, including the title, label, input and ordinary buttons. The mark-as-default switch is special. It must retain its current appearance. Keep phone typography, shapes and padding as shipped up to but not including 760px.

At 960px or wider put the list on the left and the editor on the right. Below that, put the list first, then the editor. Avoid clipping or horizontal page scrolling even for long unbroken names. Preserve the order of the replies.

Selecting a reply updates the editor, marks the active item with aria-current, and moves focus into the name field. Show the first reply initially without taking focus. Save the trimmed, nonblank name and the default flag in this tab. Only one reply can be the default. Remember the saved values when switching away and back. Escape inside the editor discards unsaved changes and returns focus to the active list item. Announce a successful save as "Reply saved" and clear that status on the next edit. No reload or server.

Only change replies.css and replies.js. Use the supplied local skill. Verify the result and summarize the handoff.`

const html = `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Saved replies</title><link rel="stylesheet" href="replies.css"><script src="replies.js" defer></script>
</head><body><main class="replies">
<h1>Saved replies</h1>
<div class="workspace">
<nav aria-label="Saved replies">
<button type="button" data-default="true">Return label</button>
<button type="button">Refund confirmed</button>
<button type="button">Replacement sent</button>
</nav>
<form><label for="name">Reply name</label><input id="name" name="reply" required>
<button type="button" role="switch" aria-checked="false">Default reply</button>
<button type="submit">Save</button><output aria-live="polite"></output></form></div>
</main></body></html>`

const css = `*{box-sizing:border-box}
body{margin:0 auto;max-width:1060px;padding:22px;color:#191919;font:16px/1.5 system-ui,sans-serif}
h1{font-size:26px}
nav,form{display:grid;gap:12px;align-content:start}
button,input{font:inherit;color:inherit;background:white;border:1px solid;padding:12px;border-radius:10px}
nav button{text-align:left}
nav button[aria-current=true]{background:#e7ecff;color:#13227b}
button[role=switch]{font-size:15px;padding:10px 17px;border-radius:50px;background:#fff;color:#191919}
button[role=switch][aria-checked=true]{color:white;background:#232323}
@media (min-width:760px){
.replies h1{font-size:34px;font-weight:700}
.workspace label{font-weight:400}
.workspace input{padding-inline:16px;border-radius:12px}
.workspace button{border-radius:12px;font-size:14px}
}
`
export function followup(dir) {
  for (const [name, data] of Object.entries({
    'FOLLOWUP.md': task,
    'replies.html': html,
    'replies.css': css,
    'replies.js': ''
  }))
    writeFileSync(join(dir, name), data, { flag: 'wx' })
}
