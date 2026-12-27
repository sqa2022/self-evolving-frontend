(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const key = 'open-yard:2027-09-18:plan';
  const sessions = [...window.classes].sort((a, b) => a.start.localeCompare(b.start));
  const tracks = ['All', ...new Set(sessions.map(item => item.track))];
  const filters = $('#tracks');
  const hideFull = $('[data-available]');
  const choices = $('#choices');
  const status = $('[role=status]');
  const rows = new Map();
  let current = 'All';
  let plan = [];
  let storageOK = true;

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  const hours = s => s.start + '–' + s.end;
  const price = p => '£' + (p / 100).toFixed(p % 100 ? 2 : 0);
  const clash = s => plan.find(other => other !== s && s.start < other.end && other.start < s.end);
  const verb = n => n === 1 ? 'workshop' : 'workshops';
  const cost = () => price(plan.reduce((sum, item) => sum + item.pence, 0));
  const total = () => plan.length + ' ' + verb(plan.length) + ', ' + cost() + '.';

  function memoryOnly() {
    storageOK = false;
    $('#storage').textContent = 'Storage is blocked. Your plan lasts until you reload or close this page. It doesn’t reserve a place.';
  }
  function save() {
    if (!storageOK) return;
    try {
      localStorage.setItem(key, JSON.stringify(plan.map(item => item.id)));
    } catch {
      memoryOnly();
    }
  }
  function restore() {
    let raw;
    try {
      raw = localStorage.getItem(key);
    } catch {
      memoryOnly();
      return;
    }
    if (!raw) return;
    let ids;
    try {
      ids = JSON.parse(raw);
    } catch {
      ids = [];
    }
    if (!Array.isArray(ids)) return;
    const wanted = new Set(ids);
    for (const s of sessions) {
      if (wanted.has(s.id) && s.seats > 0 && !clash(s)) plan.push(s);
    }
    const dropped = wanted.size - plan.length;
    if (dropped) {
      const note = $('#changes');
      note.textContent = 'The programme changed. We removed ' + dropped + ' ' + verb(dropped) + ' from your plan.';
      note.hidden = false;
    }
    save();
  }

  function makeRow(s, index) {
    const row = el('li');
    row.dataset.session = s.id;
    const name = el('div', undefined, 'workshop');
    const track = el('span', s.track, 'track');
    track.dataset.art = s.track;
    const info = el('p');
    const tutor = el('span');
    tutor.append(el('span', 'Tutor: ', 'sr-only'), s.teacher);
    info.append(track, tutor);
    const reason = el('p', '', 'reason');
    reason.id = 'reason-' + index;
    name.append(el('h3', s.title), info, reason);

    const rate = el('div', undefined, 'rate');
    const spaces = s.seats === 1 ? '1 place left' : s.seats + ' places left';
    const available = el('span', s.seats > 0 ? spaces : 'Full');
    available.id = 'places-' + index;
    rate.append(el('strong', s.pence ? price(s.pence) : 'Free'), available);
    const button = el('button', 'Add', 'add');
    button.dataset.add = s.id;
    button.setAttribute('aria-describedby', available.id + ' ' + reason.id);
    button.addEventListener('click', () => {
      if (s.seats <= 0 || plan.includes(s) || clash(s)) return;
      plan = sessions.filter(item => item === s || plan.includes(item));
      update('Added ' + s.title + '. ');
      keepVisible(button);
    });
    row.append(el('span', hours(s), 'hours'), name, rate, button);
    rows.set(s, { row, button, reason });
    $('#sessions').append(row);
  }

  // A sticky plan can grow above the focused row on narrow screens.
  function keepVisible(control) {
    if (!matchMedia('(max-width: 58rem)').matches) return;
    const ticket = document.querySelector('aside');
    const edge = getComputedStyle(ticket).position === 'sticky'
      ? ticket.getBoundingClientRect().bottom + 14 : 0;
    const bounds = control.getBoundingClientRect();
    if (bounds.top < edge) window.scrollBy(0, bounds.top - edge);
    else if (bounds.bottom > innerHeight - 8) window.scrollBy(0, bounds.bottom - innerHeight + 8);
  }
  document.getElementById('programme').addEventListener('focusin', event => {
    if (event.target.matches('button, input')) {
      requestAnimationFrame(() => {
        if (document.activeElement === event.target) keepVisible(event.target);
      });
    }
  });

  function refreshRows() {
    let shown = 0;
    for (const [s, {row, button, reason}] of rows) {
      row.hidden = (current !== 'All' && current !== s.track) || (hideFull.checked && s.seats <= 0);
      if (!row.hidden) shown++;
      const selected = plan.includes(s);
      const conflict = s.seats > 0 && clash(s);
      reason.textContent = conflict ? 'Clashes with ' + conflict.title : '';
      button.disabled = s.seats <= 0 || Boolean(conflict);
      button.setAttribute('aria-disabled', String(selected || button.disabled));
      button.classList.toggle('chosen', selected);
      button.textContent = selected ? 'Added' : 'Add';
      button.setAttribute('aria-label', selected ? 'Added ' + s.title + ' to my plan' : 'Add ' + s.title + ' to my plan');
    }
    $('#empty').hidden = shown > 0;
    return shown;
  }
  function filter(track) {
    current = track;
    for (const btn of filters.children) {
      btn.setAttribute('aria-pressed', String(btn.dataset.track === track));
    }
    const count = refreshRows();
    status.textContent = count + ' ' + verb(count) + ' shown. My plan has ' + total();
  }
  function update(message) {
    save();
    render();
    status.textContent = message + total() + (storageOK ? '' : ' Storage is blocked.');
  }
  function render() {
    refreshRows();
    $('[data-count]').textContent = plan.length;
    $('#unit').textContent = verb(plan.length);
    $('[data-total]').textContent = cost();
    choices.replaceChildren();
    plan.forEach((s, index) => {
      const item = el('li');
      const detail = el('div');
      detail.append(el('strong', s.title), el('p', hours(s) + ' · ' + (s.pence ? price(s.pence) : 'Free')));
      const remove = el('button', '×', 'remove');
      remove.dataset.remove = s.id;
      remove.setAttribute('aria-label', 'Remove ' + s.title + ' from my plan');
      remove.title = 'Remove from my plan';
      remove.addEventListener('click', () => {
        plan.splice(index, 1);
        update('Removed ' + s.title + '. ');
        const remaining = choices.querySelectorAll('button');
        const { row, button } = rows.get(s);
        const fallback = row.hidden ? filters.querySelector('[aria-pressed=true]') : button;
        (remaining[index] || remaining[index - 1] || fallback).focus();
      });
      item.append(detail, remove);
      choices.append(item);
    });
  }

  tracks.forEach(track => {
    const button = el('button', track);
    button.dataset.track = track;
    button.setAttribute('aria-pressed', String(track === current));
    button.addEventListener('click', () => filter(track));
    filters.append(button);
  });
  hideFull.addEventListener('change', () => filter(current));
  $('#reset').addEventListener('click', () => {
    hideFull.checked = false;
    filter('All');
    filters.firstElementChild.focus();
  });
  sessions.forEach(makeRow);
  restore();
  render();
})();
