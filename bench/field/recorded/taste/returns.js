const filter = document.querySelector('#filter');
const count = document.querySelector('#count');
const jobs = document.querySelector('.queue tbody');

filter.addEventListener('click', () => {
  const openOnly = filter.getAttribute('aria-pressed') !== 'true';
  filter.setAttribute('aria-pressed', String(openOnly));

  let visible = 0;
  for (const row of jobs.rows) {
    row.hidden = openOnly && row.cells[1].textContent.trim() === 'Closed';
    if (!row.hidden) visible++;
  }
  count.textContent = `${visible} ${visible === 1 ? 'job' : 'jobs'}`;
});

const reason = document.querySelector('#reason');
const confirmation = reason.form.querySelector('output');
reason.required = true;
reason.pattern = '.*\\S.*';
reason.addEventListener('input', () => {
  confirmation.value = '';
});

reason.form.addEventListener('submit', event => {
  event.preventDefault();
  confirmation.value = 'Return saved';
});
