// The collection is plain HTML. Filtering and the display preference enhance it.
const cards = [...document.querySelectorAll('.card')];
const filters = document.querySelector('.filters');
const resultCount = document.querySelector('#result-count');
filters.hidden = false;

filters.addEventListener('click', event => {
  const button = event.target.closest('button[data-filter]');
  if (!button) return;
  const category = button.dataset.filter;
  for (const item of filters.querySelectorAll('button')) {
    item.setAttribute('aria-pressed', String(item === button));
  }
  let count = 0;
  for (const card of cards) {
    const matches = category === 'All' || card.dataset.category === category;
    card.hidden = !matches;
    if (matches) count++;
  }
  resultCount.textContent = count + (count === 1 ? ' concept' : ' concepts');
});

const theme = document.querySelector('#theme');
function setTheme(isDark) {
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  theme.setAttribute('aria-pressed', String(isDark));
}
let savedTheme;
try { savedTheme = localStorage.getItem('studio-theme'); } catch {}
setTheme(savedTheme ? savedTheme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
theme.hidden = false;
theme.addEventListener('click', () => {
  setTheme(theme.getAttribute('aria-pressed') !== 'true');
  try { localStorage.setItem('studio-theme', document.documentElement.dataset.theme); } catch {}
});

if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('enter');
      observer.unobserve(entry.target);
    }
  }, {threshold: 0.12});
  for (const card of cards) observer.observe(card);
}
