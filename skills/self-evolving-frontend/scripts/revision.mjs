import { score } from './engine.mjs'
import { family } from './transfer.mjs'

// Replacing a team default is an explicit decision. Keep the known starting
// values, not the old target or its positive votes. A single revision supplies
// one example, even when it supersedes several selectors.
export function revise(rules, candidates) {
  const nextRules = structuredClone(rules)
  const queue = []
  for (const candidate of candidates) {
    if (candidate.note || candidate.except || candidate.context || !candidate.origin)
      throw Error('Revise an observed project value with a named screen. Keep contextual edits separately.')
    const next = structuredClone(candidate)
    const kind = family(next.role)
    const scope = nextRules.filter(
      (old) =>
        old.topic === next.topic &&
        old.property === next.property &&
        (old.role === next.role || (kind && family(old.role) === kind)) &&
        old.frames.some((frame) => next.frames.includes(frame))
    )
    if (
      !scope.length ||
      scope.some((r) => r.to !== next.from || r.context || r.except || score(r).paused) ||
      next.frames.some((frame) => !scope.some((r) => r.frames.includes(frame)))
    )
      throw Error('No single unambiguous project default to replace. Review the rules for this scope.')
    const starts = new Set()
    const blocked = new Set()
    for (const old of scope) {
      starts.add(old.from)
      for (const prior of old.previous ?? []) starts.add(prior)
      for (const [screen, answer] of Object.entries(old.feedback ?? {}))
        if (answer === 'no') blocked.add(screen)
      old.frames = old.frames.filter((frame) => !next.frames.includes(frame))
    }
    starts.delete(next.to)
    starts.delete(next.from)
    next.previous = [...starts].slice(-16)
    next.feedback = Object.fromEntries([...blocked].map((screen) => [screen, 'no']))
    next.seen = ['screen:' + next.origin]
    queue.push(next)
  }
  rules.splice(0, rules.length, ...nextRules.filter((r) => r.frames.length), ...queue)
}
