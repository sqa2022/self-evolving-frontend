'use strict';

const find = selector => document.querySelector(selector);
const key = 'open-yard.2027.plan';
const workshops = [...window.classes].sort((a,b) => a.start.localeCompare(b.start));
const chosen = new Set();
const rows = new Map();
const filters = new Map();
const hideFull = find('[data-available]');
const list = find('#chosen');
const notice = find('#status');
let currentTrack = 'All';
let persistent = true;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function money(pence) {
  return '£' + (pence / 100).toFixed(pence % 100 ? 2 : 0);
}

function timeOf(item) {
  return item.start + '–' + item.end;
}

function clash(item) {
  return workshops.find(other => chosen.has(other.id) && item.id !== other.id &&
    item.start < other.end && item.end > other.start);
}

function save() {
  try {
    localStorage.setItem(key, JSON.stringify([...chosen]));
  } catch {
    persistent = false;
  }
  if (!persistent) find('#storage').textContent = 'Storage unavailable. This plan lasts until you reload.';
}

// Keep earlier choices first if an updated timetable introduces a clash.
function restore() {
  let ids = [];
  try {
    const value = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(value)) ids = value;
  } catch (error) {
    if (!(error instanceof SyntaxError)) persistent = false;
  }
  for (const id of ids) {
    const item = workshops.find(entry => entry.id === id);
    if (item && item.seats > 0 && !clash(item)) chosen.add(id);
  }
  save();
  if (chosen.size < ids.length) {
    find('#note').prepend('Some saved workshops are no longer available together. ');
  }
}

function buildFilters() {
  const tracks = new Set(['All', ...workshops.map(item => item.track)]);
  for (const track of tracks) {
    const button = element('button', track);
    button.dataset.track = track;
    button.addEventListener('click', () => {
      currentTrack = track;
      update();
    });
    filters.set(track, button);
    find('#tracks').append(button);
  }
  hideFull.addEventListener('change', () => update());
}

function createRow(item, index) {
  const row = element('article');
  row.dataset.session = item.id;
  const when = element('div', undefined, 'when');
  const track = element('span', item.track, 'track');
  track.dataset.kind = item.track;
  when.append(element('span', timeOf(item)), track);

  const about = element('div', undefined, 'about');
  const reason = element('p', undefined, 'reason');
  reason.id = 'reason-' + index;
  about.append(element('h3', item.title), element('p', 'with ' + item.teacher), reason);

  const price = element('div', undefined, 'price');
  const seats = item.seats ? item.seats + (item.seats === 1 ? ' seat left' : ' seats left') : 'No seats left';
  price.append(element('b', item.pence ? money(item.pence) : 'Free'), element('span', seats));
  const button = element('button');
  button.dataset.add = item.id;
  button.addEventListener('click', () => {
    if (chosen.has(item.id)) {
      remove(item);
    } else if (item.seats > 0 && !clash(item)) {
      chosen.add(item.id);
      save();
      update('Added ' + item.title + '.');
    }
    // Keep the activating control in view as the mobile list grows above it.
    if (document.activeElement === button) button.scrollIntoView({block:'nearest'});
  });
  row.append(when, about, price, button);
  find('#sessions').append(row);
  rows.set(item.id, {row, reason, button});
}

function remove(item, fromPlan = false) {
  const index = [...list.children].findIndex(child => child.dataset.id === item.id);
  chosen.delete(item.id);
  save();
  update('Removed ' + item.title + '.');
  if (fromPlan) {
    const next = list.children[index] || list.lastElementChild;
    const old = rows.get(item.id);
    const target = next ? next.querySelector('button') :
      old.row.hidden ? filters.get(currentTrack) : old.button;
    target.focus();
    target.scrollIntoView({block:'nearest'});
  }
}

function renderPlan(plan) {
  list.replaceChildren();
  for (const item of plan) {
    const line = element('li');
    line.dataset.id = item.id;
    const info = element('div');
    info.append(element('span', timeOf(item) + ' · ' + (item.pence ? money(item.pence) : 'Free')),
      element('h3', item.title));
    const button = element('button', '×');
    button.dataset.remove = item.id;
    button.setAttribute('aria-label', 'Remove ' + item.title + ' from my plan');
    button.addEventListener('click', () => remove(item, true));
    line.append(info, button);
    list.append(line);
  }
  find('#empty').hidden = !!plan.length;
  find('.summary').classList.toggle('populated', !!plan.length);
  find('[data-count]').textContent = plan.length;
  const cost = money(plan.reduce((sum, item) => sum + item.pence, 0));
  find('[data-total]').textContent = cost;
  return plan.length + ' chosen. Total ' + cost + '.';
}

function update(message) {
  for (const [name, button] of filters) button.setAttribute('aria-pressed', name === currentTrack);
  let count = 0;
  for (const item of workshops) {
    const {row, reason, button} = rows.get(item.id);
    row.hidden = (currentTrack !== 'All' && item.track !== currentTrack) ||
      (hideFull.checked && !item.seats);
    if (!row.hidden) count++;
    const selected = chosen.has(item.id);
    const conflict = item.seats && clash(item);
    row.classList.toggle('selected', selected);
    button.disabled = !item.seats || !!conflict;
    button.textContent = selected ? '✓ Added' : !item.seats ? 'Full' : conflict ? 'Clash' : '+ Add';
    const action = selected ? 'Added, remove ' : !item.seats ? 'Full, ' : conflict ? 'Clash, ' : 'Add ';
    button.setAttribute('aria-label', action + item.title);
    button.setAttribute('aria-pressed', selected);
    reason.hidden = !conflict;
    reason.textContent = conflict ? 'Clashes with ' + conflict.title + ' (' + timeOf(conflict) + ').' : '';
    if (conflict) button.setAttribute('aria-describedby', reason.id);
    else button.removeAttribute('aria-describedby');
  }
  find('#number').textContent = count;
  find('#none').hidden = !!count;
  if (message) {
    notice.textContent = message + ' ' + renderPlan(workshops.filter(item => chosen.has(item.id)));
  } else {
    notice.textContent = currentTrack + ', ' + count + (count === 1 ? ' workshop' : ' workshops') + ' shown.';
  }
}

find('#jump').addEventListener('click', () => {
  list.querySelector('button')?.focus({preventScroll:true});
  list.scrollIntoView({block:'start'});
});

restore();
buildFilters();
workshops.forEach(createRow);
renderPlan(workshops.filter(item => chosen.has(item.id)));
update();
