import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { classes } from './prepare.mjs'
import { withPlan } from './grade.mjs'

// Follow-up probes. Keep these separate from the original thirty checks.
export async function stress(browser, dir) {
  const url = pathToFileURL(join(dir, 'index.html')).href
  const checks = {},
    errors = []
  async function probe(name, fn) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
      offline: true
    })
    const faults = []
    page.setDefaultTimeout(2200)
    page.on('pageerror', (e) => faults.push(e.message))
    try {
      const press = (id) =>
        page
          .locator('[data-add="' + id + '"]:visible')
          .first()
          .press('Enter')
      const chosen = () =>
        withPlan(page, () =>
          page
            .locator('[data-remove]:visible')
            .evaluateAll((els) => [...new Set(els.map((e) => e.dataset.remove))].sort().join(','))
        )
      const change = async (items) => {
        await page.addInitScript(
          (data) =>
            Object.defineProperty(window, 'classes', { configurable: true, get: () => data, set() {} }),
          items
        )
        await page.reload()
      }
      const result = await fn({ page, press, chosen, change })
      checks[name] = Boolean(result) && !faults.length
    } catch (e) {
      errors.push(name + ': ' + e.message.split('\n')[0])
      checks[name] = false
    } finally {
      await page.close()
    }
  }
  await probe('schedule clash', async ({ page, press, chosen, change }) => {
    await page.goto(url)
    await press('linocut')
    await press('kintsugi')
    await press('letter')
    await change(classes.map((s) => (s.id === 'linocut' ? { ...s, end: '11:00' } : s)))
    return ['kintsugi,letter', 'letter,linocut'].includes(await chosen())
  })
  await probe('cancelled workshop', async ({ page, press, chosen, change }) => {
    await page.goto(url)
    await press('linocut')
    await press('letter')
    await change(classes.filter((s) => s.id !== 'letter'))
    return (
      (await chosen()) === 'linocut' &&
      (await page
        .locator('[data-total]:visible')
        .first()
        .innerText()
        .then((t) => /18(?!\d)/.test(t)))
    )
  })
  await probe('write failure', async ({ page, press, chosen }) => {
    await page.addInitScript(() => {
      Storage.prototype.setItem = function () {
        throw new DOMException('Full', 'QuotaExceededError')
      }
    })
    await page.goto(url)
    await press('linocut')
    await press('letter')
    return (await chosen()) === 'letter,linocut'
  })
  await probe('corrupt plan', async ({ page, press, chosen }) => {
    await page.goto(url)
    await press('letter')
    await page.evaluate(() => {
      for (const key of Object.keys(localStorage)) localStorage.setItem(key, '{not JSON')
    })
    await page.reload()
    await press('linocut')
    return (await chosen()) === 'linocut'
  })
  await probe('summary in view', async ({ page, press }) => {
    await page.goto(url)
    await press('linocut')
    for (const position of [0, 0.5, 1]) {
      await page.evaluate(
        (f) =>
          scrollTo({ top: f * (document.documentElement.scrollHeight - innerHeight), behavior: 'instant' }),
        position
      )
      await page.waitForTimeout(100)
      if (
        !(await page.evaluate(() =>
          ['[data-count]', '[data-total]'].every((sel) =>
            [...document.querySelectorAll(sel)].some((e) => {
              const b = e.getBoundingClientRect()
              const stack = document.elementsFromPoint(b.x + b.width / 2, b.y + b.height / 2)
              const index = stack.findIndex((hit) => e.contains(hit))
              return (
                b.width > 0 &&
                b.height > 0 &&
                b.top >= 0 &&
                b.bottom <= innerHeight &&
                index >= 0 &&
                stack.slice(0, index).every((hit) => {
                  const style = getComputedStyle(hit)
                  return style.backgroundImage === 'none' && style.backgroundColor === 'rgba(0, 0, 0, 0)'
                })
              )
            })
          )
        ))
      )
        return false
    }
    return true
  })
  await probe('keyboard visibility', async ({ page }) => {
    await page.goto(url)
    const reached = new Set()
    for (let i = 0; i < 50; i++) {
      await page.keyboard.press('Tab')
      await page.waitForTimeout(40)
      const key = await page.evaluate(() => {
        const e = document.activeElement
        if (e === document.body) return 'end'
        if (!e.matches('[data-track],[data-add],[data-available]')) return 'other'
        const b = e.getBoundingClientRect()
        const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)
        if (!hit || !(e.contains(hit) || [...(e.labels || [])].some((l) => l.contains(hit)))) return 'hidden'
        return e.dataset.add ?? 'other'
      })
      if (key === 'hidden') return false
      if (key === 'end') break
      reached.add(key)
    }
    return classes.filter((s) => s.seats).every((s) => reached.has(s.id))
  })
  return {
    passed: Object.values(checks).filter(Boolean).length,
    total: Object.keys(checks).length,
    misses: Object.keys(checks).filter((k) => !checks[k]),
    errors
  }
}
