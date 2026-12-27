import test from 'node:test'
import assert from 'node:assert/strict'
import { sandbox } from './helpers.mjs'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { revise } from '../skills/self-evolving-frontend/scripts/memory.mjs'
import { resolvePreference } from '../skills/self-evolving-frontend/scripts/transfer.mjs'
import { active } from '../skills/self-evolving-frontend/scripts/engine.mjs'

function sequence(app) {
  const css = (name, n) => '.' + name + ' td{padding-block:' + n + 'px}'
  const edit = (n) => app.write('jobs.css', css('jobs', n))
  const pending = () => app.run('brief', 'tables', '--on', 'inbox').pending
  const next = (n) => {
    app.write('new.css', css('inbox', n))
    return app.run('check', 'tables', 'new.css', '--on', 'inbox')
  }
  app.run('track', 'on')
  edit(14)
  app.run('finish', 'tables', 'jobs.css', '--on', 'jobs')
  edit(8)
  app.run('accept', 'tables', pending()[0].id)
  return { edit, pending, next }
}
test('a confirmed project default updates every previous starting point and supports undo', (t) => {
  const app = sandbox(t)
  const { edit, pending, next } = sequence(app)
  const first = app.run('list')[0]
  app.run('feedback', first.id, 'no', '--on', 'special')
  app.run('feedback', first.id, 'yes', '--on', 'archive')
  edit(10)
  const [candidate] = pending()
  assert.equal(candidate.from, '8px')
  assert.equal(candidate.replaces[0].id, first.id)
  assert.equal(next(14).results[0].findings[0].to, '8px')
  app.run('revise', 'tables', candidate.id)
  assert.deepEqual(pending(), [])
  for (const start of [14, 8]) assert.equal(next(start).results[0].findings[0].to, '10px')
  assert.equal(next(10).results[0].kept, 1)
  assert.deepEqual(app.run('recall', 'tables', '--on', 'special'), [])
  const rule = app.run('list')[0]
  assert.deepEqual(rule.feedback, { special: 'no' })
  assert.equal(rule.seen.length, 1)
  edit(6)
  app.run('revise', 'tables', pending()[0].id)
  for (const start of [14, 8, 10]) assert.equal(next(start).results[0].findings[0].to, '6px')
  app.run('undo')
  assert.equal(next(14).results[0].findings[0].to, '10px')
  app.run('undo')
  assert.equal(next(14).results[0].findings[0].to, '8px')
})
test('stale and unrelated edits cannot revise an old choice', (t) => {
  const app = sandbox(t)
  const { edit, pending, next } = sequence(app)
  edit(10)
  const id = pending()[0].id
  edit(9)
  assert.match(app.exec(['revise', 'tables', id], 1), /stale/)
  assert.equal(next(14).results[0].findings[0].to, '8px')
  app.write('before.css', '.billing td{padding-block:12px}')
  app.write('after.css', '.billing td{padding-block:9px}')
  const info = app.run('learn', 'tables', '--before', 'before.css', 'after.css', '--on', 'billing')
  assert.match(app.exec(['keep', 'tables', info.candidates[0].id, '--revise'], 1), /unambiguous/)
  assert.equal(app.run('list')[0].to, '8px')
})
test('revisions preserve untouched breakpoints and withhold contradictory advice', () => {
  const role = 'CSS .jobs td'
  const base = {
    topic: 'tables',
    role,
    property: 'padding-block',
    from: '14px',
    to: '8px',
    frames: ['390/light', '1280/light'],
    origin: 'jobs',
    id: 'a'
  }
  const proposed = { ...base, from: '8px', to: '10px', frames: ['1280/light'], id: 'b', origin: 'inbox' }
  const mixed = [structuredClone(base), { ...base, role: 'CSS .orders td', id: 'c', to: '12px' }]
  assert.throws(() => revise(mixed, [proposed]), /unambiguous/)
  const rules = [structuredClone(base)]
  revise(rules, [proposed])
  const match = (frame) =>
    resolvePreference(rules, { role, styles: { 'padding-block': '14px' } }, base.property, frame)
  assert.equal(match('390/light').rule.to, '8px')
  assert.equal(match('1280/light').rule.to, '10px')
})

test('preview shows how a pending edit would affect current files without changing any store', (t) => {
  const app = sandbox(t)
  const { edit, pending } = sequence(app)
  for (const screen of ['new', 'exception', 'aligned']) {
    app.write(screen + '.css', '.' + screen + ' td{padding-block:14px}')
    app.run('handoff', 'tables', screen + '.css', '--on', screen)
  }
  app.write('aligned.css', '.aligned td{padding-block:10px}')
  app.run('feedback', app.run('list')[0].id, 'no', '--on', 'exception')
  edit(10)
  const id = pending().find((c) => c.origin === 'jobs').id
  const dir = app.run('where').project
  const snapshot = () => ['rules.json', 'handoffs.json'].map((file) => readFileSync(join(dir, file), 'utf8'))
  const before = snapshot()
  const result = app.run('preview', 'tables', id, '--revise')
  assert.deepEqual(
    result.screens.map((s) => s.screen),
    ['new', 'exception', 'aligned']
  )
  const [next, exception, aligned] = result.screens
  assert.equal(next.before.findings[0].to, '8px')
  assert.equal(next.after.findings[0].to, '10px')
  assert.equal(aligned.after.matched, 1)
  assert.equal(exception.changed, false)
  assert.deepEqual(exception.after.findings, [])
  assert.deepEqual(snapshot(), before)
  app.run('revise', 'tables', id)
  assert.match(app.exec(['preview', 'tables', id], 1), /stale/)
})

test('source drafts can be previewed against a second screen before the first rule is saved', (t) => {
  const app = sandbox(t)
  app.run('track', 'on')
  app.write('base.css', '.jobs td{padding-block:14px}')
  app.write('updated.css', '.jobs td{padding-block:8px}')
  app.write('inbox.css', '.inbox td{padding-block:14px}')
  app.run('finish', 'tables', 'inbox.css', '--on', 'inbox')
  const draft = app.run('learn', 'tables', '--before', 'base.css', 'updated.css', '--on', 'jobs')
  const id = draft.candidates[0].id
  const [screen] = app.run('preview', 'tables', id).screens
  assert.equal(screen.before.findings.length, 0)
  assert.equal(screen.after.findings[0].to, '8px')
  assert.equal(app.run('list').length, 0)
  app.run('keep', 'tables', id)
  assert.equal(app.run('list').length, 1)
})

test('a stale source draft cannot be previewed or saved, and can be refreshed', (t) => {
  const app = sandbox(t)
  app.write('a.css', '.jobs td{padding-block:14px}')
  app.write('b.css', '.jobs td{padding-block:8px}')
  const id = app.run('learn', 'tables', '--before', 'a.css', 'b.css', '--on', 'jobs').candidates[0].id
  app.write('b.css', '.jobs td{padding-block:9px}')
  for (const cmd of ['preview', 'keep'])
    assert.match(app.exec([cmd, 'tables', id], 1), /changed after review/)
  assert.deepEqual(app.run('list'), [])
  const edit = app.run('learn', 'tables').candidates[0]
  app.run('keep', 'tables', edit.id)
  assert.equal(app.run('list')[0].to, '9px')
})

test('a rejected revised value also masks older personal advice for its original starting value', () => {
  const common = {
    topic: 'tables',
    role: 'CSS .jobs td',
    property: 'padding-block',
    from: '14px',
    frames: ['source']
  }
  const personal = { ...common, scope: 'personal', to: '6px' }
  const project = {
    ...common,
    scope: 'project',
    from: '8px',
    previous: ['14px'],
    to: '10px',
    feedback: { finance: 'no' }
  }
  assert.deepEqual(active([personal, project], 'tables', 'finance'), [])
  assert.equal(active([personal, project], 'tables', 'jobs')[0].to, '10px')
})
