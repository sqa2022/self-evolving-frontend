const filter = document.querySelector('#filter');
const count = document.querySelector('#count');
const queue = document.querySelector('.queue tbody');

filter.addEventListener('click', () => {
  const openOnly = filter.getAttribute('aria-pressed') !== 'true';
  filter.setAttribute('aria-pressed', String(openOnly));

  let visible = 0;
  for (const row of queue.rows) {
    row.hidden = openOnly && row.cells[1].textContent.trim() !== 'Open';
    if (!row.hidden) visible++;
  }
  count.textContent = `${visible} ${visible === 1 ? 'job' : 'jobs'}`;
});

const form = document.querySelector('.reason');
const reason = form.elements.namedItem('reason');
const feedback = form.querySelector('output');

reason.required = true;
reason.pattern = '.*\\S.*';
reason.addEventListener('invalid', () => {
  feedback.value = 'Enter a reason for the return.';
});
reason.addEventListener('input', () => {
  feedback.value = '';
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (reason.reportValidity()) feedback.value = 'Return saved';
});
