import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import { launch } from '../../skills/self-evolving-frontend/scripts/capture.mjs'
import { observe } from '../../skills/self-evolving-frontend/scripts/observe.mjs'

let browser
before(async () => {
  browser = await launch()
})
after(async () => {
  await browser?.close()
})

async function open(t, width = 1366) {
  const page = await browser.newPage({ viewport: { width, height: 864 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push(req.url())
  })
  t.after(async () => {
    await page.close()
    assert.deepEqual(errors, [])
  })
  page.setDefaultTimeout(5000)
  await page.goto(pathToFileURL('dist/index.html').href)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  await click('Tables')
  const css = (el, prop) =>
    page
      .locator(el)
      .first()
      .evaluate((node, prop) => getComputedStyle(node)[prop], prop)
  return { page, button, click, css }
}

test('an arbitrary drag transfers to a different table and exports only selected rules', async (t) => {
  const { page, click, css } = await open(t)
  await page.locator('input[type=range]').fill('11')
  await click('Sentence case')
  await click('Align right')
  await click('Original')
  assert.equal(await css('td', 'paddingBlock'), '15px')
  await click('Edited')
  await click('Try on test runs')
  assert.equal(await page.locator('h2').first().innerText(), 'Test runs')
  const adapted = (await css('td', 'paddingBlock')) === '11px' ? 'A' : 'B'
  await click('Version ' + (adapted === 'A' ? 'B' : 'A'))
  assert.equal(await css('td', 'paddingBlock'), '15px')
  await click('Version ' + adapted)
  assert.equal(await css('td', 'paddingBlock'), '11px')
  assert.equal(await css('th', 'textTransform'), 'none')
  assert.equal(await css('th:last-child', 'textAlign'), 'right')
  assert.equal(await css('td:last-child', 'textAlign'), 'right')
  assert.equal(await css('th:first-child', 'textAlign'), 'left')
  await click('Keep version ' + adapted)
  assert.equal(await page.getByRole('checkbox').count(), 4)
  await page.getByRole('checkbox', { name: /padding-block/ }).uncheck()
  assert.equal(await css('td', 'paddingBlock'), '15px')
  await click('View SKILL.md')
  const download = page.waitForEvent('download')
  await click('Download SKILL.md')
  const result = await download
  const file = readFileSync(await result.path(), 'utf8')
  assert.equal(result.suggestedFilename(), 'SKILL.md')
  assert.match(file, /numeric cell/)
  assert.doesNotMatch(file, /padding-block|editor\.js|Compiler/)
  await page.keyboard.press('Escape')
  assert.equal(await page.getByRole('dialog').count(), 0)
})

test('the new form preserves meaningful help, labels and keyboard focus', async (t) => {
  const { page, click, css } = await open(t)
  await click('Forms')
  await click('Use example edits')
  await click('Try on deployments')
  const adapted = (await page.locator('.field p').count()) === 1 ? 'A' : 'B'
  await click('Keep version ' + adapted)
  assert.equal(await page.locator('.field p').count(), 1)
  assert.match(await page.locator('.field p').innerText(), /existing preview links/)
  assert.equal(await css('.field input', 'borderRadius'), '3px')
  assert.equal(await css('.field label', 'fontWeight'), '600')
  const first = page.getByRole('textbox', { name: 'Project name' })
  await first.fill('docs')
  assert.equal(await first.getAttribute('aria-describedby'), null)
  await page.keyboard.press('Tab')
  assert.ok(
    await page.getByRole('textbox', { name: 'Build command' }).evaluate((el) => el === document.activeElement)
  )
  await page.getByRole('checkbox', { name: /Omit hints/ }).uncheck()
  assert.equal(await page.locator('.field p').count(), 3)
  assert.equal(
    await page
      .locator('[aria-describedby]')
      .evaluateAll((els) => els.every((el) => document.getElementById(el.getAttribute('aria-describedby')))),
    true
  )
})

test('width changes do not erase edits and neither does not save a preference', async (t) => {
  const { page, click, css } = await open(t)
  await click('Align right')
  await click('Phone')
  await click('Try on test runs')
  const a = await css('td:last-child', 'textAlign')
  await click('Version B')
  assert.notEqual(await css('td:last-child', 'textAlign'), a)
  await click('Neither')
  assert.equal(await page.getByRole('checkbox').count(), 0)
  assert.equal(await page.getByText('View SKILL.md').count(), 0)
})

test('the offline demo fits narrow and wide viewports', async (t) => {
  const { page, click } = await open(t)
  for (const width of [320, 375, 390, 768, 801, 924, 1080, 1280, 1920]) {
    await page.setViewportSize({ width, height: 820 })
    for (const tab of ['Website', 'Tables', 'Forms', 'Your code']) {
      await click(tab)
      const sizes = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth
      ])
      assert.ok(sizes[0] <= sizes[1], tab + ' overflow at ' + width + 'px')
      if (tab === 'Website')
        assert.ok(await page.locator('.festival').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
    }
  }
})

test('three pages share only consistent decisions and preserve ticket interactions', async (t) => {
  const { page, click, css } = await open(t)
  await click('Website')
  await click('Plan your visit')
  await click('Close')
  await click('Serif')
  await click('Rose')
  await click('Pill')
  await click('Try on program')
  assert.equal(await css('.program h1', 'fontFamily'), 'Georgia')
  await click('Saturday')
  assert.ok(await page.getByText('Making a zine').isVisible())
  await click('Lime')
  await click('Try on tickets')
  assert.equal(await css('.passes figure', 'backgroundColor'), 'rgb(255, 88, 46)')
  assert.equal(await page.getByRole('checkbox').count(), 2)
  assert.equal(await css('.passes h1', 'fontFamily'), 'Georgia')
  await click('Add pass')
  await click('Original')
  assert.equal(await css('.passes h1', 'fontFamily'), 'Arial')
  await click('With edits')
  assert.equal(await page.getByLabel('Pass count').innerText(), '2')
  await page.getByRole('checkbox', { name: /Display type/ }).uncheck()
  await click('View SKILL.md')
  const text = await page.locator('pre').innerText()
  assert.match(text, /2 examples favor 40px/)
  assert.doesNotMatch(text, /Georgia|background-color/)
})

test('a revised default updates the preview and exported skill, and can be undone', async (t) => {
  const { page, click, css } = await open(t, 390)
  await click('Website')
  await click('Rose')
  await click('Try on program')
  await click('Lime')
  await click('Try on tickets')
  await click('Use Lime as default')
  assert.equal(await css('.passes figure', 'backgroundColor'), 'rgb(214, 234, 80)')
  await click('View SKILL.md')
  assert.match(await page.locator('pre').innerText(), /#ff582e or #f6b9d2 → #d6ea50/)
  await page.keyboard.press('Escape')
  await click('Undo new default')
  assert.equal(await css('.passes figure', 'backgroundColor'), 'rgb(255, 88, 46)')
  assert.equal(await page.getByRole('checkbox').count(), 0)
  await click('Program')
  await click('Rose')
  await click('Try on tickets')
  assert.equal(await page.locator('.exception').count(), 0)
  assert.equal(await page.getByRole('checkbox').count(), 1)
})

test('the code playground checks the third component without running pasted JSX', async (t) => {
  const { page, click } = await open(t, 390)
  await click('Your code')
  assert.equal(await page.getByRole('checkbox').count(), 2)
  assert.match(await page.locator('.proposals').innerText(), /py-4 → py-2/)
  await page.getByRole('checkbox', { name: /rounded/ }).uncheck()
  await page
    .getByLabel('Next component React')
    .fill('throw Error("Do not run");\n<button onClick={f} className="py-4 rounded-xl"/>')
  assert.match(await page.locator('.proposals').innerText(), /line 2/)
  assert.doesNotMatch(await page.locator('.proposals').innerText(), /rounded/)
  await page.getByLabel('Next component React').fill('<button disabled={busy} className="py-2"/>')
  assert.match(await page.locator('.proposals').innerText(), /already matches/)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await click('View SKILL.md')
  assert.doesNotMatch(await page.locator('pre').innerText(), /rounded|onClick|Send invite|disabled/)
})

test('pasted CSS stays inert and exports only selected declarations', async (t) => {
  const { page, click } = await open(t)
  await click('Your code')
  await click('CSS')
  await click('Clear all')
  const snippet = '.thing { background:url(https://example.invalid/example); gap:4px; padding:18px }'
  await page.getByLabel('Before CSS').fill(snippet)
  await page.getByLabel('After CSS').fill(snippet.replace('4px', '8px').replace('18px', '12px'))
  assert.equal(await page.getByRole('checkbox').count(), 2)
  await page.getByRole('checkbox', { name: /padding/ }).uncheck()
  await click('View SKILL.md')
  const output = await page.locator('pre').innerText()
  assert.match(output, /4px → 8px/)
  assert.doesNotMatch(output, /18px|background|example.invalid/)
})

test('numeric IDs stay distinct from quantities', async (t) => {
  const { page } = await open(t)
  await page.setContent(
    '<table><thead><tr><th>Job ID</th><th>Duration</th></tr></thead><tbody><tr><td>18203</td><td>34s</td></tr></tbody></table>'
  )
  const items = await page.locator('table').evaluate(observe)
  assert.deepEqual(
    items.filter((item) => 'numeric' in item).map((item) => item.numeric),
    [false, true, false, true]
  )
})

test('descriptions with constraints, validation, shared ownership or links stay out of suggestions', async (t) => {
  const { page } = await open(t)
  await page.setContent(`<main>
    <input aria-label="Branch" aria-describedby="h"><p id="h">Enter your branch.</p>
    <input aria-label="Days" aria-describedby="d"><p id="d">Enter 30 days.</p>
    <input aria-label="Job" aria-describedby="s"><input aria-label="Job" aria-describedby="s"><p id="s">Job</p>
    <input aria-label="Token" aria-invalid="true" aria-describedby="v"><p id="v">Token</p>
    <input aria-label="Link" aria-describedby="l"><p id="l"><a href="#">Link</a></p>
    <input aria-label="Email" aria-describedby="m"><p id="m">A link will be sent here.</p>
    <input type="password" value="private-value">
  </main>`)
  const items = await page.locator('main').evaluate(observe)
  assert.deepEqual(
    items.map((item) => item.help),
    ['echo', ...Array(6).fill('detail')]
  )
  assert.doesNotMatch(JSON.stringify(items), /private-value|Branch|Email|Job|Token/)
})
