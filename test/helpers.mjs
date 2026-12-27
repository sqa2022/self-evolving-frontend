import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

export const script = resolve('skills/self-evolving-frontend/scripts/ui.mjs')

export function sandbox(t, base = tmpdir()) {
  const path = mkdtempSync(join(base, 'frontend-'))
  t.after(() => rmSync(path, { recursive: true, force: true }))
  const home = join(path, 'private')
  function project(name = 'app', cli = script) {
    const cwd = join(path, name)
    mkdirSync(cwd, { recursive: true })
    function exec(args, expected = 0) {
      const result = spawnSync(process.execPath, [cli, ...args, '--json'], {
        cwd,
        encoding: 'utf8',
        env: { ...process.env, FRONTEND_MEMORY_HOME: home },
        timeout: 90000
      })
      assert.equal(result.status, expected, JSON.stringify({ args, err: result.stderr, out: result.stdout }))
      return expected === 1 ? result.stderr : JSON.parse(result.stdout)
    }
    const run = (...args) => exec(args)
    const write = (file, text) => writeFileSync(join(cwd, file), text)
    return { cwd, run, exec, write }
  }
  return { path, home, project, ...project() }
}
