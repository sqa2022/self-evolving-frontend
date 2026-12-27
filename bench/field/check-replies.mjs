import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { launch } from '../../skills/self-evolving-frontend/scripts/capture.mjs'

async function presentation(page) {
  return page.evaluate(() => {
    const read = (sel, keys) =>
      [...document.querySelectorAll(sel)].map((el) => keys.map((k) => getComputedStyle(el)[k]))
    const fonts = ['fontSize', 'fontWeight']
    const fields = ['padding', 'borderRadius', ...fonts]
    return {
      toggle: read('[role=switch]', fields),
      controls: read('h1, label, input, button:not([role=switch])', fields),
      title: read('h1', fonts),
      label: read('label', ['fontWeight']),
      buttons: read('button:not([role=switch])', ['fontSize', 'borderRadius']),
      input: read('input', ['paddingInline', 'borderRadius'])
    }
  })
}

export async function gradeReplies(root, ids) {
  const browser = await launch()
  const reference = new Map()
  const results = {}
  try {
    for (const id of ['original', ...ids]) {
      const page = await browser.newPage({ reducedMotion: 'reduce' })
      const url = pathToFileURL(join(root, id, 'replies.html')).href
      page.setDefaultTimeout(1700)
      const errors = [],
        tests = {}
      page.on('pageerror', (e) => errors.push(e.message))
      await page.route('**/*', (route) =>
        route.request().url().startsWith('file:') ? route.continue() : route.abort()
      )
      function check(key, value) {
        tests[key] = (tests[key] ?? true) && !!value
      }
      const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
      for (const width of [360, 759, 760, 959, 960, 1280]) {
        await page.setViewportSize({ width, height: 920 })
        await page.goto(url)
        // A previous width saved a long name. Start every independent trial
        // with the same fixture, even when an implementation persists tab state.
        await page.evaluate(() => {
          sessionStorage.clear()
          localStorage.clear()
        })
        await page.reload()
        const sample = await presentation(page)
        if (id === 'original') {
          reference.set(width, sample)
          continue
        }
        const base = reference.get(width)
        check('switch style', same(sample.toggle, base.toggle))
        if (width < 760) check('phone styles', same(sample.controls, base.controls))
        else {
          check('title', same(sample.title, [['28px', '600']]))
          check('label', same(sample.label, [['600']]))
          check('input', same(sample.input, [['10px', '4px']]))
          check(
            'buttons',
            sample.buttons.length === 4 && sample.buttons.every((b) => same(b, ['16px', '5px']))
          )
        }
        const nav = page.locator('nav'),
          form = page.locator('form')
        const a = await nav.boundingBox(),
          b = await form.boundingBox()
        if (width < 960) check('stack', a.y + a.height <= b.y + 1)
        else check('columns', a.x + a.width <= b.x + 1 && a.y + a.height > b.y)
        const list = nav.locator('button'),
          field = page.locator('input')
        const toggle = page.locator('[role=switch]'),
          status = page.locator('output')
        const names = await list.allTextContents()
        const active = async (i) =>
          await list.evaluateAll(
            (els, i) =>
              els.every((e, n) => ['true', 'page'].includes(e.getAttribute('aria-current')) === (n === i)),
            i
          )
        const checked = async () => (await toggle.getAttribute('aria-checked')) === 'true'
        check(
          'first',
          (await field.inputValue()) === 'Return label' && (await checked()) && (await active(0))
        )
        check(
          'order',
          same(
            names.map((s) => s.trim()),
            ['Return label', 'Refund confirmed', 'Replacement sent']
          )
        )
        check('no autofocus', await page.evaluate(() => document.activeElement === document.body))
        await page.evaluate(() => (window.__noReload = true))
        await list.nth(1).press('Enter')
        check(
          'select',
          (await active(1)) &&
            (await field.inputValue()) === 'Refund confirmed' &&
            !(await checked()) &&
            (await field.evaluate((e) => document.activeElement === e))
        )
        await field.fill('  ')
        await field.press('Enter')
        check(
          'blank',
          !(await status.innerText()).includes('Reply saved') &&
            (await list.nth(1).innerText()).trim() === 'Refund confirmed'
        )
        const long = 'JoinedName'.repeat(12)
        await field.fill('  ' + long + '  ')
        await toggle.press('Space')
        await form.locator('button[type=submit]').click()
        check(
          'save',
          (await list.nth(1).textContent()) === long &&
            (await status.innerText()).trim() === 'Reply saved' &&
            (await page.evaluate(() => window.__noReload === true))
        )
        check(
          'fit',
          await page.evaluate(
            () =>
              document.documentElement.scrollWidth <= innerWidth + 1 &&
              [...document.querySelectorAll('nav button')].every(
                (e) => e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1
              )
          )
        )
        await field.fill('Another')
        check('clear', !(await status.innerText()).includes('Reply saved'))
        await toggle.press('Space')
        await toggle.press('Escape')
        check('discard', (await field.inputValue()) === long && (await checked()))
        check('focus', await list.nth(1).evaluate((e) => document.activeElement === e))
        await list.first().click()
        check('exclusive', !(await checked()))
        await list.nth(1).click()
        check('persist', (await checked()) && (await field.inputValue()) === long)
      }
      if (id !== 'original') {
        check('runtime', !errors.length)
        results[id] = {
          passed: Object.values(tests).filter(Boolean).length,
          total: Object.keys(tests).length,
          misses: Object.keys(tests).filter((k) => !tests[k])
        }
      }
      await page.close()
    }
  } finally {
    await browser.close()
  }
  return results
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  console.log(await gradeReplies(process.argv[2], process.argv.slice(3)))
