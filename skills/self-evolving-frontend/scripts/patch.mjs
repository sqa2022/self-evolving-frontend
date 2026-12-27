// patch creation is deliberately separate from applying it. Only concrete,
// unambiguous edits in flat CSS are eligible. Review suggestions remain prose.
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join, sep } from 'node:path'
import { tmpdir } from 'node:os'

export function eligible(row, match) {
  return (
    (match.kind === 'exact' || match.kind === 'transfer') &&
    !match.manual &&
    !!match.file &&
    !row.rule.context &&
    !row.rule.note &&
    !row.rule.except &&
    !['color', 'background-color', 'font-family'].includes(match.property) &&
    !row.rule.to.includes('var(') &&
    /^[a-z0-9. %\-]+$/i.test(row.rule.to)
  )
}

export function patchFor(results, sources) {
  const changes = new Map()
  for (const row of results)
    for (const match of row.findings) {
      if (!eligible(row, match)) continue
      if (!changes.has(match.file)) changes.set(match.file, [])
      changes.get(match.file).push(match)
    }
  if (!changes.size) return ''
  const dir = mkdtempSync(join(tmpdir(), 'frontend-patch-'))
  let patch = ''
  try {
    for (const [file, actions] of changes) {
      const relative = file.split(sep).join('/')
      if (!/^[a-zA-Z0-9_. /-]+\.css$/.test(relative) || relative.split('/').includes('..'))
        throw Error('Choose a simple CSS path for patch export.')
      const original = sources[file]
      let next = original,
        boundary = original.length
      for (const { start, end, value, to } of actions.sort((a, b) => b.start - a.start)) {
        if (end > boundary || start < 0 || original.slice(start, end).replace(/\s+/g, ' ') !== value)
          throw Error('Overlapping or stale declaration in ' + file)
        next = next.slice(0, start) + to + next.slice(end)
        boundary = start
      }
      writeFileSync(join(dir, 'old'), original)
      writeFileSync(join(dir, 'new'), next)
      const proc = spawnSync(
        'git',
        [
          '-c',
          'core.autocrlf=false',
          'diff',
          '--no-index',
          '--no-color',
          '--no-ext-diff',
          '--no-textconv',
          '--',
          'old',
          'new'
        ],
        { cwd: dir, encoding: 'utf8', maxBuffer: 2000000 }
      )
      if (proc.status !== 1) throw Error('Git could not produce a patch for ' + file)
      const hunk = proc.stdout.indexOf('@@ ')
      if (hunk < 0) throw Error('Missing patch contents for ' + file)
      patch +=
        `diff --git a/${relative} b/${relative}\n--- a/${relative}\n+++ b/${relative}\n` +
        proc.stdout.slice(hunk)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
  return patch
}
