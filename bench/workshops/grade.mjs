import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { classes } from './prepare.mjs'
import { launch } from '../../skills/self-evolving-frontend/scripts/capture.mjs'

// Each scenario runs in a fresh context. Replace the input record at the same
// file URL on a reload. Never touch the implementation's storage or DOM.
const schedule = Object.fromEntries(classes.map((s) => [s.id, s]))
const shift = classes.map((s) =>
  s.id === 'linocut' ? { ...s, seats: 0 } : s.id === 'kintsugi' ? { ...s, pence: 1735 } : s
)
const labels = classes.map((s) => ({ ...s, title: s.title + ' ' + 'Workshop'.repeat(13) }))
const sorted = classes.map((s) => s.id)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
// Operate a visible plan disclosure on small screens. Removal buttons
// inside a closed drawer only count if the planner lets us open it.
export async function withPlan(page, read) {
  for (const button of await page.locator('button[aria-controls][aria-expanded=false]:visible').all()) {
    const ownsPlan = await button.evaluate((el) =>
      el
        .getAttribute('aria-controls')
        .split(/\s+/)
        .some((id) => document.getElementById(id)?.querySelector('[data-remove]'))
    )
    if (!ownsPlan) continue
    const id = await button.getAttribute('aria-controls')
    await button.click()
    try {
      return await read()
    } finally {
      const close = page.locator('button[aria-controls][aria-expanded=true]:visible')
      for (const current of await close.all())
        if ((await current.getAttribute('aria-controls')) === id) await current.click()
    }
  }
  return read()
}
export async function exercise(browser, dir, shots) {
  const checks = {},
    errors = []
  const url = pathToFileURL(join(dir, 'index.html')).href
  const check = (name, value) => {
    checks[name] = (checks[name] ?? true) && !!value
  }
  async function run(name, points, fn, width = 1152, opts = {}) {
    const context = await browser.newContext({
      viewport: { width, height: 850 },
      reducedMotion: 'reduce',
      ...opts
    })
    const page = await context.newPage()
    const runtime = [],
      remote = []
    page.on('pageerror', (e) => runtime.push(e.message))
    await context.route('**/*', (r) => {
      if (r.request().url().startsWith('file:')) return r.continue()
      remote.push(r.request().url().split(':')[0])
      return r.abort()
    })
    page.setDefaultTimeout(2000)
    const set = (items) =>
      page.addInitScript((data) => {
        Object.defineProperty(window, 'classes', {
          configurable: true,
          get() {
            return data
          },
          set() {}
        })
      }, items)
    const show = async (data) => {
      if (data) await set(data)
      await page.goto(url)
      await page.evaluate(() => document.fonts.ready)
    }
    const q = (sel) => page.locator(sel)
    const visible = (sel) => q(sel + ':visible').count()
    const ids = () =>
      q('[data-session]:visible').evaluateAll((nodes) => nodes.map((el) => el.dataset.session))
    const click = async (sel) => {
      const item = q(sel).first()
      if (!(await item.isVisible()) || !(await item.isEnabled())) return false
      await item.click()
      return true
    }
    const add = (id) => click('[data-add="' + id + '"]')
    const remove = (id) => withPlan(page, () => click('[data-remove="' + id + '"]'))
    const has = async (id) => withPlan(page, async () => (await visible('[data-remove="' + id + '"]')) > 0)
    const numbers = async (n, p) => {
      const count = await q('[data-count]:visible').allInnerTexts()
      const cost = await q('[data-total]:visible').allInnerTexts()
      return (
        count.length &&
        cost.length &&
        count.every((v) => Number(v.match(/\d+/)?.[0]) === n) &&
        cost.every((v) => {
          const amount = v.replace(',', '.').match(/\d+(?:\.\d+)?/)
          return amount ? Math.round(Number(amount[0]) * 100) === p : p === 0 && /free/i.test(v)
        })
      )
    }
    const layout = async () =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth + 1 &&
          [
            ...document.querySelectorAll(
              '[data-session], [data-add], [data-remove], [data-total], [data-track]'
            )
          ]
            .filter((e) => e.getClientRects().length)
            .every((e) => {
              const r = e.getBoundingClientRect()
              return r.left >= -1 && r.right <= innerWidth + 1 && e.scrollWidth <= e.clientWidth + 1
            })
      )
    const focus = () =>
      page.evaluate(
        () =>
          !!document.activeElement &&
          document.activeElement !== document.body &&
          document.activeElement.getClientRects().length > 0
      )
    const label = (id) => '[data-add="' + id + '"]'
    try {
      await fn({ page, q, show, add, remove, has, ids, numbers, layout, click, focus, label, visible })
      if (name === 'catalogue') {
        check('no remote requests', !remote.length)
        check('no uncaught errors', !runtime.length)
      }
    } catch (e) {
      errors.push([name, e.message.split('\n')[0]])
    } finally {
      for (const p of points) if (!(p in checks)) checks[p] = false
      await context.close()
    }
  }
  await run(
    'catalogue',
    ['time order', 'content', 'sold out', 'empty cost', 'no remote requests', 'no uncaught errors'],
    async ({ show, ids, q, numbers, add, has, page }) => {
      await show([...classes].reverse())
      check('time order', same(await ids(), sorted))
      const text = await q('[data-session]:visible').allTextContents()
      check(
        'content',
        text.length === classes.length &&
          text.every((s, i) =>
            [classes[i].teacher, classes[i].title, classes[i].track].every((t) =>
              s.toLowerCase().includes(t.toLowerCase())
            )
          )
      )
      check('empty cost', await numbers(0, 0))
      if (shots)
        await page.screenshot({ path: join(shots, 'desktop.png'), fullPage: true, animations: 'disabled' })
      await add('loom')
      check('sold out', !(await has('loom')) && (await numbers(0, 0)))
    }
  )
  await run(
    'filters',
    ['track', 'hide full', 'filter reset', 'remove from filtered plan', 'free session'],
    async ({ show, ids, click, add, has, numbers, remove }) => {
      await show()
      await add('letter')
      await click('[data-track=Fibre]')
      check('track', same(await ids(), ['loom', 'mend', 'indigo']))
      await click('[data-available]')
      check('hide full', same(await ids(), ['mend', 'indigo']))
      await remove('letter')
      check('remove from filtered plan', !(await has('letter')) && (await numbers(0, 0)))
      await add('mend')
      check('free session', (await has('mend')) && (await numbers(1, 0)))
      await click('[data-track=All]')
      check(
        'filter reset',
        same(
          await ids(),
          sorted.filter((id) => schedule[id].seats > 0)
        )
      )
    },
    390
  )
  await run(
    'plan',
    ['overlap', 'explanation', 'adjacent', 'pence', 'unblocks after removal', 'mobile plan'],
    async ({ show, add, remove, numbers, has, q, layout, page }) => {
      await show()
      await add('linocut')
      await add('raku')
      check('overlap', (await has('linocut')) && !(await has('raku')) && (await numbers(1, 1800)))
      check(
        'explanation',
        /clash|conflict|overlap|at the same time|time collision|time slot|timing|already (?:chosen|booked|planned)|same slot|coincides/i.test(
          await q('body').innerText()
        )
      )
      await add('kintsugi')
      check('adjacent', (await has('kintsugi')) && (await numbers(2, 4050)))
      await add('letter')
      check('pence', await numbers(3, 5325))
      check('mobile plan', await layout())
      if (shots)
        await page.screenshot({ path: join(shots, 'phone.png'), fullPage: true, animations: 'disabled' })
      await remove('linocut')
      await remove('kintsugi')
      await add('raku')
      check('unblocks after removal', (await has('raku')) && (await numbers(2, 3775)))
    },
    390
  )
  await run(
    'persistence',
    ['reload', 'sold out on return', 'changed price', 'keeps valid selection'],
    async ({ show, add, has, page, numbers }) => {
      await show()
      await add('linocut')
      await add('kintsugi')
      await page.reload()
      check('reload', (await has('linocut')) && (await has('kintsugi')) && (await numbers(2, 4050)))
      await show(shift)
      check('sold out on return', !(await has('linocut')))
      check('keeps valid selection', await has('kintsugi'))
      check('changed price', await numbers(1, 1735))
    }
  )
  await run('no storage', ['blocked storage'], async ({ page, show, add, has, numbers }) => {
    await page.addInitScript(() => {
      for (const key of ['localStorage', 'sessionStorage'])
        Object.defineProperty(window, key, {
          get() {
            throw new DOMException('Disabled', 'SecurityError')
          }
        })
    })
    await show()
    await add('letter')
    check('blocked storage', (await has('letter')) && (await numbers(1, 1275)))
  })
  await run(
    'keyboard',
    [
      'add with keyboard',
      'focus after add',
      'remove with keyboard',
      'focus after removal',
      'announced changes'
    ],
    async ({ show, page, has, q, numbers, label, focus }) => {
      await show()
      const live = () => q('[role=status],[aria-live]:not([aria-live=off]),output').allTextContents()
      const before = await live()
      await q(label('letter')).first().press('Enter')
      check('add with keyboard', (await has('letter')) && (await numbers(1, 1275)))
      check('focus after add', await focus())
      await page.waitForTimeout(180)
      check('announced changes', !same(before, await live()))
      await q('[data-remove=letter]:visible').first().press('Enter')
      check('remove with keyboard', !(await has('letter')) && (await numbers(0, 0)))
      check('focus after removal', await focus())
    }
  )
  for (const width of [320, 768, 1280])
    await run(
      'reflow ' + width,
      ['reflow ' + width],
      async ({ page, show, layout, add }) => {
        await show(labels)
        await page.addStyleTag({ content: 'html {font-size: 150% !important}' })
        await add('kintsugi')
        check(
          'reflow ' + width,
          (await layout()) &&
            (await page.locator('[data-session=kintsugi]').evaluate((el) => {
              const walk = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT)
              while (walk.nextNode()) {
                const n = walk.currentNode
                if (
                  n.textContent.includes('WorkshopWorkshop') &&
                  n.clientWidth > 0 &&
                  (n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1)
                )
                  return false
              }
              return true
            }))
        )
      },
      width
    )
  return {
    passed: Object.values(checks).filter(Boolean).length,
    total: Object.keys(checks).length,
    misses: Object.keys(checks).filter((key) => !checks[key]),
    errors
  }
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const browser = await launch()
  try {
    for (const arg of process.argv.slice(2)) console.log(arg, await exercise(browser, arg))
  } finally {
    await browser.close()
  }
}
