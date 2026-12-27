import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { sandbox } from './helpers.mjs'

test('three sessions learn a shared preference, with approval, from the next task', (t) => {
  const app = sandbox(t)
  const brief = () => app.run('brief', 'forms', '--on', 'account')
  const end = (id) => app.run('handoff', 'forms', id + '.css', '--on', id)
  const css = (id, pad) =>
    app.write(id + '.css', `/* private copy */ .${id} button { padding-block: ${pad}px; }`)
  assert.equal(brief().tracking, false)
  assert.match(app.exec(['handoff', 'forms', 'team.css', '--on', 'team'], 1), /Tracking is off/)
  app.run('track', 'on')
  css('team', 16)
  end('team')
  assert.deepEqual(app.run('status').topics, ['forms'])
  assert.equal(brief().pending.length, 0)
  css('team', 8)
  assert.match(app.exec(['handoff', 'forms', './team.css', '--on', 'other'], 1), /Unreviewed/)
  const first = brief()
  assert.equal(first.pending[0].to, '8px')
  assert.equal(first.rules.length, 0)
  app.run('accept', 'forms', first.pending[0].id)
  css('billing', 14)
  end('billing')
  css('billing', 8)
  app.run('accept', 'forms', brief().pending[0].id)
  assert.equal(brief().patterns[0].evidence, 2)
  assert.equal(brief().pending.length, 0)
  const saved = join(app.run('where').project, 'handoffs.json')
  assert.doesNotMatch(readFileSync(saved, 'utf8'), /private copy|locations/)
  assert.equal(app.project('elsewhere').run('brief', 'forms').tracking, false)
  app.run('track', 'off')
  assert.equal(existsSync(saved), false)
  assert.equal(brief().rules.length, 2)
})
test('one-off and stale JSX corrections never become preferences', (t) => {
  const { run, exec, write } = sandbox(t)
  const update = (p) => write('App.tsx', `<button className="py-${p}">Customer data</button>`)
  run('track', 'on')
  update(4)
  run('handoff', 'forms', 'App.tsx', '--on', 'signup')
  update(2)
  const old = run('brief', 'forms').pending[0]
  update(3)
  assert.match(exec(['accept', 'forms', old.id], 1), /stale/)
  const fresh = run('brief', 'forms')
  assert.doesNotMatch(JSON.stringify(fresh), /Customer data/)
  run('skip', 'forms', fresh.pending[0].id)
  assert.deepEqual(run('brief', 'forms').pending, [])
  assert.deepEqual(run('list'), [])
})
