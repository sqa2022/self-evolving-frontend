import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
const root = resolve('out/shadcn')
const version = '7d685c2bd1f478c9227ccf762c5724d98d15bbcd'
const base = 'https://raw.githubusercontent.com/shadcn-ui/ui/' + version + '/apps/v4/registry/new-york-v4/'
const dir = resolve(process.env.ENGINE_DIR || 'skills/self-evolving-frontend/scripts')
const { sourceFrames } = await import(pathToFileURL(join(dir, 'source.mjs')))
const { infer, audit } = await import(pathToFileURL(join(dir, 'engine.mjs')))
const manifest = JSON.parse(readFileSync(new URL('./components.json', import.meta.url), 'utf8'))
const holdout = JSON.parse(readFileSync(new URL('./holdout.json', import.meta.url), 'utf8'))
Object.assign(manifest, holdout)
const trials = []
for (const [name, digest] of Object.entries(manifest)) {
  const path = join(root, name + '.tsx')
  if (!existsSync(path)) {
    if (!process.argv.includes('--download'))
      throw Error('Run npm run components -- --download to cache the public fixtures.')
    const response = await fetch(base + name + '.tsx')
    if (!response.ok) throw Error(name + ' returned ' + response.status)
    const data = await response.text()
    if (createHash('sha256').update(data.trimEnd()).digest('hex') !== digest)
      throw Error('Unexpected fixture ' + name)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, data)
  }
  const code = readFileSync(path, 'utf8').replaceAll('\r\n', '\n').trimEnd()
  if (createHash('sha256').update(code).digest('hex') !== digest) throw Error('Fixture mismatch ' + name)
  const known = {
    'ui/button': ['py-2', 'py-1'],
    'ui/table': ['p-2 align-middle', 'p-1 align-middle'],
    'blocks/dashboard-01/components/data-table': [
      'overflow-hidden rounded-lg border',
      'overflow-hidden rounded-md border'
    ]
  }
  const frame = (source) => sourceFrames({ [name + '.tsx']: source })
  const baseline = frame(code)
  const negative = code + '\n// <button className="py-2">Demo</button>\n'
  const control = infer('sample', frame(negative), frame(negative.replace('py-2">Demo', 'py-1">Demo'))).rules
    .length
  const token = code.match(
    /(?:^|[\s"'`])(rounded-(?:sm|md|lg|xl)|p[xy]?-\d+|gap-\d+|font-(?:medium|semibold|bold)|text-(?:sm|xs|base))(?=[\s"'`]|$)/
  )?.[1]
  if (!known[name] && !token) {
    trials.push({ name, group: 'no eligible token', control })
    continue
  }
  const [from, to] = known[name] ?? [
    token,
    token.startsWith('rounded-')
      ? 'rounded-2xl'
      : token.startsWith('font-')
        ? 'font-normal'
        : token.startsWith('text-')
          ? 'text-xl'
          : token.replace(/\d+$/, '11')
  ]
  if (from === to || !code.includes(from)) throw Error('Invalid edit in ' + name)
  const index = known[name]
    ? code.indexOf(from)
    : code.search(
        /(?:^|[\s"'`])(rounded-(?:sm|md|lg|xl)|p[xy]?-\d+|gap-\d+|font-(?:medium|semibold|bold)|text-(?:sm|xs|base))(?=[\s"'`]|$)/
      ) +
      code.match(
        /(?:^|[\s"'`])(rounded-(?:sm|md|lg|xl)|p[xy]?-\d+|gap-\d+|font-(?:medium|semibold|bold)|text-(?:sm|xs|base))(?=[\s"'`]|$)/
      )[0].length -
      token.length
  const changed = frame(code.slice(0, index) + to + code.slice(index + from.length))
  const { rules } = infer('sample', baseline, changed)
  const prev = from.split(' ').find((v, i) => v !== to.split(' ')[i])
  const next = to.split(' ').find((v, i) => v !== from.split(' ')[i])
  const found = rules.length === 1 && rules[0].from === prev && rules[0].to === next
  const check = found && audit(rules, baseline)[0].repeat > 0 && audit(rules, changed)[0].repeat === 0
  trials.push({
    name,
    group: known[name] ? 'regression' : holdout[name] ? 'holdout' : 'additional',
    from: prev,
    to: next,
    found,
    check,
    control
  })
}
console.table(trials)
for (const group of ['regression', 'additional', 'holdout']) {
  const rows = trials.filter((t) => t.group === group)
  console.log(group, {
    cases: rows.length,
    learned: rows.filter((r) => r.found).length,
    verified: rows.filter((r) => r.check).length
  })
}
console.log(
  'Spurious rules from ' + trials.length + ' comment edits:',
  trials.reduce((n, r) => n + r.control, 0)
)
