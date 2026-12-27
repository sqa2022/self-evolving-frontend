import React from 'react'
import { sourceFrames } from '../skills/self-evolving-frontend/scripts/source.mjs'
import { infer, audit, title } from '../skills/self-evolving-frontend/scripts/engine.mjs'
import { Icon } from './fixtures.jsx'

export const sample = {
  React: [
    '<button className="px-4 py-4 rounded-xl" onClick={save}>\n  Save changes\n</button>',
    '<button className="px-4 py-2 rounded-md" onClick={save}>\n  Save changes\n</button>',
    '<button disabled={pending} className="px-5 py-4 rounded-xl">\n  Send invite\n</button>'
  ],
  CSS: [
    '.results td {\n  padding-block: 16px;\n  text-align: left;\n}',
    '.results td {\n  padding-block: 8px;\n  text-align: right;\n}',
    '.jobs td {\n  padding-block: 16px;\n  text-align: left;\n}'
  ]
}
export function compareCode(sources, language) {
  const file = language === 'CSS' ? 'snippet.css' : 'snippet.tsx'
  const warnings = []
  try {
    const [before, after, target] = sources.map((s) => sourceFrames({ [file]: s }, warnings))
    const learned = infer('components', before, after)
    return { ...learned, warnings: [...new Set([...warnings, ...learned.warnings])], target }
  } catch {
    return { rules: [], warnings: ['Check the syntax or try a smaller component.'], target: {} }
  }
}

export function SourceReview({ sources, rules, target, warnings, skip, setSkip, open }) {
  const rows = audit(
    rules.filter((_, i) => !skip.includes(i)),
    target
  )
  const hits = rows.flatMap((r) => r.findings)
  const matched = rows.reduce((n, r) => n + r.kept, 0)
  return (
    <>
      <h1>Your edits.</h1>
      <p>
        Paste two versions of a component. Pick the changes you want to keep, then try them on a third
        snippet.
      </p>
      <div className="rules">
        {rules.map((rule, i) => (
          <label key={i}>
            <input
              type="checkbox"
              checked={!skip.includes(i)}
              onChange={(e) => setSkip(e.target.checked ? skip.filter((x) => x !== i) : [...skip, i])}
            />
            <span>
              {title(rule)}
              {rule.frames[0] !== 'source' && <small>{rule.frames.join(', ')}</small>}
            </span>
          </label>
        ))}
        {!rules.length && (
          <p role="status">
            {sources.slice(0, 2).some((s) => !s.trim())
              ? 'Add the original and edited snippets.'
              : 'No matching edit. Try changing one existing spacing or type value.'}
          </p>
        )}
        {warnings.slice(0, 2).map((message) => (
          <p key={message}>{message}</p>
        ))}
        {rows.length > 0 && (
          <div className="proposals" role="status">
            <strong>Next component</strong>
            {hits.map((f, i) => (
              <p key={i}>
                {f.kind === 'conflict'
                  ? 'Conflicting values. Keep this local.'
                  : f.value + ' → ' + f.to + ' on line ' + sources[2].slice(0, f.start).split('\n').length}
              </p>
            ))}
            {!!matched && (
              <p>
                {matched} {matched === 1 ? 'choice already matches.' : 'choices already match.'}
              </p>
            )}
            {!hits.length && !matched && (
              <p>No comparable value found. Check the component and its current styles.</p>
            )}
          </div>
        )}
      </div>
      <div className="actions">
        <button className="primary" disabled={rules.length <= skip.length} onClick={open}>
          <Icon name="code" /> View SKILL.md
        </button>
      </div>
    </>
  )
}

export function SourcePane({ sources, language, setLanguage, setSources }) {
  return (
    <section className="stage code-stage" aria-label="Compare code">
      <div className="line">
        <div className="choice" role="group" aria-label="Snippet type">
          {['React', 'CSS'].map((key) => (
            <button key={key} aria-pressed={language === key} onClick={() => setLanguage(key)}>
              {key}
            </button>
          ))}
        </div>
        <button className="link" onClick={() => setSources(sample[language])}>
          <Icon name="reset" size={17} />
          Load example
        </button>
        <button className="link" onClick={() => setSources(['', '', ''])}>
          Clear all
        </button>
      </div>
      {sources.map((text, i) => {
        const label = ['Before', 'After', 'Next component'][i]
        return (
          <label key={i} className="editor">
            {label}
            <textarea
              value={text}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              aria-label={label + ' ' + language}
              maxLength={50000}
              placeholder={
                i === 2
                  ? 'Paste another component to check'
                  : i === 1
                    ? 'Paste your changes here'
                    : 'Paste the original here'
              }
              onChange={(e) =>
                setSources(
                  sources.map((s, n) => (n === i ? e.target.value : s)),
                  i
                )
              }
            />
          </label>
        )
      })}
      <p>Compared on this device. Your code stays here and never runs.</p>
    </section>
  )
}
