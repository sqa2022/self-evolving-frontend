import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { sandbox } from './helpers.mjs'
import { sourceFrames } from '../skills/self-evolving-frontend/scripts/source.mjs'
import { infer, audit } from '../skills/self-evolving-frontend/scripts/engine.mjs'

const tsx = (source) => sourceFrames({ 'app.tsx': source })
function change(source, a = 'py-4', b = 'py-2') {
  return infer('forms', tsx(source), tsx(source.replace(a, b))).rules
}
test('event props, nested JSX and static class defaults survive TypeScript parsing', () => {
  for (const snippet of [
    '<button className="py-4" onClick={save}>Save</button>',
    '<button disabled={busy} className="py-4" />',
    'function Field({save}: Props){return <Row><button onClick={()=>save()} className={cn("py-4",className)}/></Row>}',
    '<Ui.Button className={clsx("py-4",active && "opacity-80")} />',
    '<input containerClassName={cn("py-4",containerClassName)} />',
    '<span data-slot="badge" className="py-4" />',
    'const style = cva("px-2", {variants: {size: {sm:"py-4",md:"py-6"}}})'
  ]) {
    const rules = change(snippet)
    assert.equal(rules.length, 1, snippet)
    assert.equal(rules[0].to, 'py-2')
    const result = audit(rules, tsx(snippet))[0]
    assert.equal(result.repeat, 1)
    assert.equal(result.findings[0].manual, true)
  }
})
test('mixed values, conditional overrides, strings and comments cannot teach the default', () => {
  for (const code of [
    '// <button className="py-4"/>',
    'const example=\'<button className="py-4"/>\'',
    '<button className={fn("py-4")}/>',
    '<button className={cn("py-4",busy&&"py-0")} />',
    '<button className={cn("py-4",busy?"p-1":"p-3")} />',
    '<button className={cn("py-4",busy&&"py-[8px]")} />',
    '<><button className="py-4"/><button className="py-4"/></>',
    '<button className={busy?"py-4":"py-1"}/>',
    '<button className="py-4 py-1"/>'
  ])
    assert.deepEqual(change(code), [], code)
  const src = '<><div data-slot="header" className="py-4"/><div data-slot="footer" className="py-4"/></>'
  const learned = change(src)
  assert.equal(learned.length, 1)
  assert.equal(audit(learned, tsx('<div data-slot="footer" className="py-4"/>'))[0].repeat, 0)
})
test('a paired example works without a checkout and a confirmed exception stays local', (t) => {
  const app = sandbox(t)
  const table = (name, pad) => '.' + name + ' td {padding-block:' + pad + 'px}'
  app.write('first.css', table('jobs', 14))
  app.write('second.css', table('jobs', 8))
  const { candidates } = app.run('learn', 'tables', '--before', 'first.css', 'second.css', '--on', 'jobs')
  assert.equal(candidates.length, 1)
  app.run('keep', 'tables', candidates[0].id)
  assert.equal(app.run('finish', 'tables', 'second.css', '--on', 'example').saved, false)
  app.run('track', 'on')
  for (const name of ['sales', 'inventory']) {
    const file = name + '.css'
    app.write(file, table(name, 14))
    assert.equal(app.run('finish', 'tables', file, '--on', name).saved, false)
    app.write(file, table(name, 8))
    assert.equal(app.run('finish', 'tables', file, '--on', name).saved, true)
    app.write(file, table(name, 16))
    const brief = app.run('brief', 'tables', '--on', 'payouts')
    assert.equal(brief.pending[0].replaces[0].id, candidates[0].id)
    assert.equal(brief.rules.length, 1)
    app.run('reject', 'tables', brief.pending[0].id)
    assert.equal(app.run('brief', 'tables', '--on', name).rules.length, 0)
    assert.equal(app.run('list').length, 1)
  }
  assert.equal(app.run('recall', 'tables', '--on', 'new').length, 0)
  app.run('undo')
  assert.equal(app.run('recall', 'tables', '--on', 'new').length, 1)
})
test('strict mode distinguishes no coverage from conformance and avoids overwritten declarations', (t) => {
  const app = sandbox(t)
  app.write('form.tsx', '<button className={busy?"py-2":"py-4"} />')
  const result = app.exec(['check', 'forms', 'form.tsx', '--strict'], 3)
  assert.equal(result.coverage.observed, 0)
  assert.match(result.warnings.join(' '), /dynamic/)
  const css = sourceFrames({ 'app.css': '.panel button{padding-block:12px;padding:0;color:#000;}' })
  assert.deepEqual(css.source[0].styles, { color: '#000' })
})
test('project reminders require an explicit write, respect existing text and are idempotent', (t) => {
  const app = sandbox(t)
  const path = join(app.cwd, 'AGENTS.md')
  assert.equal(app.run('init').changed, false)
  assert.ok(!existsSync(path))
  app.write('AGENTS.md', '# Project\r\n\r\nKeep the filters.\r\n')
  assert.equal(app.run('init', '--write').changed, true)
  assert.equal(app.run('init', '--write').changed, false)
  const content = readFileSync(path, 'utf8')
  assert.ok(content.startsWith('# Project\r\n\r\nKeep the filters.\r\n'))
  assert.equal(content.match(/\$self-evolving-frontend/g).length, 1)
  assert.ok(!content.includes(app.home))
})
