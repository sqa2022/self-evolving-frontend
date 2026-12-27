const items = [...document.querySelectorAll('.replies nav button')];
const form = document.querySelector('.replies form');
const nameField = form.querySelector('#name');
const toggle = form.querySelector('[role="switch"]');
const statusMessage = form.querySelector('output');
const storageKey = 'saved-replies:' + location.pathname;
let active;

function restoreReplies() {
  let saved;
  try {
    saved = JSON.parse(sessionStorage.getItem(storageKey));
  } catch {
    return;
  }
  if (!Array.isArray(saved?.names) || saved.names.length !== items.length ||
      !saved.names.every(name => typeof name === 'string' && name.trim())) return;

  items.forEach((item, index) => {
    item.textContent = saved.names[index];
    if (index === saved.defaultIndex) item.dataset.default = 'true';
    else delete item.dataset.default;
  });
}

function selectReply(item) {
  active?.removeAttribute('aria-current');
  active = item;
  active.setAttribute('aria-current', 'true');
  nameField.value = active.textContent;
  nameField.setCustomValidity('');
  toggle.setAttribute('aria-checked', String(active.dataset.default === 'true'));
  statusMessage.value = '';
}

for (const item of items) {
  item.addEventListener('click', () => {
    selectReply(item);
    nameField.focus();
  });
}

nameField.addEventListener('input', () => {
  statusMessage.value = '';
  nameField.setCustomValidity(nameField.value.trim() ? '' : 'Enter a reply name.');
});

toggle.addEventListener('click', () => {
  toggle.setAttribute('aria-checked', String(toggle.getAttribute('aria-checked') !== 'true'));
  statusMessage.value = '';
});

form.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.isComposing) return;
  event.preventDefault();
  selectReply(active);
  active.focus();
});

form.addEventListener('submit', event => {
  event.preventDefault();
  const name = nameField.value.trim();
  if (!name) return;

  nameField.value = name;
  active.textContent = name;
  if (toggle.getAttribute('aria-checked') === 'true') {
    for (const item of items) delete item.dataset.default;
    active.dataset.default = 'true';
  } else {
    delete active.dataset.default;
  }

  try {
    sessionStorage.setItem(storageKey, JSON.stringify({
      names: items.map(item => item.textContent),
      defaultIndex: items.findIndex(item => item.dataset.default === 'true')
    }));
  } catch {
    // With storage disabled the list still holds saved values for this page.
  }
  statusMessage.value = 'Reply saved';
});

restoreReplies();
selectReply(items[0]);
