import React from 'react'

const bundles = [
  ['editor.js', '184 KB', '51 KB', [15, 14, 12, 15, 13, 16, 15, 11, 13, 7, 6, 5]],
  ['search.js', '92 KB', '29 KB', [13, 10, 12, 8, 7, 9, 8, 11, 12, 17, 13, 14]],
  ['runtime.js', '38 KB', '14 KB', [10, 12, 11, 8, 9, 10, 10, 8, 5, 9, 9, 8]],
  ['theme.css', '23 KB', '7 KB', [12, 16, 11, 15, 8, 7, 10, 5, 7, 4, 6, 4]],
  ['icons.svg', '19 KB', '6 KB', [10, 12, 13, 10, 9, 12, 14, 17, 17, 13, 15, 14]]
]
const jobs = [
  ['Compiler', '28s', '182', [15, 13, 13, 18, 12, 12, 11, 8, 10, 6, 10, 9]],
  ['Renderer', '94s', '86', [13, 6, 11, 8, 11, 6, 9, 11, 7, 10, 12, 17]],
  ['Integration', '128s', '34', [16, 16, 14, 15, 15, 12, 8, 11, 8, 6, 3, 7]],
  ['Browser', '56s', '24', [8, 12, 12, 10, 11, 10, 11, 8, 9, 6, 8, 8]],
  ['CLI', '13s', '9', [10, 10, 7, 8, 12, 15, 13, 14, 11, 12, 12, 15]]
]

export const defaults = {
  tables: { padding: 15, caps: true, right: false },
  forms: { radius: 9, bold: false, hints: true }
}
export const examples = {
  tables: { padding: 7, caps: false, right: true },
  forms: { radius: 3, bold: true, hints: false }
}
export const labels = { tables: ['Bundle size', 'Test runs'], forms: ['Workspace', 'Deployments'] }

export function Icon({ name, size = 20 }) {
  const paths = {
    table: 'M3 4h18v16H3z M3 9h18M3 14.5h18M10 9v11',
    form: 'M4 4h8M4 8h16v5H4zM4 17h6M4 21h16',
    code: 'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
    back: 'M20 12H4M11 5l-7 7 7 7',
    next: 'M4 12h16M13 5l7 7-7 7',
    reset: 'M3 5v6h6M3.6 10a8.6 8.6 0 1 1 1.1 7',
    archive: 'M4 9h16v11H4zM3 4h18v5H3zM9 13h6',
    branch: 'M6 3v12m0 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm12-12a3 3 0 1 0 0 6 3 3 0 1 0 0-6Zm0 6C18 17 7 13 7 16',
    close: 'M6 6l12 12M6 18 18 6',
    desktop: 'M3 4h18v13H3zM9 21h6M12 17v4',
    mobile: 'M6 2h12v20H6zM11 18h2',
    download: 'M12 3v12M6 9l6 6 6-6M4 16v5h16v-5',
    file: 'M5 3h9l5 5v13H5zM14 3v5h5M9 12h6M9 16h4',
    run: 'M8 6l10 6-10 6z',
    check: 'M4 12l5 5L20 6',
    external: 'M6 18 18 6M7 6h11v11',
    minus: 'M5 12h14',
    plus: 'M5 12h14M12 5v14'
  }
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  )
}

function Spark({ points }) {
  const x = (points.length - 1) * 9
  const path = 'M' + points.map((y, i) => i * 9 + ' ' + y).join(' L')
  return (
    <svg className="spark" viewBox="0 0 104 24" aria-hidden="true">
      <path d={path + ' V23 H0 Z'} fill="currentColor" opacity=".09" />
      <path d={path} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" fill="none" />
      <circle cx={x} cy={points.at(-1)} r="2.8" fill="currentColor" />
    </svg>
  )
}

function Table({ second, values }) {
  const headings = second
    ? ['Suite', 'Last 12 runs', 'Time', 'Tests']
    : ['File', 'Last 12 builds', 'Raw', 'Gzip']
  return (
    <table
      style={{
        '--pad': values.padding + 'px',
        '--case': values.caps ? 'uppercase' : 'none',
        '--align': values.right ? 'right' : 'left'
      }}
    >
      <thead>
        <tr>
          {headings.map((s) => (
            <th key={s} scope="col">
              {s}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {(second ? jobs : bundles).map(([name, one, two, points]) => (
          <tr key={name}>
            <td>
              <span>
                <Icon name={second ? 'run' : 'file'} size={18} />
                {name}
              </span>
            </td>
            <td aria-label={points.join(', ')}>
              <Spark points={points} />
            </td>
            <td>{one}</td>
            <td>{two}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

const fields = [
  [
    ['Workspace name', 'Studio', 'Enter your workspace name.'],
    ['Default branch', 'main', 'Select the default branch.'],
    ['Log retention', '30 days', 'Older build logs are deleted permanently.']
  ],
  [
    ['Project name', 'Runtime', 'Enter your project name.'],
    ['Build command', 'npm run build', 'Enter the build command.'],
    ['Preview access', 'Team only', 'Changing access also affects existing preview links.']
  ]
]

function Form({ second, values, prefix }) {
  return (
    <form
      onSubmit={(e) => e.preventDefault()}
      style={{ '--radius': values.radius + 'px', '--weight': values.bold ? 600 : 400 }}
    >
      {fields[+second].map(([name, value, description], index) => {
        const id = prefix + '-field-' + index
        const show = values.hints || index === 2
        return (
          <div className="field" key={name}>
            <label htmlFor={id}>{name}</label>
            <input id={id} defaultValue={value} aria-describedby={show ? id + '-help' : undefined} />
            {show && <p id={id + '-help'}>{description}</p>}
          </div>
        )
      })}
    </form>
  )
}

export function Fixture({ topic, second = false, values = defaults[topic], prefix = 'preview' }) {
  return (
    <div className="fixture">
      <div className="page-title">
        <h2>{labels[topic][+second]}</h2>
        <span>
          <Icon name="branch" size={17} />
          main
        </span>
      </div>
      {topic === 'tables' ? (
        <Table second={second} values={values} />
      ) : (
        <Form second={second} values={values} prefix={prefix} />
      )}
    </div>
  )
}
