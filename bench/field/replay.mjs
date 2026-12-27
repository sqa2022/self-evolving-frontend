import { copyFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { prepare } from './prepare.mjs'
import { followup } from './followup.mjs'
import { grade } from './grade.mjs'
import { gradeReplies } from './check-replies.mjs'

const ids = ['pro', 'taste', 'imp', 'ours']
const dir = fileURLToPath(new URL('.', import.meta.url))
const root = mkdtempSync(join(tmpdir(), 'desk-replay-'))
try {
  for (const id of ['original', ...ids]) {
    const dest = join(root, id)
    prepare(dest)
    followup(dest)
    if (id === 'original') continue
    for (const file of ['returns.css', 'returns.js', 'replies.css', 'replies.js']) {
      copyFileSync(join(dir, 'recorded', id, file), join(dest, file))
    }
  }
  const returns = await grade(root, ids)
  const replies = await gradeReplies(root, ids)
  const totals = ids.map((id) => ({
    skill: id,
    returns: returns[id].style + returns[id].behavior,
    replies: replies[id].passed,
    missed: [...returns[id].misses, ...replies[id].misses].join(', ')
  }))
  console.table(totals)
  for (const result of totals) {
    assert.equal(result.returns, 19, result.skill)
    assert.equal(result.replies, 21, result.skill)
  }
  // Exercise the installed skill with fresh state. This is separate from grading the submitted files.
  const cwd = join(root, 'ours')
  const cli = join(dir, '../../skills/self-evolving-frontend/scripts/ui.mjs')
  const run = (...args) =>
    JSON.parse(
      execFileSync(process.execPath, [cli, ...args, '--json'], {
        cwd,
        encoding: 'utf8',
        env: { ...process.env, FRONTEND_MEMORY_HOME: join(root, 'memory') }
      })
    )
  const { candidates } = run(
    'learn',
    'desk',
    '--before',
    'history/before.css',
    'history/approved.css',
    '--on',
    'dispatch'
  )
  assert.equal(candidates.length, 10)
  run('keep', 'desk', ...candidates.map((r) => r.id))
  for (const [page, skip, count] of [
    ['index', '.danger', 10],
    ['replies', '[role=switch]', 7]
  ]) {
    const data = run(
      'check',
      'desk',
      '--url',
      page + '.html',
      '--selector',
      'main',
      '--exclude',
      skip,
      '--strict'
    )
    assert.equal(data.total, 0)
    assert.equal(data.evidence.length, count)
    assert.ok(data.evidence.every((row) => row.frame === '1280/light' && row.matched > 0 && !row.other))
    assert.equal(data.issues.length, 0)
    console.log(page + '.html matched ' + count + ' source rules in the rendered desktop fixture.')
  }
} finally {
  rmSync(root, { recursive: true, force: true })
}
