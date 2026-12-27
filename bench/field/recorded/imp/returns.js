const filter = document.querySelector('#filter');
const queue = document.querySelector('.queue tbody');
const count = document.querySelector('#count');

filter.addEventListener('click', () => {
  const openOnly = filter.getAttribute('aria-pressed') !== 'true';
  filter.setAttribute('aria-pressed', String(openOnly));

  let visible = 0;
  for (const row of queue.rows) {
    row.hidden = openOnly && row.cells[1].textContent.trim() !== 'Open';
    if (!row.hidden) visible++;
  }
  count.textContent = visible + (visible === 1 ? ' job' : ' jobs');
});

const form = document.querySelector('.reason');
const reason = form.querySelector('#reason');
const message = form.querySelector('output');

reason.required = true;
reason.pattern = '.*\\S.*';
reason.addEventListener('input', () => {
  message.value = '';
});

form.addEventListener('submit', event => {
  event.preventDefault();
  message.value = 'Return saved';
});
