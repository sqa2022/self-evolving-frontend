import { mkdirSync, mkdtempSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const cli = resolve('skills/self-evolving-frontend/scripts/ui.mjs')
const developerEdit = `@media (min-width: 900px) {
  td { padding-block: var(--space-xs); }
  td:not(:first-child), th:not(:first-child) { text-align: right; }
}`

// Replay a recorded edit on a second fixture, including the patch the agent
// produced in the trial. No model is called during this regression test.
export function replay(base) {
  const dir = mkdtempSync(join(base, 'tables-'))
  const env = { ...process.env, FRONTEND_MEMORY_HOME: join(dir, 'memory') }
  function run(args, status = 0) {
    const result = spawnSync(process.execPath, [cli, ...args, '--json'], {
      cwd: dir,
      encoding: 'utf8',
      env,
      timeout: 90000
    })
    assert.equal(result.status, status, result.stderr || String(result.error))
    return JSON.parse(result.stdout)
  }
  for (const file of ['tokens.css', 'suites.html', 'builds.html', 'suites.css', 'builds.css']) {
    copyFileSync(resolve('examples', file), join(dir, file))
  }
  const write = (file, style) => writeFileSync(join(dir, file), style + '\n')
  const table = readFileSync(join(dir, 'suites.css'), 'utf8')
  run(['mark', 'tables', 'suites.css', '--on', 'suites', '--url', 'suites.html', '--selector', 'table'])
  write('suites.css', table + '\n' + developerEdit)
  const { candidates, report } = run(['learn', 'tables', '--diff'])
  assert.equal(candidates.length, 3)
  assert.ok(candidates.every((r) => r.frames.join() === '1280/light'))
  assert.equal(run(['recall', 'tables']).length, 0)
  assert.equal(readFileSync(report, 'utf8').match(/data:image\/png/g)?.length, 4)
  copyFileSync(report, join(dir, 'review.html'))
  run([
    'keep',
    'tables',
    ...candidates.map((r) => r.id),
    '--context',
    'Only from 900px up. Use --space-xs for row padding.'
  ])
  const recalled = run(['recall', 'tables', '--on', 'builds'])
  const check = [
    'check',
    'tables',
    '--on',
    'builds',
    '--url',
    'builds.html',
    '--selector',
    'table',
    '--strict'
  ]
  const before = run(check, 2)
  assert.equal(before.total, 12)
  copyFileSync(resolve('examples/builds.reviewed.css'), join(dir, 'builds.css'))
  const after = run(check)
  assert.equal(after.total, 0)
  assert.equal(
    after.results.reduce((n, item) => n + item.kept, 0),
    12
  )
  run(['export', 'tables', 'team-tables'])
  const results = {
    rules: recalled.map((r) => ({
      target: r.role,
      property: r.property,
      from: r.from,
      to: r.to,
      frames: r.frames
    })),
    repeatedBefore: before.total,
    repeatedAfter: after.total
  }
  write('results.json', JSON.stringify(results, null, 2))
  return { dir, results }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  mkdirSync('out', { recursive: true })
  const { dir, results } = replay(resolve('out'))
  console.table(results.rules)
  console.log('Repeated values in Build history  ' + results.repeatedBefore + ' → ' + results.repeatedAfter)
  console.log('Review the original edit  ' + pathToFileURL(join(dir, 'review.html')).href)
  console.log('Portable skill  ' + join(dir, 'team-tables', 'SKILL.md'))
}
