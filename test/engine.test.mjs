import test from 'node:test'
import assert from 'node:assert/strict'
import {
  infer,
  match,
  active,
  score,
  markdown,
  audit,
  helper
} from '../skills/self-evolving-frontend/scripts/engine.mjs'
import { address } from '../skills/self-evolving-frontend/scripts/capture.mjs'
import { flatCSS } from '../skills/self-evolving-frontend/scripts/source.mjs'

const frame = '1280/light'
const phone = '390/light'
function row(sizes) {
  return sizes.map((value, key) => ({
    key: String(key),
    role: 'cell',
    styles: { 'padding-block': value + 'px' }
  }))
}
const base = { [frame]: row([12, 12]), [phone]: row([12, 12]) }
const small = { [frame]: row([6, 6]), [phone]: row([12, 12]) }
const [preference] = infer('tables', base, small).rules

test('aggregates identical edits without claiming an untouched viewport', () => {
  assert.deepEqual(preference.frames, [frame])
  assert.equal(preference.examples, 2)
  assert.equal(audit([preference], base)[0].repeat, 2)
  assert.equal(audit([preference], small)[0].repeat, 0)
  assert.equal(audit([preference], small)[0].kept, 2)
})

test('collects frames when both conditions change the same way', () => {
  const { rules } = infer('tables', base, { ...small, [phone]: row([6, 6]) })
  assert.equal(rules.length, 1)
  assert.deepEqual(rules[0].frames, [frame, phone])
})

test('distinct edits to the same slot stay separate across breakpoints', () => {
  const { rules } = infer('tables', base, { ...small, [phone]: row([9, 9]) })
  assert.equal(rules.length, 2)
  assert.equal(active(rules, 'tables').length, 2)
})

test('a counterexample, new row, different data or mixed result prevents promotion', () => {
  for (const values of [[6, 12], [6, 7], [6], [6, 6, 6]]) {
    const result = infer('tables', base, { ...base, [frame]: row(values) })
    assert.equal(result.rules.length, 0)
    assert.ok(result.warnings.length)
  }
  const changed = row([6, 6])
  changed[0].key = 'different'
  assert.equal(infer('tables', base, { ...base, [frame]: changed }).rules.length, 0)
  assert.throws(() => infer('tables', base, {}), /Missing matching capture/)
})

test('unrelated roles, topics and starting values stay untouched', () => {
  assert.equal(match(row([9])[0], preference), 'skip')
  assert.equal(match({ ...row([12])[0], role: 'button' }, preference), 'skip')
  assert.deepEqual(active([preference], 'forms'), [])
})

test('a changed label-only hint is distinct from a consequential description', () => {
  const item = (help) => ({ role: 'input', key: 'a', styles: {}, help })
  const change = (from, to) => infer('forms', { demo: [item(from)] }, { demo: [item(to)] })
  const rule = change('echo', 'none').rules[0]
  assert.equal(rule.property, helper)
  assert.equal(match(item('detail'), rule), 'skip')
  assert.equal(change('detail', 'none').rules.length, 0)
  assert.ok(change('detail', 'none').warnings.length)
  assert.equal(change('echo', 'detail').rules.length, 0)
})

test('local overrides mask only the overlapping frame, including a rejected choice', () => {
  const personal = { ...preference, frames: [frame, phone], id: 'a' }
  const project = { ...preference, id: 'b', to: '8px', feedback: { inbox: 'no' } }
  assert.deepEqual(
    active([personal, project], 'tables', 'inbox').map((r) => r.frames),
    [[phone]]
  )
  const selected = active([personal, project], 'tables', 'builds')
  assert.deepEqual(Object.fromEntries(selected.map((r) => [r.frames[0], r.to])), {
    [frame]: '8px',
    [phone]: '6px'
  })
  assert.equal(selected[0].id, 'a', 'the previously rejected choice ranks below the unchallenged one')
  assert.deepEqual(personal.frames, [frame, phone])
})

test('distinct negative feedback pauses a rule; competing evidence can restore it', () => {
  const rule = { ...preference, feedback: { jobs: 'no', builds: 'no', suite: 'yes' } }
  assert.ok(score(rule).paused)
  assert.deepEqual(active([rule], 'tables'), [])
  rule.feedback.checks = 'yes'
  assert.equal(active([rule], 'tables').length, 1)
  assert.equal(active([rule], 'tables', 'jobs').length, 0)
})

test('export excludes source metadata and voting history', () => {
  const rule = { ...preference, id: 'private-id', origin: 'internal-dashboard', feedback: { payouts: 'yes' } }
  const skill = markdown([rule])
  assert.doesNotMatch(skill, /private-id|internal-dashboard|payouts/)
  assert.match(skill, /12px → 6px/)
})

test('simple CSS accepts tokens, ignores duplicates, strings and nested blocks', () => {
  const parse = (css) => flatCSS({ 'ui.css': css })
  assert.deepEqual(parse('.a{padding:var(--space);color:red}')[0].styles, { padding: 'var(--space)' })
  assert.equal(parse('.a{gap:0}.a{gap:10px}').length, 0)
  assert.equal(parse('.a{content:"{gap:3px}"}').length, 0)
  assert.equal(parse('@media (width>10px){.a{gap:10px}}').length, 0)
  assert.equal(parse('.a{& b {padding:3px}}').length, 0)
  assert.equal(parse('@media screen {.a {gap:1px}} .b {gap:3px}')[0].key, '.b')
  assert.equal(parse('.a{gap:0;gap:10px}').length, 0)
})

test('capture accepts only local pages and loopback URLs', () => {
  for (const url of [
    'https://example.com',
    'http://localhost.example.com',
    'http://a:b@127.0.0.1:8080',
    'file:///test.html'
  ]) {
    assert.throws(() => address(url))
  }
  assert.equal(address('http://localhost:3000/demo').port, '3000')
})
