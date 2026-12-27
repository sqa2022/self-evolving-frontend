import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { ESLint } from 'eslint'
import coverage from 'istanbul-lib-coverage'
import report from 'istanbul-lib-report'
import reports from 'istanbul-reports'

const out = resolve(process.argv[2] || 'reports')
if (existsSync(out)) throw Error('Choose an empty destination that does not yet exist.')
const dest = (name) => join(out, name)
for (const name of ['lint', 'coverage', 'reference']) mkdirSync(dest(name), { recursive: true })
const lint = new ESLint({
  overrideConfigFile: true,
  overrideConfig: { rules: { 'no-unused-vars': 'error', 'no-undef': 'error', eqeqeq: 'warn' } }
})
const results = []
for (const [name, src] of [
  ['queue', 'let head = 0\nif (ready == true) run()'],
  ['cache', 'const entry = getItem(id)'],
  ['build', 'const root = readDir(path)']
]) {
  const [result] = await lint.lintText(src, { filePath: name + '.js' })
  results.push({ ...result, filePath: 'src/' + name + '.js' })
}
const formatter = await lint.loadFormatter('html')
writeFileSync(dest('lint/index.html'), await formatter.format(results))
const map = coverage.createCoverageMap({})
for (const [file, hits] of [
  ['queue', [4, 1, 0]],
  ['cache', [3, 4, 1]],
  ['build', [1, 0, 0]]
]) {
  const path = dest('coverage/src/' + file + '.js')
  const statements = Object.fromEntries(
    hits.map((_, i) => [i, { start: { line: i + 1, column: 0 }, end: { line: i + 1, column: 11 } }])
  )
  map.addFileCoverage({
    path,
    statementMap: statements,
    s: Object.fromEntries(hits.entries()),
    fnMap: {},
    f: {},
    branchMap: {},
    b: {}
  })
}
const ctx = report.createContext({
  dir: dest('coverage'),
  coverageMap: map,
  sourceFinder: () => 'prepare();\ncompile();\npublish();\n'
})
reports.create('html').execute(ctx)
const input = dest('client.js')
writeFileSync(
  input,
  `/**
 * Look up an object in a shared cache.
 * @param {string} key - Cache key
 * @param {number} ttl - Maximum age in seconds
 * @param {boolean} [refresh=false] - Refresh on a miss
 * @returns {Promise} The stored response
 */
function get(key,ttl,refresh) {}

/**
 * Queue a build for a branch.
 * @param {string} branch - Source branch
 * @param {string} target - Target platform
 * @param {number} retries - Maximum attempts
 * @returns {string} Job ID
 */
function build(branch,target,retries) {}
`
)
const jsdoc = createRequire(import.meta.url).resolve('jsdoc/jsdoc.js')
const generated = spawnSync(process.execPath, [jsdoc, input, '-d', dest('reference')], { encoding: 'utf8' })
if (generated.status !== 0) throw Error(generated.stderr)
for (const name of ['lint/index.html', 'coverage/index.html', 'reference/global.html']) {
  const file = dest(name)
  const html = readFileSync(file, 'utf8')
  if (!/<table\b/i.test(html) || !/<\/head>/i.test(html)) throw Error('Missing table in ' + name)
  // Supply one empty customization point. No changes to the generated UI.
  writeFileSync(file, html.replace(/<\/head>/i, '<link rel="stylesheet" href="team.css"></head>'))
  writeFileSync(join(file, '..', 'team.css'), '/* Team stylesheet */\n')
}
console.log('Reports created at ' + out)
