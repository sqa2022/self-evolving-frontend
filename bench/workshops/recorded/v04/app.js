'use strict';

const $ = selector => document.querySelector(selector);
const workshops = [...window.classes].sort((a, b) => a.start.localeCompare(b.start));
const key = 'wren-works.open-yard.2027';
const money = p => '£' + (p / 100).toFixed(p % 100 ? 2 : 0);
const chosen = new Set();
const picks = () => workshops.filter(w => chosen.has(w.id));
const clash = w => picks().find(p => p !== w && p.start < w.end && w.start < p.end);
const mobile = matchMedia('(max-width: 56em)');
let track = 'All';
let local = true;
let saved;
try {
  saved = localStorage.getItem(key);
} catch {
  local = false;
}
let ids = [];
try {
  const parsed = JSON.parse(saved);
  if (Array.isArray(parsed)) ids = parsed;
} catch {
  // An incomplete record can be replaced with the current plan.
}
for (const w of workshops) {
  if (ids.includes(w.id) && w.seats > 0 && !clash(w)) chosen.add(w.id);
}

function save() {
  try {
    if (local) localStorage.setItem(key, JSON.stringify([...chosen]));
  } catch {
    local = false;
  }
  $('#note').textContent = (local ? 'Saved on this device.' : 'Storage is blocked. Your plan lasts until you reload.') +
    ' Adding a workshop doesn’t reserve a seat.';
}

function trackLabel(el, name) {
  if (['Print', 'Clay', 'Fibre'].includes(name)) {
    const ns = 'http://www.w3.org/2000/svg';
    const icon = document.createElementNS(ns, 'svg');
    const symbol = document.createElementNS(ns, 'use');
    symbol.setAttribute('href', '#' + name.toLowerCase());
    icon.classList.add('mark');
    icon.setAttribute('aria-hidden', 'true');
    icon.append(symbol);
    el.append(icon);
  }
  el.append(name);
}

for (const name of new Set(['All', ...workshops.map(w => w.track)])) {
  const filter = document.createElement('button');
  filter.dataset.track = name;
  trackLabel(filter, name);
  filter.onclick = () => {
    track = name;
    filterList();
  };
  $('#filters').append(filter);
}
$('[data-available]').onchange = filterList;

const items = workshops.map((w, i) => {
  const row = $('#row').content.firstElementChild.cloneNode(true);
  const find = s => row.querySelector(s);
  row.dataset.session = w.id;
  find('.times strong').textContent = w.start;
  find('.times span').textContent = 'to ' + w.end;
  find('h3').textContent = w.title;
  trackLabel(find('.track'), w.track);
  find('.teacher').textContent = w.teacher;
  find('.price strong').textContent = w.pence ? money(w.pence) : 'Free';
  find('.price span').textContent = w.seats ? w.seats + (w.seats === 1 ? ' place left' : ' places left') : 'No places left';
  const reason = find('.conflict');
  reason.id = 'reason-' + i;
  const add = find('.add');
  add.dataset.add = w.id;
  add.onclick = () => {
    if (chosen.has(w.id)) remove(w);
    else if (w.seats > 0 && !clash(w)) {
      chosen.add(w.id);
      refresh(w.title + ' added.');
    }
  };
  $('#list').append(row);
  return {w, row, add, reason};
});

function filterList(announce = true) {
  const hide = $('[data-available]').checked;
  let count = 0;
  for (const button of $('#filters').children) {
    button.setAttribute('aria-pressed', button.dataset.track === track);
  }
  for (const {w, row} of items) {
    row.hidden = (track !== 'All' && w.track !== track) || (hide && !w.seats);
    if (!row.hidden) count++;
  }
  $('#none').hidden = count > 0;
  if (announce) $('[role=status]').textContent = count + (count === 1 ? ' workshop shown.' : ' workshops shown.');
}

function remove(w, button) {
  const controls = [...document.querySelectorAll('[data-remove]')];
  const index = controls.indexOf(button);
  chosen.delete(w.id);
  refresh(w.title + ' removed.');
  if (index !== -1) {
    const remaining = document.querySelectorAll('[data-remove]');
    const target = remaining[index] || remaining[index - 1] || $(mobile.matches ? '#toggle' : '#day');
    target.focus();
  }
}

function planEntry(w) {
  const entry = document.createElement('li');
  const text = document.createElement('div');
  const time = document.createElement('span');
  time.textContent = w.start + '–' + w.end + ' · ' + (w.pence ? money(w.pence) : 'Free');
  text.append(time, w.title);
  const button = document.createElement('button');
  button.dataset.remove = w.id;
  button.setAttribute('aria-label', 'Remove ' + w.title);
  button.textContent = '×';
  button.onclick = () => remove(w, button);
  entry.append(text, button);
  return entry;
}

function refresh(message) {
  save();
  for (const {w, row, add, reason} of items) {
    const active = chosen.has(w.id);
    const other = w.seats && clash(w);
    reason.hidden = !other;
    reason.textContent = other ? 'Clashes with ' + other.title : '';
    add.disabled = !w.seats || !!other;
    add.textContent = active ? '✓ Added' : !w.seats ? 'Full' : other ? 'Clash' : '+ Add';
    add.setAttribute('aria-pressed', active);
    add.setAttribute('aria-label', active ? 'Added ' + w.title + '. Remove from my day' : add.textContent + ' ' + w.title);
    if (other) add.setAttribute('aria-describedby', reason.id);
    else add.removeAttribute('aria-describedby');
    row.classList.toggle('selected', active);
  }
  const cost = money(picks().reduce((sum, w) => sum + w.pence, 0));
  const unit = chosen.size === 1 ? 'workshop' : 'workshops';
  $('[data-count]').textContent = chosen.size;
  $('#unit').textContent = unit;
  $('[data-total]').textContent = cost;
  $('#empty').hidden = chosen.size > 0;
  $('#plan').replaceChildren(...picks().map(planEntry));
  const summary = chosen.size + ' ' + unit + ', ' + cost;
  $('#toggle').setAttribute('aria-label', 'My day, ' + summary);
  if (message) $('[role=status]').textContent = message + ' My day, ' + summary + '.' + (local ? '' : ' Storage blocked.');
}

const ticket = $('#ticket');
const toggle = $('#toggle');
function expand(open) {
  ticket.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', open);
}
toggle.onclick = () => expand(!ticket.classList.contains('open'));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && ticket.classList.contains('open')) {
    expand(false);
    toggle.focus();
  }
});
for (const event of ['focusin', 'pointerdown']) {
  document.addEventListener(event, e => {
    if (!ticket.contains(e.target)) expand(false);
  });
}
mobile.addEventListener('change', () => expand(false));
new ResizeObserver(() => {
  document.documentElement.style.setProperty('--bar', $('.summary').offsetHeight + 'px');
}).observe($('.summary'));

filterList(false);
refresh(ids.length !== chosen.size ? 'Unavailable workshops were removed.' : '');
