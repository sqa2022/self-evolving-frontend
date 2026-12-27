// This function runs both in the demo and in an isolated Playwright page.
// Keep it self-contained. Never sample input values or persist page text.
export function observe(root, elements) {
  const doc = root.ownerDocument
  const normalize = (value) =>
    value
      ?.toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim() || ''
  const repeats = (text, label) => {
    const name = normalize(label)
    const hint = normalize(text)
    if (!name || !hint || /[0-9]/.test(hint)) return false
    return [
      '',
      'your ',
      'the ',
      'enter ',
      'select ',
      'choose ',
      'set ',
      'enter your ',
      'select your ',
      'choose your ',
      'enter the ',
      'select the ',
      'choose the '
    ].some((prefix) => hint === prefix + name)
  }
  const numeric = /^(?:[+$€£¥−-]\s*)?\d[\d,]*(?:\.\d+)?(?:\s*(?:%|ms|s|k|m|[KMG]i?B))?$/i
  const identifier = (cell) => {
    const header = cell.closest('table')?.tHead?.rows[0]?.cells[cell.cellIndex]
    const label = header?.textContent?.trim() || ''
    return (
      label === '#' ||
      /(?:^|\s)(?:id|identifier|sku|zip|postal code|phone|serial|reference|ref)$/i.test(label)
    )
  }
  const roles = {
    TH: 'column header',
    TD: 'cell',
    BUTTON: 'button',
    LABEL: 'label',
    INPUT: 'input',
    SELECT: 'select',
    TEXTAREA: 'textarea',
    H1: 'title',
    H2: 'heading',
    H3: 'subheading',
    NAV: 'navigation',
    FIELDSET: 'fieldset',
    UL: 'list',
    LI: 'list item',
    FORM: 'form',
    FIGURE: 'figure',
    ARTICLE: 'article',
    TABLE: 'table',
    DIALOG: 'dialog'
  }
  const aria = {
    columnheader: 'column header',
    cell: 'cell',
    gridcell: 'cell',
    button: 'button',
    toolbar: 'toolbar',
    tab: 'tab',
    tablist: 'tab list',
    navigation: 'navigation',
    textbox: 'input',
    dialog: 'dialog'
  }
  const boxes = [
    'padding-block-start',
    'padding-block-end',
    'padding-inline-start',
    'padding-inline-end',
    'border-top-left-radius',
    'border-top-right-radius',
    'border-bottom-left-radius',
    'border-bottom-right-radius'
  ]
  const type = ['font-size', 'font-weight', 'text-transform', 'letter-spacing']
  const data = []
  const seen = new Map()
  const selector = Object.keys(roles).join(',') + ',[role],[data-ui-role]'
  const all = root.matches(selector)
    ? [root, ...root.querySelectorAll(selector)]
    : root.querySelectorAll(selector)
  for (const el of all) {
    if (!el.getClientRects().length || el.closest('[hidden],[aria-hidden="true"]')) continue
    if (el.matches('input[type=hidden],input[type=password]')) continue
    const custom = el.getAttribute('data-ui-role')
    const role = /^[a-z][a-z0-9 -]{0,30}$/.test(custom ?? '')
      ? custom
      : (aria[el.getAttribute('role')] ?? roles[el.tagName])
    if (typeof role !== 'string') continue
    const style = doc.defaultView.getComputedStyle(el)
    if (style.visibility !== 'visible' || style.opacity === '0') continue
    const isField = ['input', 'textarea', 'select'].includes(role)
    const label = isField ? el.labels?.[0]?.innerText || el.getAttribute('aria-label') : ''
    const text = isField ? label : el.textContent
    // An opaque identity is used only to align two versions of this view.
    // Exclude descendants' incidental text from container identities.
    const leaf = [
      'button',
      'tab',
      'title',
      'heading',
      'subheading',
      'label',
      'cell',
      'column header'
    ].includes(role)
    const identity = [role, el.id, el.getAttribute('name'), isField || leaf ? text : ''].join('|')
    let tag = 2166136261
    for (let i = 0; i < identity.length; i++) tag = Math.imul(tag ^ identity.charCodeAt(i), 16777619)
    const n = seen.get(tag) ?? 0
    seen.set(tag, n + 1)
    const item = { key: tag.toString(36) + '/' + n, role, styles: {} }
    if (role === 'cell') item.numeric = !identifier(el) && numeric.test(text?.trim())
    if (role === 'column header' && el.tagName === 'TH') {
      const cells = Array.from(el.closest('table')?.tBodies ?? []).flatMap((body) =>
        Array.from(body.rows, (row) => row.cells[el.cellIndex])
      )
      item.numeric =
        !identifier(el) &&
        cells.length > 0 &&
        cells.every((cell) => cell && numeric.test(cell.innerText.trim()))
    }
    const props = [...boxes]
    props.push('background-color')
    if (leaf || isField) props.push('font-family', 'color')
    if (leaf || isField) props.push(...type)
    if (style.display.includes('flex') || style.display.includes('grid')) props.push('row-gap', 'column-gap')
    if (role === 'cell' || role === 'column header') props.push('text-align')
    for (const prop of props) {
      let value = style.getPropertyValue(prop)
      if (prop === 'font-family') {
        // Keep only the primary face. A font stack can include arbitrary CSS strings.
        value = value
          .split(',')[0]
          .trim()
          .replace(/^["']|["']$/g, '')
        if (!/^[\p{L}\p{N} _-]{1,64}$/u.test(value)) continue
      }
      if (prop.endsWith('color')) {
        const match = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(value)
        if (match)
          value =
            '#' +
            match
              .slice(1)
              .map((s) => Number(s).toString(16).padStart(2, '0'))
              .join('')
        else if (!/^rgba?\([\d,. ]+\)$/.test(value)) continue
      }
      item.styles[prop] = value
    }
    if (['title', 'heading', 'subheading'].includes(role) && item.styles['font-family'])
      item.dependentType = true
    for (const [name, keys] of [
      ['border-radius', boxes.slice(4)],
      ['padding-block', boxes.slice(0, 2)],
      ['padding-inline', boxes.slice(2, 4)],
      ['gap', ['row-gap', 'column-gap']]
    ]) {
      if (!item.styles[keys[0]] || !keys.every((k) => item.styles[k] === item.styles[keys[0]])) continue
      item.styles[name] = item.styles[keys[0]]
      for (const key of keys) delete item.styles[key]
    }
    let help
    if (isField) {
      const ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean)
      help = ids.length === 1 && doc.getElementById(ids[0])
      const safe =
        help &&
        root.contains(help) &&
        help.getClientRects().length &&
        !help.matches('[role],[aria-live]') &&
        !help.querySelector('a,button,input,[role]') &&
        !el.matches('[aria-invalid=true],[aria-errormessage]') &&
        Array.from(root.querySelectorAll('[aria-describedby]')).filter((other) =>
          other.getAttribute('aria-describedby').split(/\s+/).includes(help.id)
        ).length === 1
      item.help = !ids.length ? 'none' : safe && repeats(help.innerText, label) ? 'echo' : 'detail'
    }
    elements?.set(item.key, { el, help })
    data.push(item)
    if (data.length > 2500) throw Error('Select a smaller component (at most 2500 elements).')
  }
  return data
}
