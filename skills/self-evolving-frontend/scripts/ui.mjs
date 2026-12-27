#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { resolve, basename, extname } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { capture, sourceFiles } from './capture.mjs'
import { sourceFrames } from './source.mjs'
import { patchFor, eligible } from './patch.mjs'
import { fromGit } from './git.mjs'
import { patterns, explainPattern } from './transfer.mjs'
import { infer, audit, title, exception, markdown, score } from './engine.mjs'
import * as db from './memory.mjs'
import * as sessions from './sessions.mjs'
import { report } from './report.mjs'
import { setup } from './setup.mjs'
import { probes } from './proof.mjs'
import { reviewPage, widthsFor } from './review.mjs'

const help = `Self-Evolving Frontend

Run from your project root. Use a topic like tables, settings or billing.
  init [--write]
  brief TOPIC [--on SCREEN]
  track on|off
  handoff TOPIC FILES... --on SCREEN [--replace]
  finish TOPIC FILES... --on SCREEN [--replace] [--strict]
  accept TOPIC IDS... [--context TEXT]
  reject TOPIC IDS...
  revise TOPIC IDS...
  preview TOPIC IDS... [--revise]
  skip TOPIC IDS...
  mark TOPIC [FILES...] [--url URL --selector CSS --theme light|dark|both] [--on SCREEN]
  learn TOPIC [--diff] [--rule TEXT --except TEXT]
  learn TOPIC --from REVISION FILES... [--on SCREEN] [--diff]
  learn TOPIC --before OLD.css NEW.css [--on SCREEN] [--diff]
  keep TOPIC ID... [--context TEXT] [--personal | --revise]
  discard TOPIC
  recall TOPIC [--on SCREEN]
  check TOPIC [FILES...] [--url URL --selector CSS --theme light|dark|both] [--on SCREEN] [--strict]
  check TOPIC FILES... --patch OUTPUT.patch
  check TOPIC --url URL [--selector CSS] [--exclude CSS] [--related] [--widths 390,1280]
  review TOPIC --url URL [--widths 390,768,1280] [--selector CSS] [--related] [--exclude CSS] [--theme both] [--report] [--strict]
  clear-review TOPIC
  feedback ID yes|no --on SCREEN [--personal]
  list [--personal]
  forget ID [--personal]
  undo [--personal]
  export TOPIC OUTPUT-DIRECTORY [--on SCREEN]
  status
  where
Use --json for machine-readable results. Mark again with --replace to drop a draft.`

const validate = (name) => {
  if (!/^[a-z][a-z0-9-]{0,47}$/.test(name ?? '') || /^(?:con|prn|aux|nul|com\d|lpt\d)$/.test(name)) {
    throw Error('Use a short lowercase name, such as tables or build-history.')
  }
  return name
}
const summary = (r) => `${r.id}  ${title(r)}  [${r.frames.join(', ')}]`
const describe = (r) => [summary(r), r.context, exception(r)].filter(Boolean).join('\n  ')
const readable = (list) => list.map(describe).join('\n') || 'No matching preferences.'

function diff(oldFiles, newFiles) {
  const dir = mkdtempSync(resolve(tmpdir(), 'frontend-edit-'))
  try {
    const out = []
    for (const [file, data] of Object.entries(oldFiles)) {
      if (newFiles[file] === data) continue
      writeFileSync(resolve(dir, 'a'), data)
      writeFileSync(resolve(dir, 'b'), newFiles[file])
      const change = spawnSync(
        'git',
        ['diff', '--no-index', '--no-ext-diff', '--no-textconv', '--no-color', '--unified=2', '--', 'a', 'b'],
        { cwd: dir, encoding: 'utf8', maxBuffer: 2000000 }
      )
      if (change.status !== 1) throw Error('Git is required for --diff. Retry without this flag.')
      out.push(file + '\n' + change.stdout.split('\n').slice(4).join('\n'))
    }
    return out.join('\n').slice(0, 12000)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

async function sample({
  files,
  url,
  selector,
  theme,
  probes,
  exclude,
  related,
  widths,
  review,
  screenshots
}) {
  if (!url && !files.length) throw Error('Choose component files or pass --url for a rendered component.')
  const sources = sourceFiles(files)
  const warnings = []
  const view = url
    ? await capture({ url, selector, theme, probes, exclude, related, widths, review, screenshots })
    : { frames: sourceFrames(sources, warnings), images: {} }
  return { ...view, sources, warnings }
}

const plain = (s) => !!s?.trim() && s.length <= 240 && !/[\x00-\x1f<>]/.test(s)

function note(topic, rule, except) {
  if (![rule, except].every(plain)) {
    throw Error('Supply both --rule and --except as single lines of plain text up to 240 characters.')
  }
  return { topic, role: 'review', property: rule, from: '', note: rule, except, frames: ['manual'] }
}

function find(rules, id) {
  const rule = rules.find((r) => r.id === id)
  if (!rule) throw Error('Unknown ID in this scope. Check list or list --personal.')
  return rule
}

const options = {
  widths: { type: 'string' },
  related: { type: 'boolean' },
  report: { type: 'boolean' },
  revise: { type: 'boolean' },
  exclude: { type: 'string' },
  write: { type: 'boolean' },
  patch: { type: 'string' },
  before: { type: 'string' },
  ...Object.fromEntries(
    ['url', 'selector', 'theme', 'on', 'rule', 'except', 'context', 'from'].map((k) => [
      k,
      { type: 'string' }
    ])
  ),
  ...Object.fromEntries(
    ['personal', 'json', 'strict', 'replace', 'diff', 'help'].map((k) => [k, { type: 'boolean' }])
  )
}

export async function run(argv) {
  const {
    values: opt,
    positionals: [cmd, arg, ...rest]
  } = parseArgs({ args: argv, options, allowPositionals: true })
  if (!cmd || cmd === 'help' || opt.help) return console.log(help)
  const paths = db.paths()
  const scope = opt.personal ? 'personal' : 'project'
  const send = (object, text) => console.log(opt.json ? JSON.stringify(object) : text)
  if (cmd === 'where')
    return send({ project: paths.dir, personal: paths.personal }, paths.dir + '\n' + paths.personal)
  if (cmd === 'status') {
    const topics = [...new Set([...db.all(paths).map((rule) => rule.topic), ...sessions.topics(paths)])]
    const drafts = db.drafts(paths)
    return send(
      { topics, drafts },
      'Topics  ' + (topics.join(', ') || 'none') + '\nDrafts  ' + (drafts.join(', ') || 'none')
    )
  }
  if (opt.on) validate(opt.on)
  const allowed = {
    init: 'write',
    brief: 'on',
    track: '',
    finish: 'on replace strict',
    handoff: 'on replace',
    accept: 'context',
    reject: '',
    skip: '',
    mark: 'url selector theme on replace',
    learn: opt.from
      ? 'rule except diff on from'
      : opt.before
        ? 'rule except diff on before'
        : 'rule except diff',
    keep: 'personal context revise',
    preview: 'revise',
    revise: '',
    discard: '',
    recall: 'on',
    check: 'url selector theme on strict patch exclude related widths',
    review: 'url selector theme on strict exclude related widths report',
    'clear-review': '',
    feedback: 'on personal',
    list: 'personal',
    forget: 'personal',
    undo: 'personal',
    export: 'on'
  }
  if (!Object.hasOwn(allowed, cmd)) throw Error('Unknown command. Run with --help.')
  for (const option of Object.keys(opt)) {
    if (option !== 'json' && !allowed[cmd].split(' ').includes(option))
      throw Error('Unexpected --' + option + ' for ' + cmd)
  }
  if (cmd === 'init') {
    if (arg) throw Error('Use init or init --write.')
    const result = setup(opt.write)
    return send(result, result.message)
  }
  if (!['feedback', 'forget', 'undo', 'list'].includes(cmd)) validate(arg)
  if (
    (['undo', 'list'].includes(cmd) && arg) ||
    (['feedback', 'export'].includes(cmd) && rest.length !== 1) ||
    (['brief', 'track', 'learn', 'recall', 'forget', 'discard'].includes(cmd) &&
      rest.length &&
      !opt.from &&
      !opt.before)
  )
    throw Error('Check arguments with --help.')
  const topic = arg
  const reviewFile = resolve(paths.dir, topic + '.review.html')
  if (cmd === 'clear-review') {
    if (rest.length) throw Error('Use clear-review TOPIC.')
    await db.locked(paths, async () => db.clear(reviewFile))
    return send({ topic }, 'Removed the local review for ' + topic + '.')
  }
  if (cmd === 'review' && (!opt.url || rest.length))
    throw Error('Use review TOPIC --url URL with a local fixture.')
  if (cmd === 'preview') {
    const result = sessions.preview(paths, topic, rest, opt.revise)
    return send(result, sessions.describePreview(result))
  }
  if (cmd === 'brief') {
    const data = sessions.brief(paths, topic, opt.on)
    return send(data, sessions.summary(data))
  }
  if (cmd === 'list') {
    const { rules } = db.history(paths, scope)
    return send(
      rules,
      rules
        .map((r) => {
          const s = score(r)
          return `${r.topic}  ${summary(r)}  (+${s.yes}/-${s.no})${s.paused ? '  paused' : ''}`
        })
        .join('\n') || 'No ' + scope + ' preferences.'
    )
  }
  if (['recall', 'check', 'export', 'finish', 'review'].includes(cmd)) {
    const rules = db.recall(paths, topic, opt.on)
    if (cmd === 'recall')
      return send(rules, [readable(rules), ...patterns(rules).map(explainPattern)].join('\n'))
    if (cmd === 'export') {
      if (!rules.length) throw Error('No matching preferences to export.')
      const output = resolve(rest[0])
      const name = validate(basename(output))
      if (name.includes('--') || name.endsWith('-'))
        throw Error('Use a valid skill name such as team-tables.')
      mkdirSync(output, { recursive: true })
      const file = resolve(output, 'SKILL.md')
      writeFileSync(file, markdown(rules, name), { flag: 'wx' })
      return send({ file, count: rules.length }, 'Wrote ' + file)
    }
    if (opt.patch && (!opt.patch.endsWith('.patch') || opt.url))
      throw Error('Use --patch NAME.patch with CSS files.')
    if (cmd === 'finish' && !opt.on) throw Error('Supply a screen with --on.')
    if (!opt.url && (opt.exclude || opt.selector || opt.theme || opt.related || opt.widths !== undefined))
      throw Error('Use --exclude, --selector, --related, --widths or --theme with --url.')
    if (opt.related && (!opt.selector || !probes(rules).length))
      throw Error('Use --related with --selector and a saved CSS preference for native elements.')
    const {
      frames,
      sources,
      warnings,
      issues = [],
      views,
      images,
      evidence = []
    } = await sample({
      ...opt,
      files: rest,
      probes: opt.url ? probes(rules) : [],
      review: cmd === 'review',
      widths: cmd === 'review' || opt.widths !== undefined ? widthsFor(opt.widths) : undefined,
      screenshots: !!opt.report
    })
    const results = audit(rules, frames)
    const lines = []
    for (const measurement of evidence) {
      const { index, via, frame, matched, repeated, other } = measurement
      const row = results[index]
      row.kept += matched
      row.repeat += repeated
      if (other)
        warnings.push(
          row.rule.id + ' has ' + other + ' different value(s) at ' + frame + '. Review exceptions.'
        )
      lines.push(
        '  ' +
          row.rule.id +
          '  ' +
          frame +
          ' by ' +
          via +
          ' · ' +
          matched +
          ' matched, ' +
          repeated +
          ' repeated, ' +
          other +
          ' other'
      )
    }
    for (const row of results)
      for (const f of row.findings) {
        if (f.file) f.line = sources[f.file].slice(0, f.start).split('\n').length
        const at = f.file ? f.file + ':' + f.line : f.frame
        const change =
          f.kind === 'conflict'
            ? 'conflicting targets, left unchanged'
            : f.kind === 'conditional'
              ? f.value + ' matches within ' + f.frame
              : f.value + ' → ' + f.to
        lines.push(
          `  ${at}  ${f.role} · ${f.property}  ${change}  [${f.kind}${eligible(row, f) ? '' : ', review only'}]`
        )
      }
    let patch
    if (opt.patch) {
      const data = patchFor(results, sources)
      if (data) {
        writeFileSync(opt.patch, data, { flag: 'wx', mode: 0o600 })
        patch = opt.patch
        lines.push('Review the patch in ' + patch)
      } else lines.push('No unambiguous CSS edits. No patch written.')
    }
    const total = results.reduce((n, row) => n + row.repeat, 0)
    const observed = Object.values(frames).reduce((n, items) => n + items.length, 0)
    const matched = results.reduce((n, r) => n + r.kept, 0)
    const unresolved =
      results
        .flatMap((row) => row.findings)
        .filter((f) => ['review', 'conflict', 'conditional'].includes(f.kind)).length +
      evidence.filter((e) => e.other).length
    const coverage = { observed, matched, unresolved }
    if (!observed) warnings.push('No comparable styles. An empty result cannot verify the screen.')
    if (rules.length && !total && !matched && !unresolved)
      warnings.push('None of the saved values matched. Review the rendered screen.')
    if (opt.strict && (total || issues.length)) process.exitCode = 2
    else if (opt.strict && (unresolved || !observed || (rules.length && !matched))) process.exitCode = 3
    let saved = false
    if (cmd === 'finish') {
      await db.locked(paths, async () => {
        if (!sessions.brief(paths, topic, opt.on).tracking) return
        if (total || unresolved || !observed) {
          warnings.push('Handoff deferred. Review the findings and use handoff when resolved.')
          return
        }
        sessions.handoff(paths, topic, opt.on, rest, opt.replace)
        saved = true
        lines.push('Saved style observations for ' + opt.on + '.')
      })
    }
    if (cmd === 'review') {
      for (const [frame, v] of Object.entries(views)) {
        lines.push(
          frame +
            '  ' +
            issues.filter((i) => i.frame === frame).length +
            ' findings · ' +
            v.measured +
            ' contrast samples · ' +
            v.skipped +
            ' skipped' +
            (v.limited ? ' · scan limit reached' : '')
        )
      }
      if (opt.report) {
        await db.locked(paths, async () =>
          db.save(reviewFile, reviewPage({ topic, summary: views, images, issues, results, evidence }))
        )
        lines.push('Local report  ' + pathToFileURL(reviewFile).href)
      }
    }
    return send(
      {
        total,
        results,
        patch,
        coverage,
        warnings,
        issues,
        saved,
        evidence,
        views,
        report: opt.report ? reviewFile : undefined
      },
      [
        results
          .map(
            ({ rule, repeat, kept }) =>
              `${summary(rule)}  ${repeat ? repeat + ' repeated' : kept ? 'matched' : 'needs review or no matching elements'}`
          )
          .join('\n') || 'No matching preferences.',
        ...lines,
        ...warnings,
        ...issues.map((i) => i.frame + '  ' + i.message + (i.locator ? '  ' + i.locator : ''))
      ].join('\n')
    )
  }
  await db.locked(paths, async () => {
    if (cmd === 'track')
      return send(
        sessions.tracking(paths, arg),
        arg === 'on'
          ? 'Handoffs enabled for this project.'
          : 'Handoffs removed. Approved preferences unchanged.'
      )
    if (cmd === 'handoff') {
      const result = sessions.handoff(paths, topic, opt.on, rest, opt.replace)
      return send(result, ['Saved style observations for ' + opt.on + '.', ...result.warnings].join('\n'))
    }
    if (cmd === 'accept' || cmd === 'skip' || cmd === 'reject' || cmd === 'revise') {
      if (opt.context !== undefined && !plain(opt.context)) throw Error('Use one line for --context.')
      const selected = sessions.resolveChanges(
        paths,
        topic,
        rest,
        cmd === 'accept',
        opt.context,
        cmd === 'reject',
        cmd === 'revise'
      )
      return send(
        selected,
        cmd === 'revise'
          ? 'Updated the project default. Earlier starting values now point to the new choice.'
          : cmd === 'accept'
            ? readable(selected)
            : cmd === 'reject'
              ? 'Recorded screen exceptions.'
              : 'Skipped one-off edits.'
      )
    }
    if (cmd === 'undo') {
      db.undo(paths, scope)
      return send({ scope }, 'Restored previous ' + scope + ' preferences.')
    }
    if (cmd === 'feedback' || cmd === 'forget') {
      db.update(paths, scope, (rules) => {
        const rule = find(rules, arg)
        if (cmd === 'forget') rules.splice(rules.indexOf(rule), 1)
        else {
          if (!opt.on || !['yes', 'no'].includes(rest[0])) throw Error('Use feedback ID yes|no --on SCREEN.')
          if (rule.origin === opt.on)
            throw Error('Choose a different screen from the example used to teach this edit.')
          rule.feedback = { ...rule.feedback, [opt.on]: rest[0] }
        }
      })
      return send({ scope, id: arg }, 'Updated ' + scope + ' preferences.')
    }
    const draft = paths.draft(topic)
    const output = paths.report(topic)
    let previous = db.read(draft)
    if (cmd === 'learn' && opt.before) {
      if (previous) throw Error('A draft already exists. Learn from it or discard it first.')
      if (rest.length !== 1 || extname(rest[0]) !== extname(opt.before))
        throw Error('Choose before and after files with the same extension.')
      const [key] = Object.keys(sourceFiles(rest))
      const sources = { [key]: Object.values(sourceFiles([opt.before]))[0] }
      const warnings = []
      previous = {
        settings: { files: rest, on: opt.on },
        baseline: { sources, frames: sourceFrames(sources, warnings), images: {}, warnings }
      }
    }
    if (cmd === 'learn' && opt.from) {
      if (previous) throw Error('A draft already exists. Learn from it or discard it first.')
      previous = fromGit(opt.from, rest, opt.on)
    }
    if (cmd === 'mark') {
      if (previous && !opt.replace)
        throw Error('A draft already exists. Learn, discard or mark with --replace.')
      if (!opt.url && (opt.selector || opt.theme)) throw Error('Use --selector or --theme with --url.')
      const settings = { files: rest, url: opt.url, selector: opt.selector, theme: opt.theme, on: opt.on }
      const baseline = await sample(settings)
      db.save(draft, { settings, baseline })
      db.clear(output)
      return send(
        { topic, frames: Object.keys(baseline.frames), warnings: baseline.warnings, issues: baseline.issues },
        ['Saved a local baseline for ' + topic + '.', ...baseline.warnings].join('\n')
      )
    }
    if (!previous) throw Error('No draft for ' + topic + '. Mark a baseline first.')
    function discard() {
      db.clear(draft)
      db.clear(output)
    }
    if (cmd === 'discard') {
      discard()
      return send({ topic }, 'Removed draft and previews for ' + topic + '.')
    }
    if (cmd === 'keep') {
      if (!rest.length || !previous.candidates)
        throw Error('Learn first, then name the IDs to keep in one command.')
      const chosen = [...new Set(rest)].map((id) => find(previous.candidates, id))
      sessions.verifyDraft(previous)
      if (opt.context !== undefined) {
        if (!plain(opt.context)) throw Error('Use one line of plain text up to 240 characters for --context.')
        for (const rule of chosen) rule.context = opt.context.trim()
      }
      if (opt.revise && opt.personal) throw Error('Only project defaults can be revised.')
      db.update(paths, scope, (rules) =>
        opt.revise
          ? db.revise(rules, chosen)
          : db.learn(rules, chosen, scope === 'personal' ? basename(paths.dir) + '/' : '')
      )
      discard()
      return send(chosen, 'Saved to ' + scope + ' memory. Cleared the draft.\n' + readable(chosen))
    }
    const { settings, baseline } = previous
    const edited = await sample(settings)
    const { rules, warnings } = infer(topic, baseline.frames, edited.frames)
    warnings.push(...new Set([...(baseline.warnings ?? []), ...edited.warnings]))
    for (const issue of edited.issues ?? []) warnings.push(issue.frame + '  ' + issue.message)
    if (opt.rule || opt.except) {
      if (
        JSON.stringify(baseline.sources) === JSON.stringify(edited.sources) &&
        JSON.stringify(baseline.frames) === JSON.stringify(edited.frames)
      ) {
        throw Error('No changed files or observed elements to support a manual preference.')
      }
      rules.push(note(topic, opt.rule, opt.except))
    }
    const candidates = rules.map((rule) => ({ ...rule, id: db.id(), origin: settings.on }))
    const changes = opt.diff ? diff(baseline.sources, edited.sources) : undefined
    const review = { topic, candidates, warnings, before: baseline.images, after: edited.images }
    db.save(output, report(review))
    db.save(draft, { settings, baseline, candidates, stamp: sessions.sourceStamp(edited.sources) })
    return send(
      { candidates, warnings, report: output, changes },
      [changes, readable(candidates), ...warnings, 'Local review  ' + pathToFileURL(output).href]
        .filter(Boolean)
        .join('\n')
    )
  })
}

run(process.argv.slice(2)).catch((error) => {
  console.error('frontend: ' + error.message)
  process.exitCode = 1
})
