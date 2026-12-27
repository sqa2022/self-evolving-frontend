const replies = document.querySelectorAll('.workspace nav button');
const form = document.querySelector('.workspace form');
const nameField = form.elements.namedItem('reply');
const defaultSwitch = form.querySelector('[role="switch"]');
const feedback = form.querySelector('output');
let active = replies[0];

// Keep committed values on the list items and edit a draft in the form.
function showReply(item) {
  active.removeAttribute('aria-current');
  active = item;
  active.setAttribute('aria-current', 'true');
  nameField.value = active.textContent;
  defaultSwitch.setAttribute('aria-checked', String(active.dataset.default === 'true'));
  feedback.value = '';
}

showReply(active);
for (const item of replies) {
  item.addEventListener('click', () => {
    showReply(item);
    nameField.focus();
  });
}

nameField.pattern = '.*\\S.*';
nameField.addEventListener('invalid', () => {
  feedback.value = 'Enter a reply name.';
});
nameField.addEventListener('input', () => {
  feedback.value = '';
});
defaultSwitch.addEventListener('click', () => {
  const checked = defaultSwitch.getAttribute('aria-checked') === 'true';
  defaultSwitch.setAttribute('aria-checked', String(!checked));
  feedback.value = '';
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;

  nameField.value = nameField.value.trim();
  active.textContent = nameField.value;
  if (defaultSwitch.getAttribute('aria-checked') === 'true') {
    for (const item of replies) delete item.dataset.default;
    active.dataset.default = 'true';
  } else {
    delete active.dataset.default;
  }
  feedback.value = 'Reply saved';
});

form.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || event.isComposing) return;
  event.preventDefault();
  showReply(active);
  active.focus();
});
