import React, { useState, useRef } from 'react'
import { Icon } from './fixtures.jsx'
import { flatCSS } from '../skills/self-evolving-frontend/scripts/css.mjs'
import { infer, audit } from '../skills/self-evolving-frontend/scripts/engine.mjs'
import { family } from '../skills/self-evolving-frontend/scripts/transfer.mjs'
import { revise } from '../skills/self-evolving-frontend/scripts/revision.mjs'

const inks = [
  ['Vermilion', '#ff582e'],
  ['Cobalt', '#99adff'],
  ['Lime', '#d6ea50'],
  ['Rose', '#f6b9d2'],
  ['Sand', '#e4d9c3']
]
const choices = [
  {
    name: 'Display type',
    tag: 'h1',
    prop: 'font-family',
    picks: [
      ['Sans', 'Arial'],
      ['Serif', 'Georgia'],
      ['Mono', 'monospace']
    ]
  },
  { name: 'Poster ink', tag: 'figure', prop: 'background-color', picks: inks },
  {
    name: 'Buttons',
    tag: 'button',
    prop: 'border-radius',
    picks: [
      ['Square', '0px'],
      ['Soft', '9px'],
      ['Pill', '40px']
    ]
  },
  {
    name: 'Section titles',
    tag: 'h2',
    prop: 'text-transform',
    picks: [
      ['Sentence case', 'none'],
      ['ALL CAPS', 'uppercase']
    ]
  }
]
const pages = ['home', 'program', 'passes']
const original = choices.map((o) => o.picks[0][1])
const names = ['Home', 'Program', 'Tickets']
const build = (page, values) =>
  choices.map(({ tag, prop }, i) => `.${pages[page]} ${tag} { ${prop}: ${values[i]}; }`).join('\n')
const snapshot = (stage, values) => ({ source: flatCSS({ 'styles.css': build(stage, values) }) })
const indexOf = (r) =>
  choices.findIndex((c) => family('CSS .x ' + c.tag) === family(r.role) && c.prop === r.property)

function remember(stage, values) {
  return infer('festival', snapshot(stage, original), snapshot(stage, values)).rules.map((r, i) => ({
    ...r,
    origin: pages[stage],
    id: pages[stage] + i
  }))
}
function project(stage, rules) {
  const values = [...original]
  const conflicts = new Set()
  const hits = []
  for (const { rule, findings } of audit(rules, snapshot(stage, original))) {
    const index = indexOf(rule)
    for (const f of findings) {
      if (f.kind === 'conflict') conflicts.add(index)
      if (f.kind === 'transfer') {
        values[index] = f.to
        hits.push({ index, rule, examples: f.evidence })
      }
    }
  }
  return { values, hits, conflicts }
}

function Print({ design }) {
  // Each page has its own set of printing plates. Only the ink transfers.
  const lines = Array.from({ length: 32 }, (_, i) => {
    const angle = i * 5.625
    if (design === 0)
      return <ellipse key={i} cx="200" cy="200" rx="176" ry="68" transform={`rotate(${angle} 200 200)`} />
    if (design === 1)
      return (
        <rect
          key={i}
          x="76"
          y="76"
          width="248"
          height="248"
          transform={`translate(0 ${Math.sin(i * 0.19) * 40}) rotate(${angle / 2} 200 200)`}
        />
      )
    return (
      <ellipse
        key={i}
        cx={90 + 7 * i}
        cy={198 + Math.sin(i / 5) * 52}
        rx="72"
        ry="130"
        transform="rotate(-24 200 200)"
      />
    )
  })
  return (
    <svg className="print" viewBox="0 0 400 400" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth={design === 0 ? 3.6 : 3.2}>
        {lines}
      </g>
    </svg>
  )
}

function Festival({ stage, values }) {
  const [details, setDetails] = useState(false)
  const [day, setDay] = useState(0)
  const [count, setCount] = useState(1)
  const expanded = useRef(null)
  const listings = [
    ['Linocut studio', 'Ink on paper', 'Open editions'],
    ['Two-color risograph', 'Making a zine', 'Type on press']
  ]
  const poster = (
    <figure>
      <Print design={stage} />
    </figure>
  )
  const mark = (
    <div className="fair-logo">
      <svg viewBox="0 0 37 32" width="34" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <path key={i} transform={`translate(${10 * i} 0)`} d="M0 30 8 2h9L9 30z" fill="currentColor" />
        ))}
      </svg>
      Offprint
    </div>
  )
  return (
    <div className={'festival ' + pages[stage]} data-type={values[0]}>
      <style>{build(stage, values)}</style>
      <div className="fair-nav">
        {mark}
        <span>Rotterdam &nbsp; / &nbsp; 17–18 April 2027</span>
      </div>
      {stage === 0 && (
        <>
          <div className="spread">
            <div>
              <h1>
                Print <br />
                Week
              </h1>
              <p>Two days of independent publishing, small presses and live printing.</p>
              <button onClick={() => expanded.current.showModal()}>
                Plan your visit <Icon name="external" />
              </button>
            </div>
            {poster}
          </div>
          <div className="fair-row">
            <h2>Opening hours</h2>
            <span>Sat 10–18 &nbsp; / &nbsp; Sun 10–16</span>
          </div>
          <dialog ref={expanded} className="visit">
            <h2>Plan your visit</h2>
            <p>
              Offprint Hall, Rotterdam
              <br />
              17–18 April 2027
            </p>
            <p>The book fair opens at 10:00 both days. Arrive ten minutes early for workshops.</p>
            <button onClick={() => expanded.current.close()}>Close</button>
          </dialog>
        </>
      )}
      {stage === 1 && (
        <>
          <div className="lineup">
            <h1>Program</h1>
            <button onClick={() => setDay(day ? 0 : 1)}>
              {day ? 'Sunday' : 'Saturday'} <Icon name="next" />
            </button>
          </div>
          <div className="spread">
            {poster}
            <div className="events">
              {listings[day].map((entry, i) => (
                <div key={entry}>
                  <span>
                    {10 + i * 2}:00 &nbsp; / &nbsp; Studio {i + 1}
                  </span>
                  <h2>{entry}</h2>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
      {stage === 2 && (
        <>
          <h1>Tickets</h1>
          <div className="spread">
            <div className="ticket-order">
              <h2>Weekend pass</h2>
              <p>Both days of the fair and all open studios. Pick up your pass at the door.</p>
              <div className="counter">
                <button aria-label="Remove pass" disabled={count === 1} onClick={() => setCount(count - 1)}>
                  −
                </button>
                <output aria-label="Pass count">{count}</output>
                <button aria-label="Add pass" disabled={count === 8} onClick={() => setCount(count + 1)}>
                  +
                </button>
                <strong>€{count * 24}</strong>
              </div>
              <button onClick={() => setDetails(!details)}>
                {details ? 'Hide details' : 'Pass details'} <Icon name={details ? 'minus' : 'plus'} />
              </button>
              {details && <p>Workshops require a separate booking.</p>}
            </div>
            {poster}
          </div>
        </>
      )}
    </div>
  )
}

export function Studio({ ExportDialog }) {
  const [stage, setStage] = useState(0)
  const [edits, setEdits] = useState(original)
  const [first, setFirst] = useState([])
  const [second, setSecond] = useState([])
  const [excluded, setExcluded] = useState([])
  const [raw, setRaw] = useState(false)
  const dialog = useRef(null)
  const [rejected, setRejected] = useState([])
  const [defaults, setDefaults] = useState([])
  const proposed = [...first, ...second].filter((r) => !rejected.includes(indexOf(r)))
  const disputes = project(2, proposed).conflicts
  const approved = proposed.filter((r) => r.origin === 'home' || !defaults.includes(indexOf(r)))
  for (const index of defaults) {
    const prior = first.find((r) => indexOf(r) === index)
    const change = second.find((r) => indexOf(r) === index)
    revise(approved, [{ ...change, from: prior.to }])
  }
  const suggestions = project(2, approved)
  const last = stage === 2
  const enabled = suggestions.hits.filter((h) => !excluded.includes(h.index))
  const ticket = original.map((value, i) => (excluded.includes(i) ? value : suggestions.values[i]))
  const values = last ? ticket : edits
  const changed = values.some((v, i) => v !== original[i])
  const pick = (i, v) => {
    setEdits(edits.map((s, k) => (k === i ? v : s)))
    setRaw(false)
  }
  function next() {
    setRaw(false)
    if (stage === 0) {
      const r = remember(0, edits)
      setFirst(r)
      setEdits(project(1, r).values)
    } else {
      setSecond(remember(1, edits))
      setRejected(first.map(indexOf).filter((i) => edits[i] === original[i]))
      setExcluded([])
    }
    setStage(stage + 1)
  }
  function back(to) {
    setRaw(false)
    setDefaults([])
    setStage(to)
    const list = to === 0 ? first : second
    setEdits(original.map((v, i) => list.find((r) => indexOf(r) === i)?.to ?? v))
  }
  function restart() {
    setStage(0)
    setDefaults([])
    setRaw(false)
    setEdits(original)
    setFirst([])
    setSecond([])
    setExcluded([])
    setRejected([])
  }
  const retained = approved.filter((r) => enabled.some((h) => h.index === indexOf(r)))
  return (
    <>
      <main className="studio">
        <aside>
          <div className="steps">
            {names.map((name, i) => (
              <React.Fragment key={name}>
                {i > 0 && <span aria-hidden="true">/</span>}
                <button
                  aria-current={stage === i ? 'step' : undefined}
                  disabled={i >= stage}
                  onClick={() => back(i)}
                >
                  {name}
                </button>
              </React.Fragment>
            ))}
          </div>
          <h1>{['Edit the site.', 'Keep this look?', 'Review the tickets page.'][stage]}</h1>
          <p>
            {
              [
                'Change the home page. The skill will try your edits on the program.',
                'These changes came from the home page. Keep them or make a different choice.',
                'Choose which edits to keep in your skill.'
              ][stage]
            }
          </p>
          {!last ? (
            choices.map(({ name, picks, prop }, i) => (
              <div className="control" key={prop}>
                <div className="line">
                  {name}
                  {i === 1 && <span>{inks.find((x) => x[1] === edits[i])[0]}</span>}
                </div>
                <div className={i === 1 ? 'inks' : 'choice'} role="group" aria-label={name}>
                  {picks.map(([label, value]) => (
                    <button
                      key={value}
                      aria-pressed={edits[i] === value}
                      aria-label={label}
                      style={
                        i === 1
                          ? { background: value }
                          : i === 0
                            ? { fontFamily: value }
                            : i === 2
                              ? { borderRadius: value }
                              : {}
                      }
                      title={label}
                      onClick={() => pick(i, value)}
                    >
                      {i === 1 ? edits[i] === value && <Icon name="check" size={23} /> : label}
                    </button>
                  ))}
                </div>
              </div>
            ))
          ) : (
            <div className="rules">
              {suggestions.hits.map(({ index, rule, examples }) => {
                const c = choices[index]
                return (
                  <label key={index}>
                    <input
                      type="checkbox"
                      checked={!excluded.includes(index)}
                      onChange={(e) => {
                        setRaw(false)
                        setExcluded(
                          e.target.checked ? excluded.filter((k) => k !== index) : [...excluded, index]
                        )
                      }}
                    />
                    <span>
                      <b>{c.name}</b> · {c.picks.find((p) => p[1] === rule.to)?.[0]}
                      <small>
                        {defaults.includes(index)
                          ? 'New default'
                          : examples === 2
                            ? 'Home and program'
                            : rule.origin === 'program'
                              ? 'Program only'
                              : 'Home only'}
                      </small>
                    </span>
                  </label>
                )
              })}
              {[...disputes].map((i) => {
                const c = choices[i]
                const label = (rules) =>
                  c.picks.find((p) => p[1] === rules.find((r) => indexOf(r) === i).to)[0]
                const active = defaults.includes(i)
                return (
                  <div className="exception" key={i}>
                    <b>{c.name}</b>
                    <p>
                      Home uses {label(first)}. Program uses {label(second)}.
                    </p>
                    <button
                      className="link"
                      aria-pressed={active}
                      onClick={() => {
                        setRaw(false)
                        setExcluded(excluded.filter((k) => k !== i))
                        setDefaults(active ? defaults.filter((k) => k !== i) : [...defaults, i])
                      }}
                    >
                      {active ? 'Undo new default' : 'Use ' + label(second) + ' as default'}
                    </button>
                  </div>
                )
              })}
              {rejected.map((i) => (
                <p className="exception" key={i}>
                  {choices[i].name} differed between pages. Kept the original.
                </p>
              ))}
              {!suggestions.hits.length && (
                <button className="link" onClick={() => back(1)}>
                  Review program edits
                </button>
              )}
            </div>
          )}
          <div className="actions">
            {last ? (
              <button
                className="primary"
                disabled={!enabled.length}
                onClick={() => dialog.current.showModal()}
              >
                <Icon name="code" />
                View SKILL.md
              </button>
            ) : (
              <button
                className="primary"
                onClick={() =>
                  stage === 0 && !changed
                    ? (setEdits(['Georgia', inks[2][1], '40px', 'uppercase']), setRaw(false))
                    : next()
                }
              >
                {stage === 0 ? (changed ? 'Try on program' : 'Use example edits') : 'Try on tickets'}{' '}
                <Icon name="next" />
              </button>
            )}
            {(stage > 0 || changed) && (
              <button className="link" onClick={restart}>
                <Icon name="reset" size={17} />
                Start over
              </button>
            )}
          </div>
        </aside>
        <section className="stage" aria-label="Site preview">
          <div className="tools">
            <div className="choice" role="group" aria-label="Site version">
              <button aria-pressed={raw} onClick={() => setRaw(true)}>
                Original
              </button>
              <button aria-pressed={!raw} onClick={() => setRaw(false)}>
                {stage === 0 ? 'Edited' : 'With edits'}
              </button>
            </div>
            <code>{pages[stage]}.css</code>
          </div>
          <div className="paper">
            <div className="sheet">
              <Festival key={stage} stage={stage} values={raw ? original : values} />
            </div>
          </div>
        </section>
      </main>
      <ExportDialog dialog={dialog} rules={retained} />
    </>
  )
}
