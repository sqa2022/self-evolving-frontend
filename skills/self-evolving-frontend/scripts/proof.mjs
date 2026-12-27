import { family } from './transfer.mjs'

// Only pass the CSS selector and values to the local page. Nothing from a
// preference note, project path, feedback record or screen name goes there.
export function probes(rules) {
  return rules.flatMap((rule, index) => {
    if (!rule.role.startsWith('CSS ') || !family(rule.role) || rule.note) return []
    const frames = rule.frames.filter(
      (f) =>
        f === 'source' ||
        /^@media \((min|max)-width: \d{1,5}px\)( and \((min|max)-width: \d{1,5}px\))?$/.test(f)
    )
    if (!frames.length) return []
    const selector = rule.role.slice(4)
    return [
      {
        index,
        selector,
        tag: selector.split(/[ >]/).at(-1),
        frames,
        property: rule.property,
        previous: rule.previous ?? [],
        from: rule.from,
        to: rule.to
      }
    ]
  })
}

// Runs in Playwright. Compare actual computed values at this viewport, including
// overrides by later rules. A different starting value needs human review.
export function measureCSS(root, { probes, exclude, related }) {
  const evidence = []
  const win = root.ownerDocument.defaultView
  if (exclude) root.matches(exclude)
  const select = (selector) =>
    [...(root.matches(selector) ? [root] : []), ...root.querySelectorAll(selector)].filter(
      (el) =>
        el.getClientRects().length &&
        !(exclude && el.closest(exclude)) &&
        !el.closest('[hidden],[aria-hidden=true]') &&
        win.getComputedStyle(el).visibility === 'visible'
    )
  const normalize = (s) => {
    if (s === '0') return '0px'
    if (s === 'bold') return '700'
    const rgb = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(s)
    if (rgb)
      return (
        '#' +
        rgb
          .slice(1)
          .map((n) => Number(n).toString(16).padStart(2, '0'))
          .join('')
      )
    if (/^#[a-f0-9]{3}$/i.test(s))
      return (
        '#' +
        s
          .slice(1)
          .split('')
          .map((c) => c + c)
          .join('')
          .toLowerCase()
      )
    return s.startsWith('#') ? s.toLowerCase() : s
  }
  const here = probes.filter((p) =>
    p.frames.some((f) => f === 'source' || win.matchMedia(f.slice(7)).matches)
  )
  for (const probe of here) {
    if (
      related &&
      here.some(
        (p) => p !== probe && p.tag.toLowerCase() === probe.tag.toLowerCase() && p.property === probe.property
      )
    )
      throw Error(
        'Multiple preferences cover this element and property. Check individual selectors without --related.'
      )
    let items = select(related ? probe.tag : probe.selector)
    const via = related ? 'related' : items.length ? 'selector' : 'element'
    if (!items.length) items = select(probe.tag)
    if (!items.length) continue
    const row = { index: probe.index, via, matched: 0, repeated: 0, other: 0 }
    for (const el of items) {
      const style = win.getComputedStyle(el)
      let value = style.getPropertyValue(probe.property)
      if (probe.property === 'font-family')
        value = value
          .split(',')[0]
          .trim()
          .replace(/^["']|["']$/g, '')
      if (probe.property === 'font-weight' && value === '400')
        value = 'normal' === probe.to || 'normal' === probe.from ? 'normal' : value
      if (normalize(value) === normalize(probe.to)) row.matched++
      else if (
        normalize(value) === normalize(probe.from) ||
        probe.previous.some((s) => normalize(s) === normalize(value))
      )
        row.repeated++
      else row.other++
    }
    evidence.push(row)
  }
  return evidence
}
