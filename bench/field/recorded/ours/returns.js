const filter = document.querySelector('#filter');
const queue = document.querySelector('.queue tbody');
const count = document.querySelector('#count');

filter.addEventListener('click', () => {
  const openOnly = filter.getAttribute('aria-pressed') !== 'true';
  filter.setAttribute('aria-pressed', String(openOnly));

  let visible = 0;
  for (const row of queue.rows) {
    row.hidden = openOnly && row.cells[1].textContent.trim() === 'Closed';
    if (!row.hidden) visible++;
  }
  count.textContent = visible === 1 ? '1 job' : `${visible} jobs`;
});

const form = document.querySelector('.reason');
const reason = form.elements.reason;
const confirmation = form.querySelector('output');

reason.required = true;
reason.pattern = '.*\\S.*';
reason.addEventListener('input', () => {
  confirmation.value = '';
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  confirmation.value = 'Return saved';
});
