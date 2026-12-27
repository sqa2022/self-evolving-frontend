import test from 'node:test'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { replay } from '../../tools/replay.mjs'
import { launch } from '../../skills/self-evolving-frontend/scripts/capture.mjs'

test('replay the reviewed transfer, including both sides of the actual breakpoint', async (t) => {
  const { dir } = replay(tmpdir())
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const browser = await launch()
  try {
    const page = await browser.newPage()
    for (const file of ['suites.html', 'builds.html']) {
      await page.goto(pathToFileURL(join(dir, file)).href)
      for (const width of [390, 899, 900, 1280]) {
        await page.setViewportSize({ width, height: 900 })
        const compact = width >= 900
        const styles = await page
          .locator('td,th')
          .evaluateAll((nodes) =>
            nodes.map((el) => [getComputedStyle(el).paddingBlock, getComputedStyle(el).textAlign])
          )
        assert.equal(styles.length, 9)
        for (const [i, [space, align]] of styles.entries()) {
          assert.equal(align, i % 3 === 0 || !compact ? 'left' : 'right')
          if (i >= 3) assert.equal(space, compact ? '6px' : '14px')
        }
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      }
    }
  } finally {
    await browser.close()
  }
})
