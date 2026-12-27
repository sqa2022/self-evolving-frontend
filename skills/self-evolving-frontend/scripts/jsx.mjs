// Parse application text as data. Never import a component, config or helper from the user's project.
import { parse } from './vendor/babel.mjs'

const identifier = /^[a-zA-Z][a-zA-Z0-9_-]{0,48}$/
function name(node) {
  const value = node?.name ?? node?.value
  return typeof value === 'string' && identifier.test(value) ? value : null
}
function elementName(node) {
  const parts = []
  while (node?.type === 'JSXMemberExpression' && parts.length < 4) {
    if (!name(node.property)) return
    parts.unshift(name(node.property))
    node = node.object
  }
  if (node?.type === 'JSXIdentifier' && name(node)) return [name(node), ...parts].join('.')
}
function literal(node) {
  if (node?.type === 'StringLiteral') return node.value
  if (node?.type === 'TemplateLiteral' && !node.expressions.length) return node.quasis[0].value.cooked
  if (
    node?.type === 'TaggedTemplateExpression' &&
    node.tag?.type === 'MemberExpression' &&
    !node.tag.computed &&
    name(node.tag.object) === 'String' &&
    name(node.tag.property) === 'raw' &&
    !node.quasi.expressions.length
  )
    return node.quasi.quasis[0].value.raw
}
function staticClass(expr, prop, conditional) {
  if (typeof literal(expr) === 'string') return literal(expr)
  if (
    expr?.type !== 'CallExpression' ||
    !['cn', 'clsx', 'classnames', 'twMerge', 'classNames'].includes(name(expr.callee))
  )
    return
  const pieces = []
  for (const arg of expr.arguments) {
    // A trailing forwarded class can still override a declared default in the app.
    if (arg.type === 'Identifier' && arg.name === prop && arg === expr.arguments.at(-1)) continue
    if (arg.type === 'LogicalExpression' && arg.operator === '&&' && typeof literal(arg.right) === 'string') {
      conditional.push(literal(arg.right))
      continue
    }
    if (
      arg.type === 'ConditionalExpression' &&
      typeof literal(arg.alternate) === 'string' &&
      typeof literal(arg.consequent) === 'string'
    ) {
      conditional.push(literal(arg.consequent), literal(arg.alternate))
      continue
    }
    const s = literal(arg)
    if (typeof s !== 'string') return
    pieces.push(s)
  }
  return pieces.join(' ')
}
function fields(node) {
  if (node?.type !== 'ObjectExpression') return []
  const pairs = new Map()
  for (const prop of node.properties) {
    const key = name(prop.key)
    if (!key || prop.computed || prop.type !== 'ObjectProperty' || pairs.has(key)) return []
    pairs.set(key, prop.value)
  }
  return pairs
}
function variants(node, emit) {
  const label = name(node.id)
  if (!label || node.init?.type !== 'CallExpression' || name(node.init.callee) !== 'cva') return
  const [base, options] = node.init.arguments
  const prefix = 'CVA ' + label
  if (literal(base)) emit(prefix + ' base', literal(base), base)
  const groups = fields(options).get?.('variants')
  for (const [axis, values] of fields(groups)) {
    for (const [value, expr] of fields(values)) {
      if (literal(expr)) emit(prefix + ' ' + axis + '=' + value, literal(expr), expr)
    }
  }
}

export function readJSX(file, source, emit, warnings) {
  let tree
  try {
    const plugins = ['decorators-legacy']
    if (/\.[jt]sx?$/.test(file) && !file.endsWith('.ts')) plugins.push('jsx')
    if (/\.tsx?$/.test(file)) plugins.push('typescript')
    tree = parse(source, {
      plugins,
      sourceType: 'unambiguous',
      attachComment: false,
      allowReturnOutsideFunction: true
    })
  } catch {
    warnings.push('Could not parse ' + file + '. Use a rendered comparison.')
    return
  }
  let skipped = 0
  const nodes = [tree]
  while (nodes.length) {
    const node = nodes.pop()
    if (node.type === 'VariableDeclarator') variants(node, emit)
    if (node.type === 'JSXOpeningElement') {
      const tag = elementName(node.name)
      const attrs = node.attributes.filter((a) =>
        /^(?:className|class|[a-z][a-zA-Z]*ClassName)$/.test(name(a.name) ?? '')
      )
      const slot = literal(node.attributes.find((a) => a.name?.name === 'data-slot')?.value)
      for (const attribute of attrs) {
        const attr = attribute.value
        const prop = name(attribute.name)
        const value = attr?.type === 'JSXExpressionContainer' ? attr.expression : attr
        const conditional = []
        const classes = staticClass(value, prop, conditional)
        if (!tag || attrs.filter((a) => name(a.name) === prop).length !== 1 || typeof classes !== 'string')
          skipped++
        else {
          const scope = slot && identifier.test(slot) ? ' [slot=' + slot + ']' : ''
          const part = prop === 'class' || prop === 'className' ? '' : ' ' + prop
          emit('Utility ' + tag + scope + part, classes, value, conditional)
          if (conditional.length) skipped++
        }
      }
    }
    // Traverse actual syntax nodes. Comments, examples inside strings and type metadata stay inert.
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) {
        for (let i = child.length - 1; i >= 0; i--) if (child[i]?.type) nodes.push(child[i])
      } else if (typeof child?.type === 'string') nodes.push(child)
    }
  }
  if (skipped)
    warnings.push(file + ' has ' + skipped + ' dynamic class expression(s). Verify those in a browser.')
}
