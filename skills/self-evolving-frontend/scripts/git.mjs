import { spawnSync } from 'node:child_process'
import { sep } from 'node:path'
import { sourceFiles } from './capture.mjs'
import { flatCSS } from './source.mjs'

function git(...args) {
  const result = spawnSync('git', args, {
    encoding: 'utf8',
    maxBuffer: 350000,
    timeout: 10000,
    env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0' }
  })
  if (result.status !== 0) {
    throw Error(
      'Git could not read this local revision and file. Choose a tracked component under 350 KB that exists in both versions.'
    )
  }
  return result.stdout
}

export function fromGit(ref, files, on) {
  if (!files.length) throw Error('Name the edited files after --from REVISION.')
  const current = sourceFiles(files)
  const commit = git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}').trim()
  const sources = {}
  for (const name of Object.keys(current)) {
    const blob = commit + ':./' + name.split(sep).join('/')
    sources[name] = git('cat-file', 'blob', blob).replaceAll('\r\n', '\n')
  }
  return {
    settings: { files, on },
    baseline: { sources, frames: { source: flatCSS(sources) }, images: {} }
  }
}
