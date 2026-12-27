// Compare declared values without ever executing CSS. A file may contain a
// mix of flat rules and unsupported blocks. Skip the latter as whole units.
function* blocks(text, withMedia = false) {
  let start = 0
  let depth = 0
  let selector
  let nested = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (char === ';' && !depth) start = i + 1
    if (char === '{') {
      if (depth === 0) {
        selector = text.slice(start, i).trim().replace(/\s+/g, ' ')
        start = i + 1
        nested = false
      } else nested = true
      depth++
    } else if (char === '}') {
      if (!depth) return
      if (--depth === 0) {
        if (!nested || (withMedia && selector.startsWith('@media')))
          yield [selector, text.slice(start, i), start]
        start = i + 1
      }
    }
  }
}

const propertyName =
  /^(gap|(?:row|column)-gap|(?:padding|margin)(?:-(?:inline|block|top|left|right|bottom)(?:-(?:start|end))?)?|border-radius|font-(?:size|weight|family)|color|background-color|line-height|letter-spacing|text-(?:align|transform))$/
const unit = /^-?(?:\d+|\d*\.\d+)(?:rem|em|px|%)?$/
const keyword =
  /^(?:var\(--[\w-]+\)|normal|bold|none|uppercase|lowercase|capitalize|left|right|start|end|center|auto)$/
function declarations(body, name, text, offset) {
  const styles = {}
  const locations = {}
  const seen = new Set()
  for (const { 0: decl, index } of body.matchAll(/[^;]+/g)) {
    const colon = decl.indexOf(':')
    if (colon < 1) continue
    const property = decl.slice(0, colon).trim()
    if (!propertyName.test(property)) continue
    if (seen.has(property)) {
      delete styles[property]
      delete locations[property]
      continue
    }
    seen.add(property)
    const value = decl
      .slice(colon + 1)
      .trim()
      .replace(/\s+/g, ' ')
    const parts = value.split(' ')
    const simple =
      property === 'font-family'
        ? /^(?:Arial|Georgia|Verdana|Helvetica|serif|sans-serif|monospace|system-ui|ui-monospace)$/i.test(
            value
          )
        : property.endsWith('color')
          ? /^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(value)
          : parts.length <= 4 && value.length <= 100 && parts.every((p) => unit.test(p) || keyword.test(p))
    if (simple) {
      styles[property] = value
      const raw = decl.slice(colon + 1)
      const start = offset + index + colon + 1 + raw.length - raw.trimStart().length
      const end = start + raw.trim().length
      if (text.slice(start, end) === raw.trim()) locations[property] = { file: name, start, end }
    }
  }
  // A shorthand and a longhand can override each other in either order.
  // Keep them out of patches until a browser resolves the cascade.
  for (const family of ['padding', 'margin', 'gap']) {
    const mixed = [...seen].filter(
      (key) => key === family || key.startsWith(family + '-') || key.endsWith('-' + family)
    )
    if (mixed.length < 2) continue
    const axisConflict =
      mixed.some((k) => /-block|-inline/.test(k)) && mixed.some((k) => /-top|-bottom|-left|-right/.test(k))
    if (
      !mixed.includes(family) &&
      !axisConflict &&
      !mixed.some((k) => mixed.some((other) => other.startsWith(k + '-')))
    )
      continue
    for (const key of mixed) {
      delete styles[key]
      delete locations[key]
    }
  }
  return { styles, locations }
}

export function cssFrames(files) {
  const groups = new Map([['source', new Map()]])
  for (const [name, text] of Object.entries(files)) {
    if (!name.endsWith('.css')) continue
    const css = text.replace(/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, (token) =>
      token.startsWith('/') ? ' '.repeat(token.length) : '?'.repeat(token.length)
    )
    if (/['"\\]|\/\*/.test(css)) continue
    function add(frame, key, body, offset) {
      if (!/^[.#a-zA-Z][\w.# >:+-]{0,75}$/.test(key) || key.includes('::')) return
      if (!groups.has(frame)) groups.set(frame, new Map())
      const bySelector = groups.get(frame)
      const { styles, locations } = declarations(body, name, text, offset)
      if (bySelector.has(key) || !Object.keys(styles).length) bySelector.set(key, null)
      else bySelector.set(key, { key, role: 'CSS ' + key, styles, locations })
    }
    for (const [key, body, offset] of blocks(css, true)) {
      if (!key.startsWith('@media')) {
        add('source', key, body, offset)
        continue
      }
      const query = key
        .slice(6)
        .trim()
        .replace(/\s*:\s*/g, ': ')
      if (!/^\((min|max)-width: \d{1,5}px\)(?: and \((min|max)-width: \d{1,5}px\))?$/.test(query)) continue
      for (const [selector, inner, start] of blocks(body))
        add('@media ' + query, selector, inner, offset + start)
    }
  }
  const frames = Object.fromEntries(
    Array.from(groups, ([frame, items]) => [frame, [...items.values()].filter(Boolean)])
  )
  return frames
}

export function flatCSS(files) {
  return cssFrames(files).source
}
