// A CSS class name is not a component type. Generalize only an unqualified
// semantic leaf. Never guess what a class, a state selector or an ID means.
const tags = {
  td: 'cell',
  th: 'column header',
  button: 'button',
  input: 'input',
  select: 'select',
  textarea: 'textarea',
  label: 'label',
  h1: 'title',
  h2: 'heading',
  h3: 'subheading',
  nav: 'navigation',
  form: 'form',
  fieldset: 'fieldset',
  dialog: 'dialog',
  li: 'list item',
  figure: 'figure',
  article: 'article'
}

export function family(role) {
  if (!role.startsWith('CSS ')) return role
  const selector = role.slice(4)
  if (!/^(?:(?:[.#]?[a-z][\w-]*)(?:\s+|\s*>\s*))*[a-z][a-z0-9]*$/i.test(selector)) return null
  const leaf = selector.split(/[ >]/).at(-1).toLowerCase()
  return Object.hasOwn(tags, leaf) ? tags[leaf] : null
}

function compatible(value, target, property) {
  if (
    /^(?:color|background-color|font-family|text-transform|font-weight|text-align|letter-spacing)$/.test(
      property
    )
  )
    return false
  const pair = [value, target].map((s) => /^(\d+(?:\.\d+)?)(px|rem|em)$/.exec(s))
  if (!pair[0] || !pair[1] || pair[0][2] !== pair[1][2]) return false
  const ratio = Number(pair[0][1]) / Number(pair[1][1])
  return ratio >= 0.5 && ratio <= 2
}

export function evidenceOf(rule) {
  const observations = rule.seen?.length ? rule.seen : [rule.origin ? 'screen:' + rule.origin : 'unknown']
  const confirmations = Object.entries(rule.feedback || {})
    .filter(([, v]) => v === 'yes')
    .map(([k]) => 'screen:' + k)
  return [...observations, ...confirmations]
}

function summarize(candidates) {
  const destinations = new Set(candidates.map((r) => r.to))
  const evidence = new Set(candidates.flatMap(evidenceOf)).size
  return {
    rule: candidates[0],
    sources: candidates.map((r) => r.id).filter(Boolean),
    evidence,
    conflict: destinations.size > 1
  }
}

// One accepted edit can suggest the same change elsewhere. A second
// independent example permits a *review* of nearby starting values only.
export function resolvePreference(rules, item, property, frame) {
  const value = item.styles[property]
  const target = family(item.role)
  const applicable = rules.filter(
    (rule) =>
      rule.property === property && (rule.role === item.role || (target && family(rule.role) === target))
  )
  let relevant = applicable.filter((r) => r.frames.includes(frame))
  if (!relevant.length && frame.startsWith('@media ')) {
    // A matching declaration inside a breakpoint is useful evidence. Never
    // infer that the reverse is safe or suggest applying a global edit there.
    const confirmed = applicable.filter((r) => r.frames.includes('source') && r.to === value)
    if (confirmed.length) return { ...summarize(confirmed), kind: 'conditional' }
    return
  }
  if (!relevant.length) return
  const local = relevant.filter((r) => r.scope === 'project')
  const pool = local.length ? local : relevant
  const exact = pool.filter((r) => r.role === item.role)
  const matching = exact.length ? exact : pool
  const starting = matching.filter((r) => r.from === value || r.previous?.includes(value))
  const destination = matching.filter((r) => r.to === value)
  if (!starting.length && destination.length) return { ...summarize(destination), kind: 'kept' }
  // A recognized value in one example may be a regression in another.
  const options = exact.length && starting.length ? [...starting, ...destination] : matching
  const result = summarize(options)
  if (result.conflict) return { ...result, kind: 'conflict' }
  if (starting.length) return { ...result, kind: exact.length ? 'exact' : 'transfer' }
  if (result.evidence >= 2 && target && compatible(value, result.rule.to, property))
    return { ...result, kind: 'review' }
}

// No application source, paths, surface names or screenshots in exported guidance.
export function patterns(rules) {
  const groups = new Map()
  for (const r of rules) {
    const target = family(r.role)
    if (!target || r.note) continue
    for (const frame of r.frames) {
      const key = JSON.stringify([r.topic, target, r.property, frame])
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(r)
    }
  }
  const output = []
  for (const [key, group] of groups) {
    const [topic, role, property, frame] = JSON.parse(key)
    const local = group.filter((r) => r.scope === 'project')
    const choices = local.length ? local : group
    const { evidence, conflict } = summarize(choices)
    if (evidence < 2 && !conflict) continue
    output.push({
      topic,
      role,
      property,
      frame,
      evidence,
      conflict,
      values: [...new Set(choices.map((r) => r.to))]
    })
  }
  return output
}

export function explainPattern(p) {
  const key = `${p.role} · ${p.property} (${p.frame})`
  return p.conflict
    ? `${key} varies between ${p.values.join(' and ')}. Keep the original scopes separate.`
    : `${key} · ${p.evidence} examples favor ${p.values[0]}. Check a different starting value before applying.`
}
