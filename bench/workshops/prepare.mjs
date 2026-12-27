import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const classes = [
  ['linocut', 'Two-colour linocut', 'Print', 'Inez Wu', '09:00', '10:30', 1800, 2],
  ['raku', 'Glazing for raku', 'Clay', 'Kit Rowan', '09:30', '11:00', 2500, 8],
  ['kintsugi', 'A second life for broken bowls', 'Clay', 'Tess Ma', '10:30', '12:00', 2250, 1],
  ['loom', 'Pocket loom', 'Fibre', 'Sol Avery', '11:00', '12:30', 1400, 0],
  ['letter', 'Letterpress postcards', 'Print', 'Mina Cole', '13:00', '14:30', 1275, 5],
  ['mend', 'Visible mending', 'Fibre', 'Jo Hart', '14:00', '15:00', 0, 4],
  ['coil', 'Coil a planter', 'Clay', 'Tess Ma', '15:00', '16:30', 2400, 3],
  ['indigo', 'Indigo dye bath', 'Fibre', 'Kai Fox', '15:30', '17:00', 1900, 2]
].map(([id, title, track, teacher, start, end, pence, seats]) => ({
  id,
  title,
  track,
  teacher,
  start,
  end,
  pence,
  seats
}))

export const brief = `Build the public workshop planner for Open Yard, a one-day open studio at Wren Works in Leeds on Saturday 18 September 2027. Start from a blank page. Give it the character of a printed programme and make it easy to plan a day on a phone. Use natural English. No marketing filler. Make the visual decisions yourself.

Load ./classes.js before your code. It supplies window.classes. Show every workshop in time order with tutor, track, hours, price in pounds and availability. People can filter by track and hide full sessions. They can add a workshop to a personal shortlist and remove it even while other tracks are filtered out. Always show the number chosen and the total cost. The plan is local and does not reserve a seat.

Block full sessions and time clashes across tracks. Show why something is unavailable. Back-to-back sessions are fine. Keep the plan through a reload. If the schedule changes, drop unavailable selections, use current prices and keep valid choices. It must still work in memory if storage is blocked. Make controls usable by keyboard, keep focus when the list changes, announce updates and make long titles and large text fit on small screens.

Deliver index.html, styles.css and app.js. Use the local skill. It must open directly from disk with no dependencies, remote requests or build step. Use only original work, CSS and inline SVG. Do not copy code or assets from the supplied skill. Verify in a browser.

For our test harness put these attributes on the real controls. Use [data-track="All"] and one control per named track with data-track equal to its name. Use [data-available] for the hide-full toggle. Each listing has data-session equal to the class ID and its add control has data-add equal to that ID. Each plan removal control has data-remove equal to its ID. Keep [data-count] and [data-total] as visible text.`

export const dataFile = (items) => 'window.classes = ' + JSON.stringify(items, null, 2) + ';\n'
export function prepare(dir) {
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'TASK.md'), brief + '\n', { flag: 'wx' })
  writeFileSync(join(dir, 'classes.js'), dataFile(classes), { flag: 'wx' })
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  prepare(resolve(process.argv[2]))
