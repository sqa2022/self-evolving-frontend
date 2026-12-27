import React from 'react'
import { flatCSS } from '../skills/self-evolving-frontend/scripts/source.mjs'
import { infer, title } from '../skills/self-evolving-frontend/scripts/engine.mjs'
import { Icon } from './fixtures.jsx'

export const sample = [
  '.results td {\n  padding: 16px 12px;\n  text-align: left;\n}\n\n.toolbar {\n  gap: 16px;\n}',
  '.results td {\n  padding: 8px 12px;\n  text-align: left;\n}\n\n.toolbar {\n  gap: var(--space-sm);\n}'
]

export function compareCSS(sources) {
  const [before, after] = sources.map((text) => ({ source: flatCSS({ 'snippet.css': text }) }))
  return infer('components', before, after)
}

export function SourceReview({ sources, rules, skip, setSkip, open }) {
  return (
    <>
      <h1>Use your CSS.</h1>
      <p>
        Paste the same selectors before and after your edit. Pick the changes to include in your own skill.
      </p>
      <div className="rules">
        {rules.map((rule, i) => (
          <label key={i}>
            <input
              type="checkbox"
              checked={!skip.includes(i)}
              onChange={(e) => setSkip(e.target.checked ? skip.filter((x) => x !== i) : [...skip, i])}
            />
            <span>{title(rule)}</span>
          </label>
        ))}
        {!rules.length && (
          <p role="status">
            {sources.some((s) => !s.trim())
              ? 'Both snippets are needed.'
              : 'No matching changes. Try spacing, corner radius, type size, weight or alignment in a flat CSS rule.'}
          </p>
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

export function SourcePane({ sources, setSources }) {
  return (
    <section className="stage code-stage" aria-label="Compare CSS">
      <div className="line">
        <button className="link" onClick={() => setSources(sample)}>
          <Icon name="reset" size={17} />
          Load example
        </button>
        <button className="link" onClick={() => setSources(['', ''])}>
          Clear both
        </button>
      </div>
      {sources.map((text, i) => (
        <label key={i} className="editor">
          {i ? 'After' : 'Before'}
          <textarea
            value={text}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label={i ? 'After CSS' : 'Before CSS'}
            maxLength={50000}
            placeholder={i ? 'Paste your changes here' : 'Paste the original CSS here'}
            onChange={(e) => setSources(sources.map((s, n) => (n === i ? e.target.value : s)))}
          />
        </label>
      ))}
      <p>Compared on this device. Nested rules and media queries need a rendered capture.</p>
    </section>
  )
}
