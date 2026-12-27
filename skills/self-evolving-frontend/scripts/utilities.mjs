import { readJSX } from './jsx.mjs'

// Review-only recognition of literal utility classes. Dynamic expressions,
// interpolation, custom values and arbitrary variants belong to rendered mode.
const attr = /\b(?:class|className)\s*=\s*(?:"([^"]*)"|'([^']*)')/g
const leaf =
  /<(button|label|input|select|h[123]|th|td|form|textarea|nav|li|table|fieldset|article|section|figure|div|span|p|a)\b([^<>{}]*?)>/gi
const group =
  /^(?:(sm|md|lg|xl|2xl|dark):)?(p[trblxy]?|m[trblxy]?|gap(?:-[xy])?|rounded|tracking|leading|font|text)-([a-z0-9.-]+)$/
const sizes = new Set([
  'xs',
  'sm',
  'base',
  'lg',
  'xl',
  '2xl',
  '3xl',
  '4xl',
  '5xl',
  '6xl',
  '7xl',
  '8xl',
  '9xl'
])
function utility(word) {
  const m = group.exec(word)
  if (!m) return
  let [, variant, key, value] = m
  if (key === 'text') {
    if (sizes.has(value)) key = 'text-size'
    else if (['center', 'left', 'right', 'start', 'end', 'justify'].includes(value)) key = 'text-align'
    else return
  }
  if (
    key === 'font' &&
    !/^(?:thin|extralight|light|normal|medium|semibold|bold|extrabold|black|sans|serif|mono)$/.test(value)
  )
    return
  if (key === 'font') key += '-' + (['sans', 'serif', 'mono'].includes(value) ? 'family' : 'weight')
  return (variant ? variant + ':' : '') + key
}

const generic = new Set(['Utility div', 'Utility span', 'Utility p', 'Utility a'])
function roleFor(role, classes) {
  if (!generic.has(role)) return role
  // Keep unlabelled containers local to their structural signature.
  const anchors = classes
    .split(/\s+/)
    .filter((x) =>
      /^(?:flex|grid|border|shadow|inline-flex|overflow-hidden|overflow-auto|items-center|text-muted-foreground|sticky)$/.test(
        x
      )
    )
  if (!anchors.length) return
  return role + ' [' + [...new Set(anchors)].sort().join(' ') + ']'
}

export function utilityItems(files, warnings = []) {
  const result = []
  for (const [file, source] of Object.entries(files)) {
    const tags = new Map()
    const emit = (tag, classes, where, conditional = []) => {
      const role = roleFor(tag, classes)
      if (!role) return
      const index = tags.get(role) ?? 0
      tags.set(role, index + 1)
      const styles = {},
        locations = {},
        seen = new Set()
      const ambiguous = new Set()
      for (const token of conditional.join(' ').split(/\s+/)) {
        const key = utility(token)
        if (key) ambiguous.add(key)
        // An arbitrary value can still override a literal declaration.
        const arbitrary = token.match(
          /^((?:(?:sm|md|lg|xl|2xl|dark):)?(?:p[trblxy]?|m[trblxy]?|gap(?:-[xy])?|rounded|tracking|leading|font|text))-\[/
        )
        if (arbitrary) ambiguous.add(arbitrary[1])
      }
      for (const token of classes.split(/\s+/)) {
        const prop = utility(token)
        if (!prop || token.length > 80) continue
        if (
          ambiguous.has(prop) ||
          ambiguous.has(prop.split('-')[0]) ||
          [...ambiguous].some(
            (k) =>
              (/^[pm][trblxy]?$/.test(prop) && /^[pm][trblxy]?$/.test(k) && prop[0] === k[0]) ||
              (prop.startsWith('gap') && k.startsWith('gap'))
          )
        )
          continue
        if (seen.has(prop)) {
          delete styles[prop]
          delete locations[prop]
          continue
        }
        seen.add(prop)
        styles[prop] = token
        locations[prop] = { file, start: where.start, end: where.end, manual: true }
      }
      if (Object.keys(styles).length)
        result.push({ key: file + '#' + role + ':' + index, role, styles, locations })
    }
    if (/\.[jt]sx?$/.test(file)) {
      readJSX(file, source, emit, warnings)
      continue
    }
    if (!/\.(?:html?|vue|svelte|astro|mdx)$/.test(file)) continue
    const code = source.replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|<script\b[^>]*>[\s\S]*?<\/script>/gi, (t) =>
      ' '.repeat(t.length)
    )
    for (const m of code.matchAll(leaf)) {
      const attributes = [...m[2].matchAll(attr)]
      if (attributes.length !== 1 || /(?:^|\s)(?::class|v-bind:class)=/.test(m[2])) continue
      const classes = attributes[0][1] ?? attributes[0][2]
      if (/[\x60${}]/.test(classes)) continue
      emit('Utility ' + m[1].toLowerCase(), classes, { start: m.index, end: m.index + m[0].length })
    }
  }
  return result
}
