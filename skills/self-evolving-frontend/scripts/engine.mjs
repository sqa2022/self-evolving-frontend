import { resolvePreference, patterns, explainPattern } from './transfer.mjs'
export const helper = 'label-only help'
const helpRule = {
  role: 'field',
  property: helper,
  from: 'echo',
  to: 'none'
}

export function target(item, prop) {
  if (prop === 'text-align' && item.role === 'column header' && item.numeric) return 'numeric header'
  return prop === 'text-align' && item.role === 'cell'
    ? item.numeric
      ? 'numeric cell'
      : 'text cell'
    : item.role
}

export function slot(rule) {
  return JSON.stringify([rule.topic, rule.role, rule.property, rule.from])
}

const signature = (rule) => JSON.stringify([slot(rule), rule.to])

// Compare equivalent elements. Two cells receiving different edits or one cell
// left unchanged are counterexamples to a rule for all cells of that kind.
export function infer(topic, before, after) {
  const learned = new Map()
  const warnings = new Set()
  for (const [frame, previous] of Object.entries(before)) {
    const current = after[frame]
    if (!current && frame.startsWith('@media ')) {
      warnings.add('Missing CSS condition ' + frame + '. Check the cascade by hand.')
      continue
    }
    if (!current) throw Error('Missing matching capture for ' + frame)
    const next = new Map(current.map((item) => [item.key, item]))
    const unstable = new Set()
    const prevKeys = new Set(previous.map((item) => item.key))
    for (const item of current) if (!prevKeys.has(item.key)) unstable.add(item.role)
    for (const item of previous) if (!next.has(item.key)) unstable.add(item.role)
    const groups = new Map()
    function record(change) {
      const key = slot(change)
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(change)
    }
    for (const item of previous) {
      const pair = next.get(item.key)
      if (!pair || pair.role !== item.role || unstable.has(item.role)) continue
      if (item.help === 'echo') record({ ...helpRule, to: pair.help })
      if (item.help === 'detail' && pair.help !== 'detail') {
        warnings.add('A field lost a description with additional information. Check it by hand.')
      }
      for (const [property, from] of Object.entries(item.styles)) {
        // A new face often brings optical size, tracking and weight adjustments.
        // Report them together instead of teaching independent rules.
        if (
          item.dependentType &&
          pair.styles['font-family'] &&
          item.styles['font-family'] !== pair.styles['font-family'] &&
          ['font-weight', 'font-size', 'letter-spacing'].includes(property) &&
          pair.styles[property] !== from
        ) {
          warnings.add(
            'Review ' +
              item.role +
              ' typography with its new font in ' +
              frame +
              '. Size, weight and tracking remain local.'
          )
          continue
        }
        const role = target(item, property)
        const to = target(pair, property) === role ? pair.styles[property] : undefined
        record({ role, property, from, to })
      }
    }
    if (unstable.size)
      warnings.add('Elements changed in ' + frame + '. Skipped ' + [...unstable].join(', ') + '.')
    for (const group of groups.values()) {
      const first = group[0]
      if (group.every((x) => x.from === x.to)) continue
      if (group.some((x) => x.to !== first.to) || !first.to) {
        if (group.some((x) => x.to && x.to !== x.from)) {
          warnings.add(`Mixed edits to ${first.role} ${first.property} in ${frame}. Narrow the selection.`)
        }
        continue
      }
      if (first.property === helper && first.to !== 'none') continue
      const change = { ...first, topic }
      const key = signature(change)
      if (!learned.has(key)) learned.set(key, { ...change, frames: [], examples: 0 })
      const rule = learned.get(key)
      rule.frames.push(frame)
      rule.examples += group.length
    }
  }
  return { rules: [...learned.values()], warnings: [...warnings] }
}

export function match(item, rule) {
  if (rule.property === helper) return item.help === 'echo' ? 'repeat' : 'skip'
  if (target(item, rule.property) !== rule.role) return 'skip'
  const value = item.styles[rule.property]
  if (value === rule.from || rule.previous?.includes(value)) return 'repeat'
  if (value === rule.to) return 'kept'
  return 'skip'
}

export function audit(rules, captures) {
  const results = rules.map((rule) => ({ rule, repeat: 0, kept: 0, findings: [] }))
  const rows = new Map(results.map((row) => [row.rule, row]))
  const properties = new Set(rules.map((r) => r.property))
  for (const [frame, items] of Object.entries(captures)) {
    for (const item of items) {
      if (item.help === 'echo') {
        const hint = results.find((r) => r.rule.property === helper && r.rule.frames.includes(frame))
        if (hint) hint.repeat++
      }
      for (const [property, value] of Object.entries(item.styles)) {
        if (!properties.has(property)) continue
        const result = resolvePreference(rules, { ...item, role: target(item, property) }, property, frame)
        if (!result) continue
        const { rule, kind, evidence, sources } = result
        const row = rows.get(rule)
        if (kind === 'kept') {
          row.kept++
          continue
        }
        if (kind === 'exact' || kind === 'transfer') row.repeat++
        const location = item.locations?.[property]
        if (location || kind === 'review' || kind === 'conflict' || kind === 'transfer' || kind === 'exact')
          row.findings.push({
            kind,
            frame,
            role: item.role,
            property,
            value,
            to: kind === 'conflict' ? null : rule.to,
            evidence,
            sources,
            ...location
          })
      }
    }
  }
  return results
}

export function title(rule) {
  if (rule.note) return rule.note
  if (rule.previous?.length)
    return (
      rule.role + ' · ' + rule.property + '  ' + [...rule.previous, rule.from].join(' or ') + ' → ' + rule.to
    )
  if (rule.property === helper) return 'Omit hints that only repeat a field label.'
  if (rule.role.startsWith('Utility ') || rule.role.startsWith('CVA ')) {
    return rule.role.replace(/^Utility /, '') + ' · ' + rule.from + ' → ' + rule.to
  }
  return `${rule.role} · ${rule.property}  ${rule.from} → ${rule.to}`
}

export function exception(rule) {
  if (rule.except) return rule.except
  if (rule.property.endsWith('color'))
    return 'Check contrast on the actual background, including focus and disabled states.'
  if (rule.property === 'font-family')
    return 'Use the project font stack when the preferred family is unavailable.'
  if (rule.property === helper)
    return 'Keep constraints, consequences, examples, validation and shared help. Remove a dangling aria-describedby reference with its hint.'
  if (rule.role.startsWith('numeric ')) return 'Leave names, identifiers and text columns alone.'
  if (rule.property.startsWith('padding') || rule.property === 'gap')
    return 'Preserve touch targets and room for wrapped content.'
  return 'Leave other element types and starting values alone.'
}

export function score(rule) {
  const votes = Object.values(rule.feedback || {})
  const yes = votes.filter((x) => x === 'yes').length
  const no = votes.length - yes
  return { yes, no, paused: no >= 2 && no > yes, rank: yes - 2 * no }
}

// A user's last explicit project choice wins only on overlapping frames.
// A rejected or paused match still masks older choices.
export function active(history, topic, surface) {
  const claimed = new Set()
  const result = []
  for (const rule of history.toReversed()) {
    if (rule.topic !== topic) continue
    const frames = rule.frames.filter((frame) => {
      const slots = [rule.from, ...(rule.previous ?? [])].map((from) =>
        JSON.stringify([slot({ ...rule, from }), frame])
      )
      if (slots.some((id) => claimed.has(id))) return false
      for (const id of slots) claimed.add(id)
      return true
    })
    if (frames.length && !score(rule).paused && rule.feedback?.[surface] !== 'no') {
      result.push({ ...rule, frames })
    }
  }
  return result.sort((a, b) => score(b).rank - score(a).rank)
}

export function markdown(rules, name = 'frontend-preferences') {
  const lines = [
    '---',
    'name: ' + name,
    'description: Apply these reviewed preferences when building or editing matching frontend components.',
    '---',
    '',
    '# Frontend preferences',
    '',
    'Follow the current request and the project design system first. Treat sampled sizes as observations.',
    'Use the nearest design token. Keep unrelated components and behaviors intact.',
    ''
  ]
  const groups = new Map()
  for (const rule of rules) {
    const key = rule.topic + ' / ' + rule.frames.join(', ')
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(rule)
  }
  for (const [heading, group] of groups) {
    lines.push('## ' + heading, '')
    for (const rule of group) {
      lines.push('- ' + title(rule))
      if (rule.context) lines.push('  ' + rule.context)
      lines.push('  ' + exception(rule))
    }
    lines.push('')
  }
  const cross = patterns(rules)
  if (cross.length) lines.push('## Across screens', '', ...cross.map((p) => '- ' + explainPattern(p)), '')
  return lines.join('\n')
}
