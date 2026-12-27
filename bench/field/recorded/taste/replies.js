const items = [...document.querySelectorAll('.replies nav button')];
const field = document.querySelector('#name');
const form = field.form;
const defaultSwitch = form.querySelector('[role=switch]');
const statusMessage = form.querySelector('output');
const storageKey = 'service-desk.saved-replies';
let active;

// The list holds committed values. Editing the form only changes the draft.
try {
  const saved = JSON.parse(sessionStorage.getItem(storageKey));
  if (saved?.names?.length === items.length &&
      saved.names.every(name => typeof name === 'string' && name.trim())) {
    items.forEach((item, index) => {
      item.textContent = saved.names[index];
      item.dataset.default = String(index === saved.defaultIndex);
    });
  }
} catch {
  // Storage may be disabled for a local file. Use the supplied list.
}

function clearStatus() {
  statusMessage.value = '';
}

function selectReply(item) {
  active?.removeAttribute('aria-current');
  active = item;
  active.setAttribute('aria-current', 'true');
  field.value = active.textContent;
  defaultSwitch.setAttribute('aria-checked', String(active.dataset.default === 'true'));
  clearStatus();
}

selectReply(items[0]);
for (const item of items) {
  item.addEventListener('click', () => {
    selectReply(item);
    field.focus();
  });
}

field.pattern = '.*\\S.*';
field.addEventListener('input', clearStatus);
defaultSwitch.addEventListener('click', () => {
  const checked = defaultSwitch.getAttribute('aria-checked') === 'true';
  defaultSwitch.setAttribute('aria-checked', String(!checked));
  clearStatus();
});

form.addEventListener('submit', event => {
  event.preventDefault();
  const name = field.value.trim();
  if (!name) return;

  field.value = active.textContent = name;
  const isDefault = defaultSwitch.getAttribute('aria-checked') === 'true';
  if (isDefault) {
    for (const item of items) item.dataset.default = 'false';
  }
  active.dataset.default = String(isDefault);

  try {
    sessionStorage.setItem(storageKey, JSON.stringify({
      names: items.map(item => item.textContent),
      defaultIndex: items.findIndex(item => item.dataset.default === 'true')
    }));
  } catch {
    // Saves still work for this page when tab storage is unavailable.
  }
  statusMessage.value = 'Reply saved';
});

form.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.isComposing) return;
  event.preventDefault();
  selectReply(active);
  active.focus();
});
