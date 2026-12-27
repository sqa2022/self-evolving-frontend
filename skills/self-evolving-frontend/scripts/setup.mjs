import { lstatSync, readFileSync, writeFileSync } from 'node:fs'

export const reminder = [
  '<!-- self-evolving-frontend:begin -->',
  'For frontend changes, use $self-evolving-frontend if installed. Read the project’s',
  'approved preferences before editing, respect page-specific exceptions, and check',
  'the finished UI. Ask before saving a new preference or enabling ongoing tracking.',
  '<!-- self-evolving-frontend:end -->'
].join('\n')

export function setup(write) {
  const file = 'AGENTS.md'
  const info = lstatSync(file, { throwIfNoEntry: false })
  if (info && (!info.isFile() || info.nlink > 1 || info.size > 500000))
    throw Error('Choose a regular AGENTS.md file under 500 KB, without links.')
  const data = info ? readFileSync(file, 'utf8') : ''
  const normalized = data.replaceAll('\r\n', '\n')
  if (normalized.includes(reminder))
    return { changed: false, message: 'Frontend instructions already present.' }
  if (normalized.includes('<!-- self-evolving-frontend:'))
    throw Error('Existing instructions were edited. Review AGENTS.md manually.')
  const eol = data.includes('\r\n') ? '\r\n' : '\n'
  const prefix = !data || normalized.endsWith('\n\n') ? '' : normalized.endsWith('\n') ? eol : eol + eol
  if (!write)
    return {
      changed: false,
      preview: reminder,
      message: reminder + '\nRun init --write to append this to AGENTS.md.'
    }
  writeFileSync(file, prefix + reminder.replaceAll('\n', eol) + eol, { flag: info ? 'a' : 'wx' })
  return { changed: true, message: 'Added a frontend reminder to AGENTS.md. Tracking is unchanged.' }
}
