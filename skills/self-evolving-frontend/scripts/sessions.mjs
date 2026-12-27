import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { sourceFiles } from './capture.mjs'
import { sourceFrames } from './source.mjs'
import { infer, title, exception } from './engine.mjs'
import { patterns, explainPattern, family } from './transfer.mjs'
import * as db from './memory.mjs'

// Only user-enabled projects get handoffs. Retain the style observations,
// never entire files, screenshots, diffs, attributes or inline copy.
const location = (paths) => join(paths.dir, 'handoffs.json')
const fingerprint = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 12)
const sessions = (paths) => db.read(location(paths), null)
export function topics(paths) {
  return sessions(paths)?.entries.map((e) => e.topic) ?? []
}
function observe(sources, warnings = []) {
  const frames = sourceFrames(sources, warnings)
  for (const group of Object.values(frames)) for (const item of group) delete item.locations
  return frames
}

export function tracking(paths, state) {
  if (state === 'off') db.clear(location(paths))
  else if (state === 'on') {
    if (!sessions(paths)) db.save(location(paths), { version: 1, entries: [] })
  } else throw Error('Use track on or track off.')
  return { tracking: state === 'on' }
}

function scan(entry) {
  const warnings = []
  const current = observe(sourceFiles(entry.files), warnings)
  const changes = infer(entry.topic, entry.baseline, current)
  changes.warnings.push(...warnings)
  const candidates = changes.rules
    .map((rule) => ({
      ...rule,
      origin: entry.origin,
      id: fingerprint([entry.nonce, rule])
    }))
    .filter((r) => !entry.resolved.includes(r.id))
  return { ...changes, candidates }
}

export function handoff(paths, topic, origin, files, replace) {
  const store = sessions(paths)
  if (!store) throw Error('Tracking is off. Ask before enabling ongoing learning for this project.')
  if (!origin || !files.length)
    throw Error('Supply a screen with --on and name only the files you just edited.')
  const index = store.entries.findIndex((e) => e.topic === topic && e.origin === origin)
  const sources = sourceFiles(files)
  files = Object.keys(sources)
  const warnings = []
  const baseline = observe(sources, warnings)
  if (!replace) {
    for (const existing of store.entries) {
      if (
        (existing.topic === topic && existing.origin === origin) ||
        existing.files.some((file) => files.includes(file))
      ) {
        if (scan(existing).candidates.length)
          throw Error(
            'Unreviewed changes in ' +
              existing.origin +
              '. Run brief first, or use --replace for your own just-completed changes.'
          )
      }
    }
  }
  if (!Object.values(baseline).some((items) => items.length))
    throw Error('No supported styles. Use an explicit rendered capture or file comparison.')
  const entry = { topic, origin, nonce: db.id(), files, baseline, resolved: [] }
  if (index >= 0) store.entries[index] = entry
  else store.entries.push(entry)
  // One owner per file prevents the agent's next handoff of the same shared
  // stylesheet on a new page from looking like another independent edit.
  store.entries = store.entries
    .filter((e) => e === entry || !e.files.some((file) => files.includes(file)))
    .slice(-16)
  db.save(location(paths), store)
  return { topic, origin, files, warnings }
}

// A correction to a reused choice can be a local exception. Look up the
// actual recommendation on the originating screen, not on the next one.
function reversals(paths, candidate) {
  const target = family(candidate.role)
  const rules = db
    .recall(paths, candidate.topic, candidate.origin)
    .filter(
      (r) =>
        r.origin !== candidate.origin &&
        r.property === candidate.property &&
        (r.role === candidate.role || (target && family(r.role) === target)) &&
        candidate.frames.every((f) => r.frames.includes(f))
    )
  const project = rules.filter((r) => r.scope === 'project')
  const scoped = project.length ? project : rules
  const exact = scoped.filter((r) => r.role === candidate.role)
  const pool = exact.length ? exact : scoped
  if (pool.some((r) => r.to !== candidate.from)) return []
  return pool.map((r) => ({ id: r.id, scope: r.scope }))
}

export function brief(paths, topic, screen) {
  const store = sessions(paths)
  const rules = db.recall(paths, topic, screen)
  const pending = [],
    warnings = []
  for (const entry of store?.entries ?? []) {
    if (entry.topic !== topic) continue
    try {
      const result = scan(entry)
      for (const candidate of result.candidates) {
        const replaces = reversals(paths, candidate)
        pending.push(replaces.length ? { ...candidate, replaces } : candidate)
      }
      warnings.push(...result.warnings.map((s) => entry.origin + ' · ' + s))
    } catch {
      warnings.push('Cannot compare ' + entry.origin + '. Check for renamed or missing files.')
    }
  }
  return { tracking: !!store, topic, rules, patterns: patterns(rules), pending, warnings }
}

export function summary(data) {
  const lines = [data.tracking ? 'Handoffs enabled.' : 'Handoffs off.']
  if (data.pending.length) {
    lines.push('Changes since handoff. Confirm authorship and reuse before saving.')
    for (const r of data.pending) {
      lines.push(`  ${r.id}  ${r.origin} · ${title(r)} [${r.frames.join(', ')}]`)
      if (r.replaces)
        lines.push('    Changes a saved choice. Confirm a screen exception, a new default, or a one-off.')
    }
  }
  if (data.rules.length) lines.push('Approved for this task')
  for (const r of data.rules)
    lines.push(
      [`  ${r.id}  ${title(r)} [${r.frames.join(', ')}]`, r.context, exception(r)]
        .filter(Boolean)
        .join('\n    ')
    )
  return [...lines, ...data.patterns.map(explainPattern), ...data.warnings].join('\n')
}

export function resolveChanges(paths, topic, ids, approve, context, reject = false) {
  const store = sessions(paths)
  if (!store || !ids.length) throw Error('Run brief and select current handoff IDs.')
  const selected = []
  const outstanding = new Set(ids)
  for (const entry of store.entries) {
    if (entry.topic !== topic) continue
    let result
    try {
      result = scan(entry)
    } catch {
      continue
    }
    for (const rule of result.candidates) {
      if (!outstanding.delete(rule.id)) continue
      entry.resolved.push(rule.id)
      if (context) rule.context = context
      selected.push(rule)
    }
  }
  if (outstanding.size) throw Error('Unknown or stale edit. Run brief again and confirm the current change.')
  if (reject) {
    const feedback = selected.map((change) => ({ change, targets: reversals(paths, change) }))
    if (feedback.some(({ targets }) => !targets.length || targets.some((t) => t.scope !== 'project')))
      throw Error('Reject only an active project preference changed on another screen. Check brief again.')
    db.update(paths, 'project', (rules) => {
      for (const { change, targets } of feedback)
        for (const target of targets) {
          const rule = rules.find((r) => r.id === target.id)
          rule.feedback = { ...rule.feedback, [change.origin]: 'no' }
        }
    })
  }
  if (approve) db.update(paths, 'project', (rules) => db.learn(rules, selected))
  db.save(location(paths), store)
  return selected
}
