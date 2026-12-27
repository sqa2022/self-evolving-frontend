import { title, exception } from './engine.mjs'
const escape = (s) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

export function report({ topic, before, after, candidates, warnings }) {
  const shot = (label, data) =>
    `<figure><figcaption>${label}</figcaption><img alt="${label}" src="data:image/png;base64,${escape(data)}"></figure>`
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<title>Review edits · ${escape(topic)}</title>
<style>
*{box-sizing:border-box}body{font:17px/1.5 system-ui;color:#191916;background:#f7f7f4;max-width:1320px;margin:48px auto;padding:0 4%}
h1,h2{font-weight:550;letter-spacing:-.04em}h1{font-size:clamp(34px,5vw,58px);margin-bottom:0}h2{margin-top:48px}article{background:white;margin:12px 0;padding:20px;border:1px solid #ddd}
code{background:#ecece6;padding:3px 6px;overflow-wrap:anywhere}p{max-width:80ch}section{display:grid;gap:20px;grid-template-columns:repeat(2,minmax(0,1fr))}
figure{margin:0}img{display:block;max-width:100%;border:1px solid #ccc;margin-top:10px}figcaption{font-weight:600}small{font-size:15px;color:#4d504b}
@media(max-width:720px){section{grid-template-columns:1fr}}
</style></head><body><main>
<h1>Edits to ${escape(topic)}</h1>
<p>Keep only the changes you would make again. Your agent can save each one by ID.</p>
${candidates
  .map(
    (r) => `<article><strong>${escape(title(r))}</strong>
<p>${escape(exception(r))}</p><small><code>${escape(r.id)}</code> &nbsp; ${escape(r.frames.join(' · '))}</small></article>`
  )
  .join('')}
${warnings.map((t) => '<p>' + escape(t) + '</p>').join('')}
${Object.keys(before)
  .map(
    (key) =>
      `<h2>${escape(key)}</h2><section>${shot('Before', before[key])}${shot('After', after[key])}</section>`
  )
  .join('')}
</main></body></html>`
}
