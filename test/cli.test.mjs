import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { sandbox } from './helpers.mjs'

function draft(app) {
  app.write('style.css', '.data td { padding: 15px; text-align: left; }')
  app.run('mark', 'tables', 'style.css', '--on', 'bundles')
  app.write('style.css', '.data td { padding: 7px; text-align: right; }')
  return app.run('learn', 'tables')
}

test('a standalone skill copy works without a package tree', (t) => {
  const { path, project } = sandbox(t)
  const copy = join(path, 'installed skill')
  cpSync('skills/self-evolving-frontend', copy, { recursive: true })
  const app = project('folder with spaces', join(copy, 'scripts', 'ui.mjs'))
  const { candidates, report } = draft(app)
  assert.equal(candidates.length, 2)
  assert.equal(app.run('recall', 'tables').length, 0)
  assert.ok(existsSync(report))
  assert.deepEqual(app.run('status').drafts, ['tables'])
  assert.match(app.exec(['keep', 'tables', candidates[0].id, 'bogus'], 1), /Unknown ID/)
  assert.deepEqual(app.run('list'), [])
  app.run('keep', 'tables', candidates[0].id, '--context', 'Only at 900px and up.')
  assert.ok(!existsSync(report))
  assert.deepEqual(app.run('status'), { topics: ['tables'], drafts: [] })
  assert.equal(app.run('recall', 'tables')[0].to, '7px')
  assert.equal(app.run('recall', 'tables').length, 1)
  assert.equal(project('other').run('recall', 'tables').length, 0)
  assert.equal(app.run('check', 'tables', 'style.css', '--strict').total, 0)
  app.write('new.css', '.data td {padding: 15px}')
  assert.equal(app.exec(['check', 'tables', 'new.css', '--strict'], 2).total, 1)
  const { file } = app.run('export', 'tables', 'team-tables')
  assert.match(readFileSync(file, 'utf8'), /name: team-tables/)
  assert.match(readFileSync(file, 'utf8'), /Only at 900px and up/)
  assert.match(app.exec(['export', 'tables', 'team-tables'], 1), /EEXIST/)
})

test('personal sharing is opt-in and feedback can be corrected or undone', (t) => {
  const app = sandbox(t)
  const [{ id }] = draft(app).candidates
  app.run('keep', 'tables', id, '--personal')
  const teammate = app.project('other')
  assert.equal(teammate.run('recall', 'tables')[0].id, id)
  assert.match(app.exec(['feedback', id, 'yes', '--on', 'bundles', '--personal'], 1), /different screen/)
  const vote = (screen, value) => teammate.run('feedback', id, value, '--on', screen, '--personal')
  vote('docs', 'no')
  vote('docs', 'no')
  assert.equal(app.run('recall', 'tables', '--on', 'docs').length, 0)
  assert.equal(app.run('recall', 'tables', '--on', 'ci').length, 1)
  vote('tests', 'no')
  assert.equal(app.run('recall', 'tables').length, 0)
  vote('tests', 'yes')
  assert.equal(app.run('recall', 'tables').length, 1)
  app.run('forget', id, '--personal')
  assert.deepEqual(app.run('list', '--personal'), [])
  app.run('undo', '--personal')
  assert.equal(app.run('list', '--personal')[0].id, id)
})

test('manual guidance requires an actual change and an exception, never exports raw source', (t) => {
  const app = sandbox(t)
  app.write('Title.tsx', 'const internalId = 123\nexport const Title = () => <h1>Reports</h1>')
  app.run('mark', 'headings', 'Title.tsx')
  const learn = [
    'learn',
    'headings',
    '--rule',
    'Include the filtered date range.',
    '--except',
    'Skip empty reports.',
    '--diff'
  ]
  assert.match(app.exec(learn, 1), /No changed files/)
  app.write('Title.tsx', 'const internalId = 123\nexport const Title = () => <h1>Reports · May</h1>')
  assert.match(app.exec(learn.slice(0, 4), 1), /--except/)
  const { candidates, changes } = app.run(...learn)
  assert.match(changes, /Reports · May/)
  app.run('keep', 'headings', candidates[0].id)
  const out = app.run('export', 'headings', 'report-headings')
  const text = readFileSync(out.file, 'utf8')
  assert.doesNotMatch(text, /internalId|Title\.tsx|May/)
  assert.match(text, /Skip empty reports/)
})

test('unapproved drafts are replaceable, new proposals invalidate old IDs', (t) => {
  const app = sandbox(t)
  const { candidates } = draft(app)
  assert.match(app.exec(['mark', 'tables', 'style.css'], 1), /draft already/)
  app.run('learn', 'tables')
  assert.match(app.exec(['keep', 'tables', candidates[0].id], 1), /Unknown ID/)
  app.run('mark', 'tables', 'style.css', '--replace')
  assert.equal(app.run('learn', 'tables').candidates.length, 0)
  app.run('discard', 'tables')
  assert.deepEqual(app.run('status').drafts, [])
  assert.deepEqual(app.run('list'), [])
})

test('rejects hidden files, path escapes, unknown switches and damaged memory', (t) => {
  const app = sandbox(t)
  app.write('.private.css', 'body{}')
  writeFileSync(join(app.path, 'outside.css'), 'body{}')
  for (const args of [
    ['mark', 'tables', '.private.css'],
    ['mark', 'tables', '../outside.css'],
    ['discard', '../tables'],
    ['mark', 'tables', '--all'],
    ['mark', 'aux', 'style.css']
  ]) {
    app.exec(args, 1)
  }
  const { candidates } = draft(app)
  app.run('keep', 'tables', candidates[0].id)
  const file = join(app.run('where').project, 'rules.json')
  writeFileSync(file, '{')
  assert.match(app.exec(['forget', candidates[0].id], 1), /Unreadable/)
  assert.equal(readFileSync(file, 'utf8'), '{')
})
