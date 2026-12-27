import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { sandbox } from '../helpers.mjs'
import { launch } from '../../skills/self-evolving-frontend/scripts/capture.mjs'

test('review marks visible defects, skips uncertain contrast and only keeps screenshots on request', async (t) => {
  const app = sandbox(t)
  app.write(
    'sample.html',
    `<!doctype html><html lang=en><meta charset="utf-8">
 <style>
 body{background:white;color:#111}
 main{display:grid;gap:20px}
 .bad{color:#aaa}
 .label{white-space:nowrap;overflow:hidden}
 .picture{background:linear-gradient(to left,white,red);color:#aaa}
 strong{color:#888;font-size:20px;font-weight:700}
 @media(max-width:400px){.label{width:64px}}
 @media(prefers-color-scheme:dark){.bad{color:#222}}
 </style><main><h1>Contact</h1>
 <p class=bad id=private-subject>Private content</p>
 <strong>Choose an address</strong>
 <p class=picture>Uncertain</p><p class=label>Include my email address</p>
 <button>Continue</button></main>`
  )
  const args = [
    'review',
    'forms',
    '--url',
    'sample.html',
    '--selector',
    'main',
    '--widths',
    '900,320,900',
    '--theme',
    'both'
  ]
  const trial = app.run(...args)
  assert.equal(trial.report, undefined)
  assert.deepEqual(Object.keys(trial.views), ['320/light', '900/light', '320/dark', '900/dark'])
  assert.deepEqual(
    trial.issues.filter((x) => x.kind === 'contrast').map((x) => x.frame),
    ['320/light', '900/light']
  )
  assert.deepEqual(
    trial.issues.filter((x) => x.kind === 'clip').map((x) => x.frame),
    ['320/light', '320/dark']
  )
  for (const view of Object.values(trial.views)) {
    assert.equal(view.skipped, 1)
    assert.equal(view.measured, 5)
    assert.ok(view.gaps.some((g) => g.value === '20px'))
  }
  assert.doesNotMatch(JSON.stringify(trial), /private|uncertain|Choose an address|base64/i)
  const result = app.exec([...args, '--report', '--strict'], 2)
  assert.deepEqual(result.issues, trial.issues)
  const html = readFileSync(result.report, 'utf8')
  assert.doesNotMatch(html, /private-subject|Private content|<script/i)
  const browser = await launch()
  try {
    const page = await browser.newPage()
    await page.goto(pathToFileURL(result.report).href)
    assert.equal(
      await page
        .locator('img')
        .evaluateAll((imgs) => imgs.filter((i) => i.complete && i.naturalWidth > 0).length),
      4
    )
    assert.equal(await page.locator('.pin').count(), 4)
    for (const width of [320, 1180]) {
      await page.setViewportSize({ width, height: 760 })
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.locator('article a').first().click()
      assert.ok(await page.locator('.pin:target').isVisible())
    }
  } finally {
    await browser.close()
  }
  app.run('clear-review', 'forms')
  assert.equal(existsSync(result.report), false)
  assert.match(app.exec(['review', 'forms', '--url', 'sample.html', '--widths', '123,480'], 1), /widths/)
})

test('a report shows previous starting values in the rendered component', (t) => {
  const app = sandbox(t)
  const button = (n) => '.new button{padding-block:' + n + 'px}'
  for (const [from, to] of [
    [14, 8],
    [8, 10]
  ]) {
    app.write('a.css', button(from))
    app.write('b.css', button(to))
    const {
      candidates: [edit]
    } = app.run('learn', 'forms', '--before', 'a.css', 'b.css', '--on', 'settings')
    app.run('keep', 'forms', edit.id, ...(from === 8 ? ['--revise'] : []))
  }
  app.write(
    'buttons.html',
    '<style>body{background:white}button{padding-block:14px}</style><button>Submit</button>'
  )
  const result = app.exec(
    ['review', 'forms', '--url', 'buttons.html', '--widths', '540', '--strict', '--report'],
    2
  )
  assert.equal(result.evidence[0].repeated, 1)
  assert.match(readFileSync(result.report, 'utf8'), /1 repeated/)
})
