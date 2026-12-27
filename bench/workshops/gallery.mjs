import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomInt } from 'node:crypto'

export function gallery(entries, output) {
  const slides = entries.map(({ name, dir }) => {
    const image = (kind) =>
      'data:image/png;base64,' + readFileSync(join(dir, kind + '.png')).toString('base64')
    return { name, desktop: image('desktop'), phone: image('phone') }
  })
  for (let i = slides.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[slides[i], slides[j]] = [slides[j], slides[i]]
  }
  const labels = slides.map((_, i) => String.fromCharCode(65 + i))
  writeFileSync(
    output,
    `<!doctype html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Open Yard · Five workshop planners</title>
<style>
*{box-sizing:border-box}
body{margin:auto;max-width:1650px;padding:clamp(16px,3vw,54px);background:#fff;color:#161616;font:17px/1.45 system-ui,sans-serif}
h1{font:500 clamp(36px,5.2vw,76px)/1.08 Georgia,serif;letter-spacing:-.04em;margin:0 0 14px}
p{margin:0;max-width:68ch}
header,nav,.tabs,footer{display:flex;align-items:center;flex-wrap:wrap;gap:10px}
header,nav{justify-content:space-between}
header{padding-bottom:22px;border-bottom:2px solid}
nav{padding:18px 0}
button{font:inherit;background:white;color:inherit;min-height:46px;padding:8px 16px;border:1px solid #333;cursor:pointer;border-radius:3px}
button[aria-pressed=true]{background:#161616;color:white}
button:hover{box-shadow:0 0 0 1px #111}
button:focus-visible{outline-offset:3px;outline:3px solid #154ac3}
main{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;align-items:start}
main[data-single=true]{display:block}
article{margin:auto;width:100%;max-width:1152px;align-self:start;margin-top:0}
main[data-mode=phone] article{max-width:390px}
main[data-mode=phone]{max-width:900px;margin:auto}
h2{font-size:19px;margin:0 0 12px;line-height:1.5}
img{width:100%;height:auto;display:block;outline:1px solid #ccc}
footer{margin-top:38px;border-top:1px solid;padding-block:24px}
a{color:inherit;text-underline-offset:4px}
@media(max-width:820px){main{grid-template-columns:1fr}nav{gap:16px}.tabs{gap:6px}button{padding:8px 13px}}
</style></head>
<body>
<header><div><h1>Five workshop planners</h1>
<p>One brief for a day of print, clay and fibre workshops. Compare the opening screen on desktop and a three-workshop plan on a phone.</p></div>
<button id="reveal" aria-pressed="false">Show skill names</button></header>
<nav aria-label="Compare">
<div class="tabs" aria-label="Designs" role="group">${labels.map((x) => '<button data-letter="' + x + '">' + x + '</button>').join('')}</div>
<div class="tabs" aria-label="Capture" role="group"><button data-mode="desktop">Desktop · 1152</button><button data-mode="phone">Phone · 390</button></div>
<button id="layout">Compare two</button>
</nav>
<main aria-live="polite"></main>
<footer><a href="#top">Back to designs</a></footer>
<script>
const slides=${JSON.stringify(slides)}, labels=${JSON.stringify(labels)}
let selected=[0], mode=matchMedia('(max-width:700px)').matches?'phone':'desktop', shown=false
const main=document.querySelector('main'), layout=document.getElementById('layout'), reveal=document.getElementById('reveal')
const letters=[...document.querySelectorAll('[data-letter]')], modes=[...document.querySelectorAll('button[data-mode]')]
function draw(){
 main.dataset.single=selected.length===1
 main.dataset.mode=mode
 layout.textContent=selected.length===1?'Compare two':'Show one'
 reveal.textContent=shown?'Hide skill names':'Show skill names'
 reveal.setAttribute('aria-pressed',shown)
 letters.forEach((b,i)=>b.setAttribute('aria-pressed',selected.includes(i)))
 modes.forEach(b=>b.setAttribute('aria-pressed',mode===b.dataset.mode))
 main.replaceChildren(...selected.map(i=>{
  const el=document.createElement('article'), title=document.createElement('h2'), img=document.createElement('img')
  title.textContent='Design '+labels[i]+(shown?' · '+slides[i].name:'')
  img.alt='Workshop planner '+labels[i]+', '+(mode==='phone'?'three workshops selected':'all workshops')
  img.src=slides[i][mode]
  el.append(title,img)
  return el
 }))
}
letters.forEach((b,i)=>b.onclick=()=>{
 if(selected.length===1)selected=[i]
 else if(selected.includes(i))selected.reverse()
 else selected=[selected[0],i]
 draw()
})
modes.forEach(b=>b.onclick=()=>{mode=b.dataset.mode;draw()})
layout.onclick=()=>{selected=selected.length===1?[selected[0],(selected[0]+1)%labels.length]:[selected[0]];draw()}
reveal.onclick=()=>{shown=!shown;draw()}
draw()
</script></body></html>`
  )
}
