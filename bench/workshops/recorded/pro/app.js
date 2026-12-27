'use strict';
const get = selector => document.querySelector(selector);
const make = (tag, style, label) => {
  const node = document.createElement(tag);
  node.className = style;
  if (label !== undefined) node.textContent = label;
  return node;
};
const pounds = p => '£' + (p / 100).toFixed(p % 100 ? 2 : 0);
const hours = item => item.start + '–' + item.end;
const key = 'open-yard:2027-09-18';
const sessions = [...window.classes].sort((a,b) => a.start.localeCompare(b.start));
const plan = new Set();
const clash = item => [...plan].find(other => item !== other && item.start < other.end && item.end > other.start);
const available = get('[data-available]');
const tracks = get('#tracks');
const chosen = get('#chosen');
const statusLine = get('[role=status]');
let track = 'All';

function memoryOnly() {
  get('#note').textContent = 'Storage is blocked. Your plan lasts until you reload. It doesn’t reserve a place.';
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify([...plan].map(item => item.id)));
  } catch {
    memoryOnly();
  }
}
let saved = [];
try {
  const ids = JSON.parse(localStorage.getItem(key));
  if (Array.isArray(ids)) saved = ids;
} catch { memoryOnly(); }
for (const id of saved) {
  const item = sessions.find(row => row.id === id);
  if (item && item.seats > 0 && !clash(item)) plan.add(item);
}
if (saved.length !== plan.size) save();

for (const name of new Set(['All', ...sessions.map(item => item.track)])) {
  const button = make('button', 'tab', name);
  button.dataset.track = name;
  button.addEventListener('click', () => {
    track = name;
    filter();
  });
  tracks.append(button);
}
available.addEventListener('change', () => filter());

const rows = sessions.map((item,index) => {
  const row = make('li', 'session');
  row.dataset.session = item.id;
  const when = make('div', 'when');
  const category = make('span', 'track', item.track);
  category.dataset.kind = item.track;
  when.append(make('strong','hours',hours(item)), category);
  const details = make('div', 'details');
  const reason = make('p', 'reason');
  reason.id = 'reason-' + index;
  details.append(make('h3','',item.title),make('p','teacher','with ' + item.teacher),reason);
  const cost = make('div', 'cost');
  const places = item.seats === 1 ? '1 place left' : item.seats + ' places left';
  cost.append(make('strong','',item.pence ? pounds(item.pence) : 'Free'),make('p','places',item.seats ? places : 'No places left'));
  const button = make('button', 'add');
  button.dataset.add = item.id;
  button.addEventListener('click', () => {
    if (!item.seats || clash(item)) return;
    if (plan.has(item)) remove(item, false);
    else {
      plan.add(item);
      refresh(item.title + ' added.');
    }
  });
  row.append(when, details, cost, button);
  get('#sessions').append(row);
  return {row, item, button, reason};
});

function filter(announce = true) {
  let count = 0;
  for (const button of tracks.children) button.setAttribute('aria-pressed', button.dataset.track === track);
  for (const {item, row} of rows) {
    row.hidden = (track !== 'All' && track !== item.track) || (available.checked && !item.seats);
    if (!row.hidden) count++;
  }
  get('#empty').hidden = count > 0;
  get('#shown').textContent = '(' + count + ')';
  if (announce) statusLine.textContent = track + '. Showing ' + count + (count === 1 ? ' workshop.' : ' workshops.');
}

function remove(item, fromList) {
  const index = sessions.filter(s => plan.has(s)).indexOf(item);
  plan.delete(item);
  refresh(item.title + ' removed.');
  if (fromList) {
    const buttons = chosen.querySelectorAll('button');
    (buttons[index] || buttons[index - 1] || get('#plan')).focus();
  }
}

function refresh(message) {
  chosen.replaceChildren();
  let total = 0;
  for (const {row, item, button, reason} of rows) {
    const selected = plan.has(item);
    const conflict = item.seats > 0 && clash(item);
    button.disabled = !item.seats || !!conflict;
    button.textContent = selected ? '✓ Added' : !item.seats ? 'Full' : conflict ? 'Clash' : '+ Add';
    button.setAttribute('aria-label', (selected ? 'Remove ' : button.disabled ? button.textContent + ' · ' : 'Add ') + item.title);
    button.setAttribute('aria-pressed', selected);
    reason.textContent = conflict ? 'Clashes with ' + conflict.title + ' (' + hours(conflict) + ')' : '';
    if (conflict) button.setAttribute('aria-describedby', reason.id);
    else button.removeAttribute('aria-describedby');
    row.classList.toggle('full', !item.seats);
    if (!selected) continue;
    total += item.pence;
    const entry = make('li','entry');
    const summary = make('div','');
    summary.append(make('p','slot',hours(item) + ' · ' + pounds(item.pence)),make('strong','',item.title));
    const removeButton = make('button','remove','×');
    removeButton.dataset.remove = item.id;
    removeButton.setAttribute('aria-label', 'Remove ' + item.title);
    removeButton.addEventListener('click', () => remove(item, true));
    entry.append(summary, removeButton);
    chosen.append(entry);
  }
  get('#hint').hidden = !!plan.size;
  get('[data-count]').textContent = plan.size;
  get('[data-total]').textContent = pounds(total);
  if (message) {
    save();
    statusLine.textContent = message + ' ' + plan.size + ' chosen. Total ' + pounds(total) + '.';
  }
}
filter(false);
refresh();
if (plan.size !== saved.length) statusLine.textContent = 'Programme updated. Unavailable workshops were removed from your plan.';

const summary = get('.summary');
new ResizeObserver(() => {
  document.documentElement.style.setProperty('--bar', summary.offsetHeight + 'px');
}).observe(summary);
document.addEventListener('focusin', event => {
  const target = event.target;
  if (target === summary || !target.matches(':focus-visible') || getComputedStyle(summary).position !== 'fixed') return;
  if (target.getBoundingClientRect().bottom > summary.getBoundingClientRect().top - 6) {
    target.scrollIntoView({block:'center'});
  }
});
