// Run in a trusted browser fixture. Return structural diagnostics, never text or field values.
export function inspect(root) {
  const doc = root.ownerDocument
  const win = doc.defaultView
  const visible = (el) =>
    el.getClientRects().length &&
    win.getComputedStyle(el).visibility === 'visible' &&
    !el.closest('[hidden],[inert]')
  const report = []
  const add = (kind, message) => report.push({ kind, message })
  if (doc.documentElement.scrollWidth > doc.documentElement.clientWidth + 1)
    add(
      'overflow',
      'Page scrolls horizontally by ' +
        (doc.documentElement.scrollWidth - doc.documentElement.clientWidth) +
        'px.'
    )
  const ids = new Map()
  for (const el of doc.querySelectorAll('[id]')) ids.set(el.id, (ids.get(el.id) ?? 0) + 1)
  const nodes = root.querySelectorAll(
    'button,a[href],input,textarea,select,[role="button"],[aria-describedby],[aria-labelledby]'
  )
  for (const [i, el] of Array.from(nodes).entries()) {
    if (!visible(el)) continue
    const prefix = el.tagName.toLowerCase() + ' at position ' + (i + 1)
    const refs = (attribute) => (el.getAttribute(attribute) || '').split(/\s+/).filter(Boolean)
    for (const attr of ['aria-describedby', 'aria-labelledby']) {
      if (refs(attr).some((id) => ids.get(id) !== 1))
        add('reference', prefix + ' has an ambiguous or missing ' + attr + ' target.')
    }
    if (el.matches('button,a[href],[role="button"],input,select,textarea')) {
      const field = el.matches('input,select,textarea')
      const text = !field && (el.textContent.trim() || el.querySelector('img[alt]:not([alt=""])'))
      const label =
        el.getAttribute('aria-label')?.trim() ||
        el.title ||
        el.labels?.length ||
        refs('aria-labelledby').length ||
        el.matches(
          'input[type="submit"],input[type="reset"],input[type="image"][alt],input[type="button"][value]'
        )
      if (!label && !text) add('name', prefix + ' may need an accessible name.')
      if (
        el.getAttribute('role') === 'button' &&
        el.tabIndex < 0 &&
        !el.matches(':disabled,[aria-disabled=true]')
      )
        add('keyboard', prefix + ' is absent from keyboard navigation.')
    }
    if (report.length >= 30) break
  }
  return report
}
