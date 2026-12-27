import { copyFileSync, mkdtempSync, rmSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch } from '../../skills/self-evolving-frontend/scripts/capture.mjs'
import { prepare } from './prepare.mjs'
import { exercise } from './grade.mjs'
import { stress } from './stress.mjs'
import { gallery } from './gallery.mjs'

const names = {
  pro: 'UI UX Pro Max',
  taste: 'Taste Skill',
  imp: 'Impeccable',
  v03: 'Self-Evolving Frontend v0.3.0',
  v04: 'Self-Evolving Frontend v0.4 candidate'
}
const base = fileURLToPath(new URL('./recorded/', import.meta.url))
const browser = await launch()
const root = mkdtempSync(join(tmpdir(), 'open-yard-'))
try {
  const entries = [],
    results = []
  for (const [id, name] of Object.entries(names)) {
    const dir = join(root, id)
    prepare(dir)
    for (const file of ['index.html', 'styles.css', 'app.js'])
      copyFileSync(join(base, id, file), join(dir, file))
    const a = await exercise(browser, dir, dir),
      b = await stress(browser, dir)
    results.push({
      id,
      original: a.passed + '/' + a.total,
      followup: b.passed + '/' + b.total,
      originalMisses: a.misses.join(', '),
      followupMisses: b.misses.join(', ')
    })
    for (const e of [...a.errors, ...b.errors]) console.error(id, e)
    const unexpected = a.misses.filter((key) => id !== 'v03' || key !== 'reflow 320')
    if (
      a.total !== 30 ||
      b.total !== 6 ||
      unexpected.length ||
      b.misses.length ||
      a.errors.length ||
      b.errors.length
    )
      process.exitCode = 1
    entries.push({ name, dir })
  }
  console.table(results)
  const out = resolve(process.argv.includes('--pages') ? 'dist' : 'out')
  mkdirSync(out, { recursive: true })
  const file = join(out, 'workshops.html')
  gallery(entries, file)
  console.log('Gallery', file)
} finally {
  await browser.close()
  rmSync(root, { recursive: true, force: true })
}
