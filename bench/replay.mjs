import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'

const here = fileURLToPath(new URL('.', import.meta.url))
const root = join(mkdtempSync(join(tmpdir(), 'frontend-reports-')), 'trial')
function run(file) {
  const child = spawnSync(process.execPath, [join(here, file), root], { cwd: here, stdio: 'inherit' })
  assert.equal(child.status, 0, file + ' failed')
}
run('prepare.mjs')
const choices = JSON.parse(readFileSync(join(here, 'recorded.json'), 'utf8'))
for (const arm of ['plain', 'guide', 'learned']) {
  for (const id of ['coverage', 'lint', 'reference']) {
    writeFileSync(join(root, arm, id, 'team.css'), choices[arm][id])
  }
}
run('grade.mjs')
const { totals } = JSON.parse(readFileSync(join(root, 'observations.json'), 'utf8'))
assert.equal(totals.length, 12)
for (const row of totals) {
  assert.equal(row.unmet, ['original', 'plain'].includes(row.arm) ? 4 : 0)
  assert.ok(row.mobile && row.interaction, JSON.stringify(row))
}
const cwd = join(root, 'learned')
const script = join(here, '../skills/self-evolving-frontend/scripts/ui.mjs')
const cli = spawnSync(
  process.execPath,
  [script, 'check', 'tables', 'lint/team.css', 'coverage/team.css', 'reference/team.css', '--json'],
  { cwd, encoding: 'utf8', env: { ...process.env, FRONTEND_MEMORY_HOME: join(cwd, '.trial-memory') } }
)
assert.equal(cli.status, 0, cli.stderr)
const matches = JSON.parse(cli.stdout).results.flatMap((r) =>
  r.findings.filter((f) => f.kind === 'conditional')
)
assert.equal(matches.length, 12)
console.log('Matched 12 declarations inside the breakpoints. Inspect ' + join(root, 'observations.json'))
