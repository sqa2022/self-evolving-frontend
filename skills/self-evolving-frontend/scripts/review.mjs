const esc = (v) =>
  String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export function widthsFor(value = '390,768,1280') {
  const list = value.split(',')
  if (list.length > 6 || list.some((x) => !/^\d{3,4}$/.test(x) || Number(x) < 280 || Number(x) > 2560))
    throw Error('Choose up to six comma-separated widths between 280 and 2560.')
  return [...new Set(list.map(Number))].sort((a, b) => a - b)
}
export function reviewPage({ topic, summary, images, issues, results, evidence }) {
  const entries = Object.entries(summary)
  const heading = (topic[0].toUpperCase() + topic.slice(1)).replaceAll('-', ' ')
  const percent = (n) => Math.max(0, Math.min(98, n * 100)).toFixed(2) + '%'
  const values = (items) => items.map(({ value }) => esc(value)).join(' · ') || '—'
  const sections = entries
    .map(([key, view], i) => {
      const found = issues.filter((issue) => issue.frame === key)
      const applicable = evidence.filter((e) => e.frame === key)
      const repeated = applicable.reduce((sum, row) => sum + row.repeated, 0)
      const measure = applicable.length
        ? '<h3>Preferences</h3>' +
          applicable
            .map((e) => {
              const rule = results[e.index].rule
              return `<article><strong>${esc(rule.property)} · ${esc(rule.to)}</strong><br>${e.matched} matched · ${e.repeated} repeated · ${e.other} other<br>${esc(rule.role)} by ${esc(e.via)}</article>`
            })
            .join('')
        : ''
      const offset = (x, y, j) => {
        const overlap = found.slice(0, j).filter((f) => f.x === x && f.y === y).length
        return (x > view.width / 2 ? -1 : 1) * overlap * 30
      }
      const markers = found
        .map(({ x, y, w, h }, j) =>
          x === undefined
            ? ''
            : `<a class="pin" id="mark-${i}-${j}" href="#item-${i}-${j}" style="left:${percent(x / view.width)};top:${percent(y / view.height)};width:${percent(w / view.width)};height:${percent(h / view.height)}" aria-label="Read finding ${j + 1}"><b style="transform:translateX(${offset(x, y, j)}px)">${j + 1}</b></a>`
        )
        .join('')
      return `<section id="view-${i}"><h2>${esc(key.replace('/', 'px · '))}</h2>
   <div class="spread"><div class="notes">
   <h3>${found.length ? found.length + (found.length === 1 ? ' visual finding' : ' visual findings') : 'No visual issues flagged'}</h3>
   ${repeated ? `<p>${repeated} old ${repeated === 1 ? 'value remains' : 'values remain'}. Check the saved preferences below.</p>` : ''}
   ${found.map(({ kind, message, locator }, j) => `<article id="item-${i}-${j}"><strong>${j + 1}. ${esc(kind)}</strong>${locator ? ` <a href="#mark-${i}-${j}">Locate</a>` : ''}<p>${esc(message)}</p>${locator ? `<code>${esc(locator)}</code>` : ''}</article>`).join('')}
   ${measure}<h3>Styles in use</h3>
   <dl><dt>Text sizes</dt><dd>${values(view.fonts)}</dd>
   <dt>Ink</dt><dd>${view.inks.map(({ value }) => `<span class="swatch"><i style="background:${/^#[a-f0-9]{6}$/.test(value) ? value : '#fff'}"></i>${esc(value)}</span>`).join(' ') || '—'}</dd>
   <dt>Row gaps</dt><dd>${values(view.gaps)}</dd></dl>
   <p>Contrast measured on ${view.measured} text elements. Skipped ${view.skipped} uncertain pairs.${view.limited ? ' Scan limit reached.' : ''}</p>
   </div>
   <figure style="max-width:${view.width}px"><img src="data:image/png;base64,${images[key]}" alt="Local preview at ${esc(key)}">${markers}</figure></div>
   <a href="#top">Back to widths</a></section>`
    })
    .join('')
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
 <title>${esc(heading)} review</title>
 <style>
 *{box-sizing:border-box}body{overflow-wrap:anywhere;margin:auto;max-width:1500px;padding:4vw;color:#141414;background:#fff;font:17px/1.48 system-ui,sans-serif}
 a{color:inherit;text-underline-offset:4px}nav{display:flex;gap:24px;flex-wrap:wrap}h1{font:normal clamp(42px,6vw,78px)/1.1 Georgia,serif;letter-spacing:-.04em;margin:0}
 h2{font-size:30px;margin-top:0}h3{font-size:20px}p{max-width:72ch}section{margin-top:42px;border-top:2px solid;padding-top:20px}
 .spread{display:grid;grid-template-columns:minmax(270px,32%) 1fr;gap:4vw;align-items:start;margin:0 0 30px}
 article{border-top:1px solid #aaa;padding:14px 0}article p{margin:6px 0}article:target{background:#fff1ac}code{overflow-wrap:anywhere;font-size:15px}
 dt{font-weight:600}dd{margin:4px 0 16px}figure{position:relative;width:100%;margin:0 auto;outline:1px solid #bbb}img{width:100%;display:block}
 .swatch{display:inline-flex;align-items:center;gap:5px}i{width:1em;height:1em;outline:1px solid;border-radius:50%}
 .pin{position:absolute;pointer-events:none;outline:2px solid #ac3900;text-decoration:none;min-height:3px;min-width:3px;scroll-margin:90px}
 .pin b{position:absolute;pointer-events:auto;left:-6px;top:-24px;min-width:26px;text-align:center;background:#ac3900;color:white;font-size:16px;border-radius:4px}
 .pin:target,.pin:hover{z-index:5;outline:4px solid black;background:#ffda4c55}
 @media(max-width:760px){.spread{grid-template-columns:1fr}.notes{order:2}nav{gap:14px}}
 </style></head><body id="top"><h1>${esc(heading)} review</h1>
 <p>${issues.length} visual ${issues.length === 1 ? 'finding' : 'findings'} across ${entries.length} ${entries.length === 1 ? 'view' : 'views'}. Inspect the marked elements in the running page. Check focus, interaction states and text over images separately.</p>
 <nav>${entries.map(([key], i) => `<a href="#view-${i}">${esc(key.replace('/', 'px · '))}</a>`).join('')}</nav>${sections}</body></html>`
}
