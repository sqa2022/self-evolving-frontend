// Self-contained DOM probe. Never send copy, URLs, field contents or attributes back.
export function visualReview(root) {
  const doc = root.ownerDocument
  const win = doc.defaultView
  const stage = root.getBoundingClientRect()
  const issues = []
  const fonts = new Map(),
    inks = new Map(),
    spaces = new Map()
  const record = (map, key) => map.set(key, (map.get(key) || 0) + 1)
  const top = (map) =>
    [...map]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([value, count]) => ({ value, count }))
  const color = (value) => {
    const m = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(value)
    return m ? m.slice(1).map(Number) : null
  }
  const hex = (rgb) => '#' + rgb.map((c) => c.toString(16).padStart(2, '0')).join('')
  // WCAG 2.2 relative luminance for opaque sRGB only.
  function luminance(rgb) {
    const [r, g, b] = rgb
      .map((c) => c / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  function backdrop(el) {
    let paper = null
    for (let n = el; n; n = n.parentElement) {
      const s = win.getComputedStyle(n)
      if (
        s.opacity !== '1' ||
        s.mixBlendMode !== 'normal' ||
        s.filter !== 'none' ||
        s.backdropFilter !== 'none'
      )
        return
      if (paper) continue
      if (s.backgroundImage !== 'none') return
      if (s.backgroundColor === 'rgba(0, 0, 0, 0)') continue
      paper = color(s.backgroundColor)
      if (!paper) return
    }
    return paper
  }
  function path(el) {
    const items = []
    for (let n = el; n && n !== root; n = n.parentElement) {
      const parent = n.parentElement
      const tag = n.localName
      if (!/^[a-z]{1,16}$/.test(tag)) return 'descendant'
      const index = parent ? Array.prototype.indexOf.call(parent.children, n) + 1 : 1
      items.unshift(tag + ':nth-child(' + index + ')')
      if (items.length === 5) break
    }
    return items.join(' > ') || ':scope'
  }
  function flag(el, kind, message) {
    if (issues.length >= 40) return
    const b = el.getBoundingClientRect()
    issues.push({
      kind,
      message,
      locator: path(el),
      x: Math.round(b.x - stage.x),
      y: Math.round(b.y - stage.y),
      w: Math.round(b.width),
      h: Math.round(b.height)
    })
  }
  let measured = 0,
    skipped = 0
  const candidates = [root, ...root.querySelectorAll('*')]
  for (const el of candidates.slice(0, 5000)) {
    if (!el.getClientRects().length || el.closest('[hidden],[inert],[aria-hidden=true],svg')) continue
    const s = win.getComputedStyle(el)
    if (s.visibility !== 'visible' || s.opacity === '0' || s.clip !== 'auto' || s.clipPath !== 'none')
      continue
    const b = el.getBoundingClientRect()
    if (b.width < 2 || b.height < 2) continue
    if (/flex|grid/.test(s.display) && s.rowGap.endsWith('px')) record(spaces, s.rowGap)
    const copy = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
    const control = el.matches('button,input,select,textarea,[role=button]')
    if (!copy && !control) continue
    if (el.matches('textarea,input,select,option')) continue
    if (
      el.clientWidth > 0 &&
      ['hidden', 'clip'].includes(s.overflowX) &&
      s.textOverflow !== 'ellipsis' &&
      el.scrollWidth > el.clientWidth + 2 &&
      s.whiteSpace !== 'pre'
    )
      flag(
        el,
        'clip',
        'Content extends ' + (el.scrollWidth - el.clientWidth) + 'px past its horizontal clip.'
      )
    if (
      el.clientHeight > 0 &&
      ['hidden', 'clip'].includes(s.overflowY) &&
      el.scrollHeight > el.clientHeight + 2 &&
      s.webkitLineClamp === 'none'
    )
      flag(
        el,
        'clip',
        'Content extends ' + (el.scrollHeight - el.clientHeight) + 'px past its vertical clip.'
      )
    if (!copy || el.matches(':disabled,[aria-disabled=true]')) continue
    record(fonts, s.fontSize)
    const fg = color(s.color)
    if (fg) record(inks, hex(fg))
    const bg = backdrop(el)
    if (!fg || !bg || s.textShadow !== 'none' || s.webkitTextFillColor !== s.color) {
      skipped++
      continue
    }
    measured++
    const a = luminance(fg),
      p = luminance(bg)
    const ratio = (Math.max(a, p) + 0.05) / (Math.min(a, p) + 0.05)
    const size = parseFloat(s.fontSize)
    const threshold = size >= 24 || (size >= 56 / 3 && Number(s.fontWeight) >= 700) ? 3 : 4.5
    if (ratio < threshold)
      flag(
        el,
        'contrast',
        hex(fg) + ' on ' + hex(bg) + ' gives ' + ratio.toFixed(2) + ':1. Check against ' + threshold + ':1.'
      )
  }
  return {
    issues,
    summary: {
      width: Math.round(stage.width),
      height: Math.round(stage.height),
      measured,
      skipped,
      limited: candidates.length > 5000 || issues.length >= 40,
      fonts: top(fonts),
      inks: top(inks),
      gaps: top(spaces)
    }
  }
}
