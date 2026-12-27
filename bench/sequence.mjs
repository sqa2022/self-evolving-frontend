import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, dirname, join } from 'node:path'

const legacy = process.argv.includes('--legacy')
const root = mkdtempSync(join(tmpdir(), 'preference-history-'))
const scripts = 'skills/self-evolving-frontend/scripts'
const version = 'de7e8a2fb7bf4b7de6e81e8e64437c3ed71a4bec'
function previousVersion() {
  const files = execFileSync('git', ['ls-tree', '-r', '--name-only', version, '--', scripts], {
    encoding: 'utf8'
  })
    .trim()
    .split('\n')
  for (const file of files) {
    const output = join(root, file)
    mkdirSync(dirname(output), { recursive: true })
    writeFileSync(output, execFileSync('git', ['show', version + ':' + file], { maxBuffer: 4e6 }))
  }
  return join(root, scripts, 'ui.mjs')
}

try {
  const cli = legacy ? previousVersion() : resolve(scripts, 'ui.mjs')
  const env = { ...process.env, FRONTEND_MEMORY_HOME: join(root, 'local') }
  const ui = (...args) =>
    JSON.parse(execFileSync(process.execPath, [cli, ...args, '--json'], { cwd: root, encoding: 'utf8', env }))
  const css = (screen, n) => '.' + screen + ' td { padding-block: ' + n + 'px }'
  const rows = []
  const screen = (selector, start, expected, name = selector) => {
    writeFileSync(join(root, 'sample.css'), css(selector, start))
    const { results } = ui('check', 'tables', 'sample.css', '--on', name)
    const findings = results.flatMap((r) => r.findings)
    const recommendations = findings.map((f) => (['transfer', 'exact'].includes(f.kind) ? f.to : f.kind))
    if (results.some((r) => r.kept)) recommendations.push('matched')
    const actual = recommendations.join(', ') || 'silent'
    rows.push({ screen: name, selector, start: start + 'px', expected, actual, pass: actual === expected })
  }
  // Both releases receive the same handoffs, same changes and same scope decisions.
  ui('track', 'on')
  function teach(selector, from, to, verb) {
    const file = selector + '.css'
    writeFileSync(join(root, file), css(selector, from))
    ui('handoff', 'tables', file, '--on', selector)
    writeFileSync(join(root, file), css(selector, to))
    const { pending } = ui('brief', 'tables', '--on', 'orders')
    if (pending.length !== 1 || pending[0].to !== to + 'px') throw Error('Unexpected pending edits')
    ui(verb, 'tables', pending[0].id)
  }
  teach('jobs', 14, 8, 'accept')
  ui('feedback', ui('list')[0].id, 'no', '--on', 'finance')
  teach('history', 8, 10, legacy ? 'accept' : 'revise')
  for (const selector of ['jobs', 'history', 'orders']) {
    for (const start of [14, 8, 10]) screen(selector, start, start === 10 ? 'matched' : '10px')
  }
  screen('payments', 14, 'silent', 'finance')
  screen('payments', 8, 'silent', 'finance')
  screen('orders', 32, 'silent')
  console.table(rows)
  const passed = rows.filter((r) => r.pass).length
  console.log(legacy ? 'v0.3.0, accept' : 'Current, revise', passed + '/' + rows.length)
  if (!legacy && passed !== rows.length) process.exitCode = 1
} finally {
  rmSync(root, { force: true, recursive: true })
}
