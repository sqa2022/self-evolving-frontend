import React, { useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { observe } from '../skills/self-evolving-frontend/scripts/observe.mjs'
import {
  infer,
  match,
  markdown,
  title,
  exception,
  helper
} from '../skills/self-evolving-frontend/scripts/engine.mjs'
import { Fixture, Icon, defaults, labels, examples } from './fixtures.jsx'
import { SourceReview, SourcePane, sample, compareCode } from './source.jsx'
import { Studio } from './studio.jsx'

// The new screen receives only inferred rules. It has no access to inspector values.
export function replay(root, rules) {
  const handles = new Map()
  const fresh = observe(root, handles)
  const changes = new Set()
  for (const rule of rules) {
    for (const item of fresh) {
      if (match(item, rule) !== 'repeat') continue
      const { el, help } = handles.get(item.key)
      if (rule.property === helper) {
        help.remove()
        el.removeAttribute('aria-describedby')
      } else {
        el.style.setProperty(rule.property, rule.to)
      }
      changes.add(rule)
    }
  }
  return changes.size
}

function Choice({ label, options, value, onChange, compact }) {
  return (
    <div className={compact ? 'choice compact' : 'choice'} role="group" aria-label={label}>
      {options.map(([v, name, icon]) => (
        <button
          key={String(v)}
          aria-pressed={v === value}
          aria-label={name}
          title={compact ? name : undefined}
          onClick={() => onChange(v)}
        >
          {icon && <Icon name={icon} size={18} />}
          {!compact && name}
        </button>
      ))}
    </div>
  )
}

function Range({ label, min, max, value, onChange }) {
  return (
    <div className="control">
      <div className="line">
        <label htmlFor="measure">{label}</label>
        <output htmlFor="measure">{value} px</output>
      </div>
      <div className="slider">
        <button disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={'Decrease ' + label}>
          <Icon name="minus" size={17} />
        </button>
        <input
          id="measure"
          type="range"
          min={min}
          max={max}
          value={value}
          aria-valuetext={value + ' pixels'}
          style={{ '--position': ((value - min) / (max - min)) * 100 + '%' }}
          onChange={(e) => onChange(+e.target.value)}
        />
        <button disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={'Increase ' + label}>
          <Icon name="plus" size={17} />
        </button>
      </div>
    </div>
  )
}

function Inspector({ topic, values, set }) {
  function field(key, label, first, last) {
    return (
      <div className="control">
        <div className="line">{label}</div>
        <Choice
          label={label}
          value={values[key]}
          onChange={(v) => set(key, v)}
          options={[
            [false, first],
            [true, last]
          ]}
        />
      </div>
    )
  }
  return topic === 'tables' ? (
    <>
      <Range
        label="Row padding"
        min={4}
        max={22}
        value={values.padding}
        onChange={(v) => set('padding', v)}
      />
      {field('caps', 'Column headings', 'Sentence case', 'ALL CAPS')}
      {field('right', 'Numbers', 'Align left', 'Align right')}
    </>
  ) : (
    <>
      <Range
        label="Corner radius"
        min={0}
        max={18}
        value={values.radius}
        onChange={(v) => set('radius', v)}
      />
      {field('bold', 'Labels', 'Regular', 'Semibold')}
      {field('hints', 'Field hints', 'Essential only', 'All hints')}
    </>
  )
}

function download(rules) {
  const anchor = document.createElement('a')
  anchor.href = URL.createObjectURL(new Blob([markdown(rules)], { type: 'text/markdown' }))
  anchor.download = 'SKILL.md'
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(anchor.href), 2000)
}

function ExportDialog({ dialog, rules }) {
  return (
    <dialog ref={dialog} aria-labelledby="export-title">
      <div className="line">
        <h2 id="export-title">Your skill</h2>
        <button className="icon" aria-label="Close" onClick={() => dialog.current.close()}>
          <Icon name="close" />
        </button>
      </div>
      {rules.length ? (
        <>
          <p>
            Save the file in <code>frontend-preferences/</code> inside your agent’s skills folder.
          </p>
          <pre>{markdown(rules)}</pre>
          <button className="primary" onClick={() => download(rules)}>
            <Icon name="download" /> Download SKILL.md
          </button>
        </>
      ) : (
        <p>Edit the example, then check the result on a new screen. You can download the rules you keep.</p>
      )}
    </dialog>
  )
}

function App() {
  const [site, setSite] = useState(location.hash !== '#code')
  const [topic, setTopic] = useState(location.hash === '#code' ? 'css' : 'tables')
  const [snippets, setSnippets] = useState(sample)
  const [language, setLanguage] = useState('React')
  const sources = snippets[language]
  const custom = topic === 'css'
  const [values, setValues] = useState(defaults.tables)
  const [mode, setMode] = useState('edit')
  const [version, setVersion] = useState(1)
  const [narrow, setNarrow] = useState(false)
  const [answer, setAnswer] = useState(1)
  const [picked, setPicked] = useState(null)
  const [rules, setRules] = useState([])
  const [applied, setApplied] = useState(0)
  const [skip, setSkip] = useState([])
  const preview = useRef(null)
  const dialog = useRef(null)
  const headline = useRef(null)
  const editing = mode === 'edit'
  const voting = mode === 'vote'
  const complete = mode === 'done'
  const visible = editing ? !!version : answer === version
  const edited = !custom && Object.keys(values).some((k) => values[k] !== defaults[topic][k])
  const comparison = custom ? compareCode(sources, language) : null
  const cssRules = comparison?.rules ?? []
  const retained = (custom ? cssRules : rules).filter((_, i) => !skip.includes(i))
  const accepted = complete && picked === answer
  const [first, second] = labels[topic] ?? []
  const sampleKey = [topic, mode, version, narrow, skip.join('-')].join(':')

  useLayoutEffect(() => {
    if (!editing && visible) setApplied(replay(preview.current, retained))
  }, [topic, mode, version, skip, narrow])

  function move(next, selected = 1) {
    setMode(next)
    setVersion(selected)
    requestAnimationFrame(() => headline.current?.focus({ preventScroll: true }))
  }
  function edit(next) {
    setVersion(1)
    setValues(next)
  }
  function reset(to = topic) {
    setSite(false)
    setTopic(to)
    setValues(defaults[to])
    setRules([])
    setSkip([])
    setPicked(null)
    move('edit')
  }
  function compare() {
    // Render both sides at the current width, even if it changed during editing.
    const after = observe(preview.current)
    flushSync(() => setVersion(0))
    const next = infer(topic, { preview: observe(preview.current) }, { preview: after })
    setRules(next.rules)
    setSkip([])
    setAnswer(Math.random() < 0.5 ? 0 : 1)
    setPicked(null)
    move('vote', 0)
  }
  function vote(choice) {
    setPicked(choice)
    move('done', choice ?? answer)
  }
  const options = voting
    ? [
        [0, 'Version A'],
        [1, 'Version B']
      ]
    : editing
      ? [
          [0, 'Original'],
          [1, 'Edited']
        ]
      : [
          [1 - answer, 'Original'],
          [answer, 'With edits']
        ]
  return (
    <>
      <header>
        <div className="brand">
          <svg viewBox="0 0 40 40" width="37" height="37" aria-hidden="true">
            <path d="M2 26 21 16 38 24 19 35Z" fill="currentColor" />
            <path d="M2 19 21 9 38 17 19 28Z" fill="currentColor" stroke="white" strokeWidth="2.5" />
            <path d="M2 12 21 2 38 10 19 21Z" fill="#e95323" stroke="white" strokeWidth="2.5" />
          </svg>
          Self-Evolving Frontend
        </div>
        <nav className="samples" aria-label="Examples">
          <button aria-pressed={site} onClick={() => setSite(true)}>
            Website
          </button>
          {['tables', 'forms', 'css'].map((t) => (
            <button key={t} aria-pressed={!site && topic === t} onClick={() => reset(t)}>
              {{ tables: 'Tables', forms: 'Forms', css: 'Your code' }[t]}
            </button>
          ))}
        </nav>
        <a href="https://github.com/sqa2022/self-evolving-frontend" rel="noreferrer" target="_blank">
          GitHub <Icon name="external" size={18} />
        </a>
      </header>
      {site ? (
        <Studio ExportDialog={ExportDialog} />
      ) : (
        <>
          <main>
            <aside>
              {!editing && (
                <button className="link back" onClick={() => move('edit')}>
                  <Icon name="back" size={18} />
                  Edit {first.toLowerCase()}
                </button>
              )}
              {custom ? (
                <SourceReview
                  sources={sources}
                  target={comparison.target}
                  warnings={comparison.warnings}
                  rules={cssRules}
                  skip={skip}
                  setSkip={setSkip}
                  open={() => dialog.current.showModal()}
                />
              ) : (
                <>
                  <h1 tabIndex="-1" ref={headline}>
                    {editing
                      ? topic === 'tables'
                        ? 'Edit the table.'
                        : 'Edit the form.'
                      : voting
                        ? 'Which fits better?'
                        : accepted
                          ? 'You kept the edits.'
                          : picked === null
                            ? 'Neither version.'
                            : 'You kept the original.'}
                  </h1>
                  {editing && (
                    <>
                      <p>
                        {topic === 'tables'
                          ? 'Adjust the bundle report, then see how your edits look on a test run.'
                          : 'Change the workspace settings, then try your edits on the deployment form.'}
                      </p>
                      <Inspector topic={topic} values={values} set={(k, v) => edit({ ...values, [k]: v })} />
                      <div className="actions">
                        {edited ? (
                          <button className="primary" onClick={compare} disabled={!visible}>
                            Try on {second.toLowerCase()} <Icon name="next" />
                          </button>
                        ) : (
                          <button className="primary" onClick={() => edit(examples[topic])}>
                            Use example edits <Icon name="next" />
                          </button>
                        )}
                        {edited && (
                          <button className="link" onClick={() => edit(defaults[topic])}>
                            <Icon name="reset" size={17} />
                            Reset edits
                          </button>
                        )}
                      </div>
                    </>
                  )}
                  {voting && (
                    <>
                      <p>
                        Switch between A and B to compare the{' '}
                        {topic === 'tables' ? 'test results' : 'deployment forms'}. Only one uses your edits.
                      </p>
                      <div className="votes">
                        {['A', 'B'].map((name, i) => (
                          <button key={name} className="secondary" onClick={() => vote(i)}>
                            Keep version {name}
                          </button>
                        ))}
                        <button className="link" onClick={() => vote(null)}>
                          Neither
                        </button>
                      </div>
                    </>
                  )}
                  {complete && (
                    <>
                      <p aria-live="polite">
                        Version {answer === 0 ? 'A' : 'B'} used your edits.{' '}
                        {accepted ? 'Uncheck any rule you want to leave out.' : 'No preferences were saved.'}
                      </p>
                      {accepted && (
                        <div className="rules">
                          {rules.map((r, i) => (
                            <label key={i}>
                              <input
                                type="checkbox"
                                checked={!skip.includes(i)}
                                onChange={(e) => {
                                  setSkip(e.target.checked ? skip.filter((x) => x !== i) : [...skip, i])
                                  setVersion(answer)
                                }}
                              />
                              <span>
                                {title(r)}
                                {r.property === helper && <small>{exception(r)}</small>}
                              </span>
                            </label>
                          ))}
                          <p role="status">
                            {applied} of {retained.length} selected rules matched.
                          </p>
                        </div>
                      )}
                      <div className="actions">
                        {accepted && (
                          <button
                            className="primary"
                            disabled={!retained.length}
                            onClick={() => dialog.current.showModal()}
                          >
                            <Icon name="code" /> View SKILL.md
                          </button>
                        )}
                        <button
                          className={accepted ? 'link' : 'primary'}
                          onClick={() => reset(topic === 'tables' ? 'forms' : 'tables')}
                        >
                          Try {topic === 'tables' ? 'forms' : 'tables'} <Icon name="next" size={18} />
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}
            </aside>
            {custom ? (
              <SourcePane
                sources={sources}
                language={language}
                setLanguage={(l) => {
                  setLanguage(l)
                  setSkip([])
                }}
                setSources={(next, index) => {
                  setSnippets({ ...snippets, [language]: next })
                  if (index !== 2) setSkip([])
                }}
              />
            ) : (
              <section className="stage" aria-label="Preview">
                <div className="tools">
                  <Choice options={options} label="Version" value={version} onChange={setVersion} />
                  <Choice
                    compact
                    options={[
                      [false, 'Desktop', 'desktop'],
                      [true, 'Phone', 'mobile']
                    ]}
                    label="Preview width"
                    value={narrow}
                    onChange={setNarrow}
                  />
                </div>
                <div className="paper">
                  <div className={'sheet' + (narrow ? ' phone' : '')} ref={preview} key={sampleKey}>
                    <Fixture
                      topic={topic}
                      second={!editing}
                      values={editing && visible ? values : defaults[topic]}
                    />
                  </div>
                </div>
              </section>
            )}
          </main>
          <ExportDialog dialog={dialog} rules={retained} />
        </>
      )}
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
