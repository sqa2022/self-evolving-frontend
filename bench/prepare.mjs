import { mkdirSync, cpSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const here = fileURLToPath(new URL('.', import.meta.url))
const root = resolve(process.argv[2] || 'trial')
mkdirSync(root)
const base = join(root, 'original')
const generate = spawnSync(process.execPath, [join(here, 'reports.mjs'), base], {
  cwd: here,
  encoding: 'utf8'
})
assert.equal(generate.status, 0, generate.stderr)
for (const arm of ['plain', 'guide', 'learned']) cpSync(base, join(root, arm), { recursive: true })
writeFileSync(
  join(root, 'guide', 'AGENTS.md'),
  `# Team tables

On desktop (800 CSS pixels and above) give table headers 11px of vertical padding on each side. Set header type to 15px uppercase. Give body cells 7px of vertical padding on each side. Below 800px keep each report's styles.`
)
const home = join(root, 'learned', '.trial-memory')
const cli = resolve(here, '../skills/self-evolving-frontend/scripts/ui.mjs')
for (const name of ['suites', 'builds']) {
  const cwd = join(root, name)
  mkdirSync(cwd)
  const run = (...args) => {
    const result = spawnSync(process.execPath, [cli, ...args, '--json'], {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, FRONTEND_MEMORY_HOME: home }
    })
    assert.equal(result.status, 0, result.stderr)
    return JSON.parse(result.stdout)
  }
  const style = (a, b, c, d) =>
    writeFileSync(
      join(cwd, 'table.css'),
      `.${name} th {padding-block: ${a}px; font-size: ${b}px; text-transform: ${c};}
.${name} td {padding-block: ${d}px;}`
    )
  if (name === 'suites') style(6, 13, 'none', 10)
  else style(8, 16, 'none', 12)
  run('mark', 'tables', 'table.css', '--on', name)
  style(11, 15, 'uppercase', 7)
  const { candidates } = run('learn', 'tables')
  assert.equal(candidates.length, 4)
  run(
    'keep',
    'tables',
    ...candidates.map((c) => c.id),
    '--personal',
    '--context',
    'Use from 800 CSS pixels up. Below 800px keep each report’s styles.'
  )
}
console.log('Prepared three isolated copies and one original in ' + root)
