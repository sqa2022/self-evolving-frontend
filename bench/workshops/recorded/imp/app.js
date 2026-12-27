(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const key = 'open-yard-2027:plan';
  const sessions = [...window.classes].sort((a,b) => a.start.localeCompare(b.start));
  const byId = new Map(sessions.map(item => [item.id,item]));
  const money = pence => '£' + (pence/100).toFixed(pence % 100 ? 2 : 0);
  const clash = (a,b) => a.start < b.end && b.start < a.end;
  let track = 'All';
  let storageWorks = true;
  let saved = [];
  const plan = new Set();
  const chosen = () => sessions.filter(item => plan.has(item.id));
  function storageWarning() {
    storageWorks = false;
    $('#storage').textContent = 'Storage is unavailable. Your plan lasts until you reload and doesn’t reserve a place.';
  }
  function persist() {
    if (!storageWorks) return;
    try {
      localStorage.setItem(key, JSON.stringify([...plan]));
    } catch { storageWarning(); }
  }
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      try {
        const ids = JSON.parse(raw);
        if (Array.isArray(ids)) saved = ids;
      } catch { /* Ignore a broken saved plan. */ }
    }
  } catch { storageWarning(); }
  for (const id of saved) {
    const item = byId.get(id);
    if (item?.seats > 0 && !chosen().some(other => clash(item,other))) plan.add(id);
  }
  if (plan.size !== saved.length) {
    $('#changes').hidden = false;
    $('#changes').textContent = 'Some saved workshops no longer fit the programme. We’ve removed them from your plan.';
  }
  persist();

  function labelTrack(element, name) {
    const slug = name.toLowerCase();
    if (['print','clay','fibre'].includes(slug)) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
      const use = document.createElementNS(svg.namespaceURI,'use');
      use.setAttribute('href','#' + slug);
      svg.setAttribute('class',slug);
      svg.setAttribute('aria-hidden','true');
      svg.append(use);
      element.append(svg);
    }
    element.append(name);
  }

  const filters = ['All', ...new Set(sessions.map(item => item.track))].map(name => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.track = name;
    labelTrack(button,name);
    button.addEventListener('click',() => {
      track = name;
      filter();
    });
    $('#tracks').append(button);
    return button;
  });
  const hideFull = $('[data-available]');
  hideFull.addEventListener('change',filter);
  const rows = sessions.map((item,index) => {
    const row = $('#listing').content.firstElementChild.cloneNode(true);
    row.dataset.session = item.id;
    row.querySelector('.hours strong').textContent = item.start;
    row.querySelector('.hours span').textContent = '– ' + item.end;
    row.querySelector('h3').textContent = item.title;
    row.querySelector('.tutor').textContent = item.teacher;
    labelTrack(row.querySelector('.track'),item.track);
    row.querySelector('.cost b').textContent = item.pence ? money(item.pence) : 'Free';
    const seats = row.querySelector('.cost span');
    seats.textContent = item.seats > 0 ? item.seats + (item.seats === 1 ? ' place left' : ' places left') : 'No places left';
    seats.id = 'places-' + index;
    const reason = row.querySelector('.conflict');
    reason.id = 'reason-' + index;
    const button = row.querySelector('button');
    button.dataset.add = item.id;
    button.addEventListener('click',() => {
      if (item.seats <= 0 || plan.has(item.id) || chosen().some(other => clash(item,other))) return;
      plan.add(item.id);
      persist();
      refresh('Added ' + item.title + '.');
    });
    $('#sessions').append(row);
    return {item,row,button,reason,seats};
  });

  function filter(announce = true) {
    filters.forEach(button => button.setAttribute('aria-pressed',String(button.dataset.track === track)));
    let count = 0;
    for (const {row,item} of rows) {
      row.hidden = (track !== 'All' && item.track !== track) || (hideFull.checked && item.seats <= 0);
      if (!row.hidden) count++;
    }
    $('#no-matches').hidden = count > 0;
    if (announce) $('#status').textContent = count + (count === 1 ? ' workshop' : ' workshops') + ' shown. ' + track + '.';
  }

  function remove(item,index) {
    plan.delete(item.id);
    persist();
    refresh('Removed ' + item.title + '.');
    const buttons = $('#plan').querySelectorAll('button');
    const listing = rows.find(entry => entry.item === item);
    const target = buttons[index] || buttons[index-1] || (!listing.row.hidden && listing.button) || $('#choices');
    target.focus();
  }

  function refresh(message) {
    const items = chosen();
    const total = money(items.reduce((sum,item) => sum + item.pence,0));
    $('[data-count]').textContent = items.length;
    $('[data-total]').textContent = total;
    $('#empty').hidden = items.length > 0;
    $('#plan').replaceChildren(...items.map((item,index) => {
      const entry = $('#choice').content.firstElementChild.cloneNode(true);
      entry.querySelector('span').textContent = item.start + ' – ' + item.end + ' · ' + money(item.pence);
      entry.querySelector('h3').textContent = item.title;
      const button = entry.querySelector('button');
      button.dataset.remove = item.id;
      button.setAttribute('aria-label','Remove ' + item.title);
      button.addEventListener('click',() => remove(item,index));
      return entry;
    }));
    for (const {item,row,button,reason,seats} of rows) {
      const added = plan.has(item.id);
      const full = item.seats <= 0;
      const conflict = !added && !full && items.find(other => clash(item,other));
      reason.hidden = !conflict;
      reason.textContent = conflict ? 'Clashes with ' + conflict.title : '';
      const text = added ? 'Added' : full ? 'Full' : conflict ? 'Clash' : 'Add';
      row.classList.toggle('selected',added);
      button.disabled = Boolean(full || conflict);
      button.setAttribute('aria-disabled',String(added || button.disabled));
      button.setAttribute('aria-describedby',seats.id + (conflict ? ' ' + reason.id : ''));
      button.setAttribute('aria-label',text + (text === 'Add' ? ' ' + item.title + ' to my plan' : ' · ' + item.title));
      button.querySelector('path').setAttribute('d',added ? 'M2 10l5 5L18 4' : 'M10 2v16M2 10h16');
      button.querySelector('span').textContent = text;
    }
    if (message) $('#status').textContent = message + ' ' + items.length + ' chosen. Total ' + total + '.';
  }
  filter(false);
  refresh();
})();
