const items = [...document.querySelectorAll('.replies nav button')];
const editor = document.querySelector('.replies form');
const nameField = editor.elements.reply;
const defaultSwitch = editor.querySelector('[role=switch]');
const message = editor.querySelector('output');
const storageKey = 'service-desk.saved-replies';
let active;

function restoreReplies() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey));
    if (saved?.names?.length !== items.length ||
        !saved.names.every(name => typeof name === 'string' && name.trim())) return;
    items.forEach((item, index) => {
      item.textContent = saved.names[index];
      item.dataset.default = String(index === saved.defaultIndex);
    });
  } catch {
    // The list still holds this page's saved values if tab storage is unavailable.
  }
}

function showReply(item) {
  active?.removeAttribute('aria-current');
  active = item;
  active.setAttribute('aria-current', 'true');
  nameField.value = active.textContent;
  defaultSwitch.setAttribute('aria-checked', active.dataset.default === 'true');
  message.value = '';
}

for (const item of items) {
  item.addEventListener('click', () => {
    showReply(item);
    nameField.focus();
  });
}

nameField.pattern = '.*\\S.*';
nameField.addEventListener('input', () => {
  message.value = '';
});

defaultSwitch.addEventListener('click', () => {
  defaultSwitch.setAttribute('aria-checked', defaultSwitch.getAttribute('aria-checked') !== 'true');
  message.value = '';
});

editor.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.isComposing) return;
  event.preventDefault();
  showReply(active);
  active.focus();
});

editor.addEventListener('submit', event => {
  event.preventDefault();
  const name = nameField.value.trim();
  if (!name) return;
  const makeDefault = defaultSwitch.getAttribute('aria-checked') === 'true';
  if (makeDefault) {
    for (const item of items) delete item.dataset.default;
  }
  active.dataset.default = String(makeDefault);
  active.textContent = name;
  nameField.value = name;
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({
      names: items.map(item => item.textContent),
      defaultIndex: items.findIndex(item => item.dataset.default === 'true')
    }));
  } catch {
    // Keep the edit available when switching replies even with storage disabled.
  }
  message.value = 'Reply saved';
});

restoreReplies();
showReply(items[0]);
