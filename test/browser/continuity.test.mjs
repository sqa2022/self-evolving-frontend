import test from 'node:test'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { sandbox } from '../helpers.mjs'
import { launch } from '../../skills/self-evolving-frontend/scripts/capture.mjs'
import { observe } from '../../skills/self-evolving-frontend/scripts/observe.mjs'
import { infer } from '../../skills/self-evolving-frontend/scripts/engine.mjs'

test('the real observer can learn all four website choices at both widths without extra type rules', async (t) => {
  const browser = await launch()
  t.after(() => browser.close())
  const before = {},
    after = {}
  for (const width of [390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' })
    await page.goto(pathToFileURL('dist/index.html').href)
    const root = page.locator('.sheet')
    before[width] = await root.evaluate(observe)
    await page.getByRole('button', { name: 'Use example edits' }).click()
    after[width] = await root.evaluate(observe)
    await page.close()
  }
  const { rules } = infer('website', before, after)
  assert.equal(rules.length, 4)
  for (const rule of rules) assert.deepEqual(rule.frames, ['390', '1280'])
  assert.deepEqual(Object.fromEntries(rules.map((r) => [r.property, r.to])), {
    'font-family': 'Georgia',
    'background-color': '#d6ea50',
    'text-transform': 'uppercase',
    'border-radius': '40px'
  })
})
test('CSS preferences check the computed cascade at the right breakpoint and report structural problems', (t) => {
  const app = sandbox(t)
  const css = (value) => '@media (min-width:760px){.login button{border-radius:' + value + 'px}}'
  app.write('old.css', css(12))
  app.write('new.css', css(4))
  const { candidates } = app.run('learn', 'forms', '--before', 'old.css', 'new.css')
  app.run('keep', 'forms', candidates[0].id)
  const html = (extra = '') =>
    '<style>' +
    css(4).replace('.login', '.team') +
    '.team button.danger {border-radius:12px} </style><main class="team"><button>Save</button><button class="danger">Delete</button>' +
    extra +
    '</main>'
  app.write('page.html', html())
  const args = ['check', 'forms', '--url', 'page.html', '--selector', 'main', '--strict']
  const result = app.exec(args, 2)
  assert.equal(result.total, 1)
  assert.equal(result.evidence.length, 1)
  assert.equal(result.evidence[0].frame, '1280/light')
  const clean = app.exec([...args, '--exclude', '.danger'])
  assert.equal(clean.coverage.matched, 1)
  assert.equal(clean.total, 0)
  app.write('page.html', html('<div style="width:560px"><input aria-describedby="missing"></div>'))
  const broken = app.exec([...args, '--exclude', '.danger'], 2)
  assert.ok(broken.issues.some((x) => x.kind === 'overflow' && x.frame === '390/light'))
  assert.ok(broken.issues.every((x) => x.kind !== 'overflow' || x.frame !== '1280/light'))
  assert.ok(broken.issues.some((x) => x.kind === 'reference'))
  assert.ok(broken.issues.some((x) => x.kind === 'name'))
  assert.doesNotMatch(JSON.stringify(broken.issues), /Delete|Save/)
})
