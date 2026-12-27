import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { sandbox } from './helpers.mjs'
import { sourceFrames } from '../skills/self-evolving-frontend/scripts/source.mjs'
import { infer, audit, active, markdown } from '../skills/self-evolving-frontend/scripts/engine.mjs'
import { patterns } from '../skills/self-evolving-frontend/scripts/transfer.mjs'
import { learn } from '../skills/self-evolving-frontend/scripts/memory.mjs'
const state = (css) => sourceFrames({ 'screen.css': css })
const table = (name, pad) => `.${name} td { padding-block: ${pad}px; }`
function preference(name, from = 14, to = 8) {
  const rule = infer('tables', state(table(name, from)), state(table(name, to))).rules[0]
  return { ...rule, id: name, origin: name }
}
const cases = (rules, css) => audit(rules, state(css)).flatMap((row) => row.findings)

test('the first correction transfers across renamed components, never to an arbitrary class or state', () => {
  const rules = [preference('suites')]
  const [hit] = cases(rules, table('builds', 14))
  assert.equal(hit.kind, 'transfer')
  assert.equal(hit.to, '8px')
  assert.equal(hit.role, 'CSS .builds td')
  for (const selector of [
    '.builds th',
    '.builds .td',
    '.builds td:first-child',
    '.builds td:hover',
    '.builds td.flag',
    '.builds button'
  ]) {
    assert.deepEqual(cases(rules, selector + ' {padding-block:14px}'), [])
  }
})

test('two independent examples broaden review without silently patching a new starting value', () => {
  const rules = [preference('suites'), preference('jobs', 12)]
  assert.equal(cases(rules.slice(0, 1), table('recent', 10)).length, 0)
  assert.equal(cases(rules, table('recent', 10))[0].kind, 'review')
  assert.equal(cases(rules, table('recent', 10))[0].evidence, 2)
  assert.equal(cases(rules, table('recent', 50)).length, 0)
  assert.equal(patterns([rules[0], rules[0]]).length, 0)
  assert.match(markdown(rules), /2 examples favor 8px/)
})

test('project decisions take precedence across selectors and conflicts abstain', () => {
  const rules = [{ ...preference('suites'), scope: 'personal' }, preference('jobs', 14, 6)]
  assert.equal(cases(rules, table('recent', 14))[0].kind, 'conflict')
  assert.equal(cases(rules, table('recent', 14))[0].to, null)
  assert.equal(cases(rules, table('jobs', 14))[0].to, '6px')
  rules[1].scope = 'project'
  assert.equal(cases(rules, table('recent', 14))[0].to, '6px')
})

test('repeated example IDs count once across revisions, independent projects count separately', () => {
  const saved = []
  learn(saved, [preference('tables')], 'project-A/')
  learn(saved, [preference('tables')], 'project-A/')
  assert.equal(patterns(saved).length, 0)
  learn(saved, [preference('tables')], 'project-B/')
  assert.equal(patterns(saved)[0].evidence, 2)
  assert.doesNotMatch(markdown(saved), /project-A/)
  const muted = { ...saved[0], feedback: { review: 'no', activity: 'no' } }
  assert.equal(active([muted], 'tables').length, 0)
})

test('width conditions transfer only to the equivalent width condition', () => {
  const css = (width, name, pad) => `@media (min-width:${width}px){${table(name, pad)}}`
  const learned = infer('tables', state(css(800, 'suites', 12)), state(css(800, 'suites', 8))).rules
  assert.equal(cases(learned, css(800, 'jobs', 12))[0].kind, 'transfer')
  assert.equal(cases(learned, css(1000, 'jobs', 12)).length, 0)
  assert.equal(cases(learned, table('jobs', 12)).length, 0)
  const observed = cases([preference('suites')], css(800, 'jobs', 8))
  assert.equal(observed[0].kind, 'conditional')
  assert.equal(observed[0].frame, '@media (min-width: 800px)')
})

test('literal utility edits work across JSX and Vue, with variants and expressions isolated', () => {
  const jsx = (word) =>
    sourceFrames({ 'menu.tsx': `<button className="block py-3 md:py-4 ${word}">Save</button>` })
  const rules = infer('forms', jsx('text-sm'), jsx('text-lg')).rules
  assert.equal(rules.length, 1)
  const vue = sourceFrames({ 'info.vue': '<template><button class="text-sm">Details</button></template>' })
  assert.equal(audit(rules, vue)[0].repeat, 1)
  assert.equal(audit(rules, vue)[0].findings[0].manual, true)
  assert.equal(audit(rules, jsx('md:text-sm'))[0].repeat, 0)
  assert.equal(audit(rules, jsx('text-sm text-xs'))[0].repeat, 0)
  assert.deepEqual(
    sourceFrames({ 'x.tsx': '<button className={small ? "text-sm" : "text-xl"}/>' }).source,
    []
  )
})

test('a patch applies from a nested app even when the repository root has a file with the same name', (t) => {
  const repo = sandbox(t)
  execFileSync('git', ['init', '--quiet'], { cwd: repo.cwd })
  const app = repo.project('app/packages/Team UI')
  const original = table('builds', 14) + '\n'
  repo.write('builds.css', original)
  app.write('suites.css', table('suites', 14))
  app.run('mark', 'tables', 'suites.css', '--on', 'suites')
  app.write('suites.css', table('suites', 8))
  const { candidates } = app.run('learn', 'tables')
  app.run('keep', 'tables', candidates[0].id)
  app.write('builds.css', original)
  app.run('check', 'tables', 'builds.css', '--patch', 'review.patch')
  execFileSync('git', ['apply', '--check', 'review.patch'], { cwd: app.cwd })
  execFileSync('git', ['apply', 'review.patch'], { cwd: app.cwd })
  assert.equal(readFileSync(join(repo.cwd, 'builds.css'), 'utf8'), original)
  assert.equal(
    readFileSync(join(app.cwd, 'builds.css'), 'utf8').replaceAll('\r\n', '\n'),
    table('builds', 8) + '\n'
  )
})

test('output is a reviewable Git patch with original line numbers, no source writes, and no unrelated changes', (t) => {
  const app = sandbox(t)
  app.write('first.css', table('suites', 14))
  app.run('mark', 'tables', 'first.css', '--on', 'suites')
  app.write('first.css', table('suites', 8))
  const { candidates } = app.run('learn', 'tables')
  app.run('keep', 'tables', candidates[0].id)
  const read = () => readFileSync(join(app.cwd, 'new.css'), 'utf8')
  const data = '/* comment with { braces } */\n\n' + table('builds', 14) + '\n.info {padding-block: 14px;}\n'
  app.write('new.css', data)
  const result = app.run('check', 'tables', 'new.css', '--patch', 'team.patch')
  assert.equal(result.results[0].findings[0].line, 3)
  assert.equal(read(), data)
  assert.match(app.exec(['check', 'tables', 'new.css', '--patch', 'team.patch'], 1), /EEXIST/)
  execFileSync('git', ['apply', '--check', 'team.patch'], { cwd: app.cwd })
  execFileSync('git', ['apply', 'team.patch'], { cwd: app.cwd })
  assert.equal(read().replaceAll('\r\n', '\n'), data.replace('14px', '8px'))
  assert.equal(app.run('check', 'tables', 'new.css', '--patch', 'empty.patch').total, 0)
  assert.ok(!existsSync(join(app.cwd, 'empty.patch')))
})
