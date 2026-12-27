import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  writeFileSync,
  unlinkSync,
  realpathSync
} from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { createHash, randomBytes } from 'node:crypto'
import { active, slot } from './engine.mjs'
export { revise } from './revision.mjs'

export const id = () => randomBytes(4).toString('hex')

export function paths() {
  const root = resolve(process.env.FRONTEND_MEMORY_HOME || join(homedir(), '.self-evolving-frontend'))
  const project = createHash('sha256').update(realpathSync('.')).digest('hex').slice(0, 24)
  const dir = join(root, 'projects', project)
  return {
    root,
    dir,
    project: join(dir, 'rules.json'),
    personal: join(root, 'personal.json'),
    draft: (topic) => join(dir, topic + '.draft.json'),
    report: (topic) => join(dir, topic + '.html')
  }
}

export function drafts(paths) {
  return existsSync(paths.dir)
    ? readdirSync(paths.dir)
        .filter((name) => /^[a-z][a-z0-9-]*\.draft\.json$/.test(name))
        .map((name) => name.split('.')[0])
    : []
}

export function read(path, fallback) {
  if (!existsSync(path)) return fallback
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    throw Error('Unreadable memory, preserved at ' + path)
  }
}

export function save(path, value) {
  const temp = path + '.' + id() + '.tmp'
  writeFileSync(temp, typeof value === 'string' ? value : JSON.stringify(value), { mode: 0o600, flag: 'wx' })
  renameSync(temp, path)
}

export function clear(path) {
  if (existsSync(path)) unlinkSync(path)
}

export async function locked(paths, fn) {
  mkdirSync(paths.dir, { recursive: true, mode: 0o700 })
  const lock = join(paths.root, 'writing.lock')
  try {
    writeFileSync(lock, String(process.pid), { flag: 'wx', mode: 0o600 })
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    throw Error(
      'Memory is busy. Retry after the other command finishes. Check the PID in ' + lock + ' if interrupted.'
    )
  }
  try {
    return await fn()
  } finally {
    clear(lock)
  }
}

export function history(paths, scope) {
  const store = read(paths[scope], { version: 1, rules: [], undo: [] })
  if (store.version !== 1 || !Array.isArray(store.rules) || !Array.isArray(store.undo)) {
    throw Error('Unrecognized memory format in ' + paths[scope])
  }
  return store
}

export function update(paths, scope, mutate) {
  const store = history(paths, scope)
  const original = structuredClone(store.rules)
  mutate(store.rules)
  store.undo = [...store.undo.slice(-19), original]
  save(paths[scope], store)
}

export function undo(paths, scope) {
  const store = history(paths, scope)
  if (!store.undo.length) throw Error('No ' + scope + ' change to undo.')
  store.rules = store.undo.pop()
  save(paths[scope], store)
}

export function all(paths) {
  return ['personal', 'project'].flatMap((scope) => history(paths, scope).rules.map((r) => ({ ...r, scope })))
}

export function recall(paths, topic, surface) {
  return active(all(paths), topic, surface)
}

export function learn(rules, candidates, projectKey = '') {
  for (const candidate of candidates) {
    const overlap = rules.filter((r) => slot(r) === slot(candidate))
    if (candidate.origin) {
      const prior = overlap.filter(
        (r) => r.to === candidate.to && r.frames.join() === candidate.frames.join()
      )
      const source = projectKey + 'screen:' + candidate.origin
      candidate.seen = [...new Set([...prior.flatMap((r) => r.seen ?? []), source])].slice(-32)
      if (prior.length) candidate.feedback = prior.at(-1).feedback
      if (prior.at(-1)?.previous) candidate.previous = prior.at(-1).previous
    }
    for (const old of overlap) {
      old.frames = old.frames.filter((frame) => !candidate.frames.includes(frame))
      if (!old.frames.length) rules.splice(rules.indexOf(old), 1)
    }
    rules.push(candidate)
  }
}
