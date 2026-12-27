// Compare declared values without ever executing CSS. A file may contain a
// mix of flat rules and unsupported blocks. Skip the latter as whole units.
function* blocks(text) {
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
        if (!nested) yield [selector, text.slice(start, i)]
        start = i + 1
      }
    }
  }
}

const propertyName =
  /^(gap|(?:row|column)-gap|(?:padding|margin)(?:-(?:inline|block|top|left|right|bottom)(?:-(?:start|end))?)?|border-radius|font-(?:size|weight)|line-height|letter-spacing|text-(?:align|transform))$/
const unit = /^-?(?:\d+|\d*\.\d+)(?:rem|em|px|%)?$/
const keyword =
  /^(?:var\(--[\w-]+\)|normal|bold|none|uppercase|lowercase|capitalize|left|right|start|end|center|auto)$/
function declarations(body) {
  const styles = {}
  const seen = new Set()
  for (const decl of body.split(';')) {
    const colon = decl.indexOf(':')
    if (colon < 1) continue
    const property = decl.slice(0, colon).trim()
    if (!propertyName.test(property)) continue
    if (seen.has(property)) {
      delete styles[property]
      continue
    }
    seen.add(property)
    const value = decl
      .slice(colon + 1)
      .trim()
      .replace(/\s+/g, ' ')
    const parts = value.split(' ')
    if (parts.length <= 4 && value.length <= 100 && parts.every((p) => unit.test(p) || keyword.test(p))) {
      styles[property] = value
    }
  }
  return styles
}

export function flatCSS(files) {
  const bySelector = new Map()
  for (const [name, text] of Object.entries(files)) {
    if (!name.endsWith('.css')) continue
    const css = text.replace(/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, (token) =>
      token.startsWith('/') ? ' ' : '?'
    )
    if (/['"\\]|\/\*/.test(css)) continue
    for (const [key, body] of blocks(css)) {
      if (!/^[.#a-zA-Z][\w.# >:+-]{0,75}$/.test(key) || key.includes('::')) continue
      const styles = declarations(body)
      if (bySelector.has(key) || !Object.keys(styles).length) bySelector.set(key, null)
      else bySelector.set(key, { key, role: 'CSS ' + key, styles })
    }
  }
  return [...bySelector.values()].filter(Boolean)
}
