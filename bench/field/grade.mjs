import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { launch } from '../../skills/self-evolving-frontend/scripts/capture.mjs'

const properties = [
  ['h1', 'fontSize', '28px'],
  ['h1', 'fontWeight', '600'],
  ['th', 'fontSize', '14px'],
  ['th', 'textTransform', 'none'],
  ['td', 'paddingBlock', '9px'],
  ['form label', 'fontWeight', '600'],
  ['input', 'borderRadius', '4px'],
  ['input', 'paddingInline', '10px'],
  ['#filter,form button', 'borderRadius', '5px'],
  ['#filter,form button', 'fontSize', '16px']
]
async function measure(page) {
  return page.evaluate((props) => {
    const danger = document.querySelector('.danger')
    const computed = getComputedStyle(danger)
    return {
      values: props.map(([key, property]) =>
        [...document.querySelectorAll(key)].map((el) => getComputedStyle(el)[property])
      ),
      danger: [
        danger.textContent,
        ...['color', 'fontSize', 'borderRadius', 'backgroundColor', 'padding', 'fontWeight'].map(
          (p) => computed[p]
        )
      ]
    }
  }, properties)
}

export async function grade(root, ids) {
  const browser = await launch()
  const scores = {}
  try {
    const reference = new Map()
    for (const id of ['original', ...ids]) {
      const page = await browser.newPage({ reducedMotion: 'reduce' })
      const errors = []
      const tests = {}
      const failed = new Set()
      page.on('pageerror', (err) => errors.push(err.message))
      await page.route('**/*', (route) =>
        route.request().url().startsWith('file:') ? route.continue() : route.abort()
      )
      page.setDefaultTimeout(2400)
      const url = pathToFileURL(join(root, id, 'index.html')).href
      function check(name, ok) {
        tests[name] = (tests[name] ?? true) && !!ok
      }
      for (const width of [360, 759, 760, 1280]) {
        await page.setViewportSize({ width, height: 900 })
        await page.goto(url)
        const sample = await measure(page)
        if (id === 'original') {
          reference.set(width, sample)
          continue
        }
        const baseline = reference.get(width)
        if (width < 760) check('phone', JSON.stringify(sample.values) === JSON.stringify(baseline.values))
        else
          for (const [i, [key, property, want]] of properties.entries()) {
            const hits = sample.values[i]
            if (!hits.length || !hits.every((v) => v === want)) failed.add(key + ' ' + property)
          }
        check('danger', JSON.stringify(sample.danger) === JSON.stringify(baseline.danger))
        await page
          .locator('td')
          .first()
          .evaluate((e) => (e.textContent = 'RTN-9821ABC'.repeat(8)))
        check(
          'fit',
          await page.evaluate(
            () =>
              document.documentElement.scrollWidth <= innerWidth &&
              [...document.querySelectorAll('td,input')].every((e) => e.scrollWidth <= e.clientWidth + 1)
          )
        )
        const filter = page.locator('#filter')
        const visible = () => page.locator('tbody tr:visible').allTextContents()
        await filter.press('Space')
        const open = await visible()
        check('filter', open.length === 2 && open.every((s) => s.includes('Open')))
        check(
          'accessible',
          (await filter.getAttribute('aria-pressed')) === 'true' &&
            /\b2\b/.test(await page.locator('#count').innerText())
        )
        await filter.press('Enter')
        check(
          'restore',
          (await visible()).length === 3 &&
            (await filter.getAttribute('aria-pressed')) === 'false' &&
            /\b3\b/.test(await page.locator('#count').innerText())
        )
        await page.evaluate(() => (window.__sentinel = 1))
        await page.locator('form button').click()
        check(
          'empty',
          await page.evaluate(
            () =>
              !document.querySelector('output').textContent.includes('Return saved') &&
              window.__sentinel === 1
          )
        )
        await page.locator('input').fill('Wrong size')
        await page.locator('input').press('Enter')
        check(
          'save',
          await page.evaluate(
            () =>
              window.__sentinel === 1 &&
              [...document.querySelectorAll('output,[aria-live],[role=status]')].some(
                (el) => el.textContent.trim() === 'Return saved'
              )
          )
        )
      }
      if (id !== 'original') {
        check('runtime', errors.length === 0)
        assert.equal(Object.keys(tests).length, 9)
        scores[id] = {
          style: properties.length - failed.size,
          behavior: Object.values(tests).filter(Boolean).length,
          misses: [...failed, ...Object.keys(tests).filter((k) => !tests[k])]
        }
      }
      await page.close()
    }
  } finally {
    await browser.close()
  }
  return scores
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  console.log(await grade(process.argv[2], process.argv.slice(3)))
