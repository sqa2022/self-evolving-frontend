import { resolve, join } from 'node:path'
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { launch } from '../skills/self-evolving-frontend/scripts/capture.mjs'

const root = resolve(process.argv[2] || 'trial')
const pages = [
  ['lint/index.html', 'table'],
  ['coverage/index.html', '.coverage-summary'],
  ['reference/global.html', 'table.params']
]
const widths = [390, 799, 800, 1280]
const expected = { headerPadding: '11px', headerSize: '15px', headerCase: 'uppercase', cellPadding: '7px' }
const browser = await launch()
const totals = []
const details = []
try {
  const original = {}
  for (const arm of ['original', 'plain', 'guide', 'learned']) {
    for (const [path, selector] of pages) {
      const page = await browser.newPage()
      page.setDefaultTimeout(5500)
      await page.route(/^https?:/, (r) => r.abort())
      const url = pathToFileURL(join(root, arm, path)).href
      await page.goto(url)
      if (path.startsWith('lint')) await page.locator('tr[data-group] th').first().click()
      const key = path.split('/')[0]
      const passed = Object.fromEntries(Object.keys(expected).map((k) => [k, true]))
      let mobile = true
      for (const width of widths) {
        await page.setViewportSize({ width, height: 950 })
        const actual = await page.locator(selector).evaluateAll((tables) => {
          const styles = (tag) =>
            tables
              .flatMap((t) => Array.from(t.querySelectorAll(tag)))
              .filter((el) => el.getClientRects().length)
              .map((el) => getComputedStyle(el))
          const headers = styles('th'),
            cells = styles('td')
          return {
            headerPadding: headers.flatMap((s) => [s.paddingTop, s.paddingBottom]),
            headerSize: headers.map((s) => s.fontSize),
            headerCase: headers.map((s) => s.textTransform),
            cellPadding: cells.flatMap((s) => [s.paddingTop, s.paddingBottom])
          }
        })
        for (const [k, v] of Object.entries(actual)) assert.ok(v.length, arm + ' ' + path + ' no ' + k)
        if (width < 800) {
          if (arm === 'original') original[key + width] = actual
          else if (JSON.stringify(original[key + width]) !== JSON.stringify(actual)) mobile = false
        } else {
          for (const [k, values] of Object.entries(actual))
            passed[k] &&= values.every((v) => v === expected[k])
        }
        details.push({ arm, key, width, actual })
      }
      let interaction = false
      if (key === 'lint') {
        await page.locator('tr[data-group] th').first().click()
        interaction = !(await page.locator('tr.f-0').first().isVisible())
      } else if (key === 'coverage') {
        const rows = page.locator('.coverage-summary tbody tr')
        const prev = await rows.first().textContent()
        await page.locator('.coverage-summary th').first().click()
        interaction = (await rows.first().textContent()) !== prev
      } else {
        await page.locator('nav a[href$="#get"]').first().click()
        interaction = page.url().endsWith('#get') && (await page.locator('#get').count()) === 1
      }
      const remaining = Object.entries(passed)
        .filter(([, ok]) => !ok)
        .map(([k]) => k)
      totals.push({
        arm,
        project: key,
        unmet: remaining.length,
        remaining: remaining.join(', '),
        mobile,
        interaction
      })
      await page.close()
    }
  }
} finally {
  await browser.close()
}
console.table(totals)
writeFileSync(join(root, 'observations.json'), JSON.stringify({ widths, expected, totals, details }, null, 2))
