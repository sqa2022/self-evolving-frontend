import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { launch } from '../skills/self-evolving-frontend/scripts/capture.mjs'

// A deliberately faulty copy. Never use the contributor's app or real memory.
const root = mkdtempSync(join(tmpdir(), 'builds-example-'))
try {
  const cli = resolve('skills/self-evolving-frontend/scripts/ui.mjs')
  const ui = (...args) =>
    JSON.parse(
      execFileSync(process.execPath, [cli, ...args, '--json'], {
        cwd: root,
        env: { ...process.env, FRONTEND_MEMORY_HOME: join(root, 'private') }
      })
    )
  for (const file of ['builds.html', 'tokens.css']) copyFileSync(join('examples', file), join(root, file))
  for (const padding of [14, 8]) {
    writeFileSync(
      join(root, padding + '.css'),
      '@media (min-width: 900px) { td { padding-block: ' + padding + 'px } }'
    )
  }
  const { candidates } = ui('learn', 'builds', '--before', '14.css', '8.css', '--on', 'suites')
  ui('keep', 'builds', candidates[0].id)
  writeFileSync(
    join(root, 'builds.css'),
    `
   body { background: white; color: #171717 }
   td { padding-block: 14px }
   p { color: #999 }
   @media(max-width: 425px) { p { max-width: 170px; white-space: nowrap; overflow: hidden } }
 `
  )
  const report = ui(
    'review',
    'builds',
    '--url',
    'builds.html',
    '--selector',
    'main',
    '--widths',
    '390,1024',
    '--report'
  )
  assert.equal(report.total, 6)
  assert.equal(report.issues.filter((i) => i.kind === 'contrast').length, 2)
  assert.equal(report.issues.filter((i) => i.kind === 'clip').length, 1)
  const out = process.argv.includes('--pages') ? 'dist' : 'out'
  const browser = await launch()
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, offline: true })
    page.setDefaultTimeout(4000)
    await page.goto(pathToFileURL(report.report).href)
    for (const marker of await page.locator('.pin').all()) {
      const href = await marker.getAttribute('href')
      await marker.locator('b').click()
      assert.equal(new URL(page.url()).hash, href)
      assert.equal(await page.locator('article:target').count(), 1)
    }
  } finally {
    await browser.close()
  }
  mkdirSync(out, { recursive: true })
  copyFileSync(report.report, join(out, 'review.html'))
  console.log('Review example', resolve(out, 'review.html'))
} finally {
  rmSync(root, { recursive: true, force: true })
}
