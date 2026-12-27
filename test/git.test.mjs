import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { sandbox } from './helpers.mjs'

test('learn from a local revision without touching the index or working tree', (t) => {
  const app = sandbox(t)
  const file = 'layout rules.css'
  const git = (...args) => execFileSync('git', args, { cwd: app.cwd, encoding: 'utf8' })
  git('init', '-q')
  app.write(file, '.panel {gap:20px}')
  git('add', file)
  git(
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.invalid',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-qm',
    'Base'
  )
  app.write(file, '.panel {gap:11px}')
  git('add', file)
  app.write(file, '.panel {gap:8px}')
  const index = git('write-tree')
  const current = () => readFileSync(join(app.cwd, file), 'utf8')
  const before = current()
  assert.match(app.exec(['learn', 'forms', '--from', 'missing', file], 1), /Git could not/)
  const { candidates } = app.run('learn', 'forms', '--from', 'HEAD', file, '--on', 'panels')
  assert.equal(candidates[0].from, '20px')
  assert.equal(candidates[0].to, '8px')
  assert.equal(candidates[0].origin, 'panels')
  assert.equal(app.run('list').length, 0)
  assert.equal(app.run('learn', 'forms').candidates[0].to, '8px')
  assert.equal(git('write-tree'), index)
  assert.equal(current(), before)
})
