const root = document.documentElement;
const one = (selector) => document.querySelector(selector);
const all = (selector) => Array.from(document.querySelectorAll(selector));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width: 650px)');

function getPreference(key) {
  try { return localStorage.getItem('appdev-' + key); } catch { return null; }
}
function savePreference(key, value) {
  try { localStorage.setItem('appdev-' + key, value); } catch { /* Storage can be unavailable in private browsing. */ }
}

const theme = one('.theme');
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  let stored = getPreference('color');
  if (!stored) {
    try { stored = localStorage.getItem('studio-theme'); } catch { /* Optional prior setting. */ }
  }
  const dark = stored ? stored === 'dark' : systemTheme.matches;
  root.dataset.theme = dark ? 'dark' : 'light';
  theme.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  one('meta[name="theme-color"]').content = dark ? '#0f0f11' : '#faf8f5';
}
applyTheme();
theme.hidden = false;
theme.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  theme.setAttribute('aria-label', 'Switch to ' + (next === 'dark' ? 'light' : 'dark') + ' mode');
  one('meta[name="theme-color"]').content = next === 'dark' ? '#0f0f11' : '#faf8f5';
  savePreference('color', next);
});
systemTheme.addEventListener('change', applyTheme);

const menu = one('.mobile-nav');
document.addEventListener('click', (event) => {
  if (!menu.contains(event.target) || event.target.closest('.mobile-nav a')) menu.open = false;
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menu.open) {
    menu.open = false;
    menu.querySelector('summary').focus();
  }
});

const motion = one('.motion');
function setPaused(paused) {
  root.classList.toggle('paused', paused);
  motion.textContent = paused ? '▶' : 'Ⅱ';
  motion.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation');
  motion.title = motion.getAttribute('aria-label');
}
setPaused(getPreference('pause') === 'yes');
motion.hidden = false;
motion.addEventListener('click', () => {
  const paused = !root.classList.contains('paused');
  setPaused(paused);
  savePreference('pause', paused ? 'yes' : 'no');
});

if ('IntersectionObserver' in window) {
  const counter = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      one('.odometer').classList.add('counting');
      counter.disconnect();
    }
  }, { threshold: 0.4 });
  counter.observe(one('.odometer'));
}

const stories = all('.story');
const scenes = all('.scene');
const dots = all('.step-dots a');
const stage = one('.stage');
const show = one('.show');
let activeFeature = -1;
function setFeature(index) {
  if (index === activeFeature) return;
  activeFeature = index;
  const tone = stories[index].style.getPropertyValue('--tone');
  stage.style.setProperty('--tone', tone);
  show.style.setProperty('--ambient', 'color-mix(in srgb,' + tone + ' 9%, transparent)');
  scenes.forEach((scene, i) => {
    scene.classList.toggle('active', i === index);
    scene.setAttribute('aria-hidden', String(i !== index));
    dots[i].setAttribute('aria-current', String(i === index));
  });
}
stage.classList.add('enhanced');
dots.forEach((dot, index) => dot.addEventListener('click', (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const story = stories[index];
  story.scrollIntoView({ block: 'center', behavior: 'instant' });
  setFeature(index);
  if (location.hash !== dot.hash) history.pushState(null, '', dot.hash);
}));
function nearestStory() {
  const middle = innerHeight / 2;
  let closest = 0;
  let distance = Infinity;
  stories.forEach((story, i) => {
    const rect = story.getBoundingClientRect();
    const away = Math.abs(rect.top + rect.height / 2 - middle);
    if (away < distance) { closest = i; distance = away; }
  });
  setFeature(closest);
}
let queued = false;
function queueFeature() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { nearestStory(); queued = false; });
}
addEventListener('scroll', queueFeature, { passive: true });
addEventListener('resize', queueFeature);
nearestStory();

const panels = all('.detail');
const keys = all('.app-key');
const filters = all('[data-filter]');
const paging = one('.paging');
let visible = panels;
let selected = panels[0];
let cycleTimer;
let inCatalog = false;
let playEnabled = !reducedMotion.matches;
const play = document.createElement('button');
play.className = 'round play';
play.type = 'button';
paging.querySelector('[role=status]').before(play);
function refreshPlay() {
  play.setAttribute('aria-label', playEnabled ? 'Pause app slideshow' : 'Play app slideshow');
  play.title = play.getAttribute('aria-label');
  play.textContent = playEnabled ? 'Ⅱ' : '▶';
}
function updateCycle() {
  clearInterval(cycleTimer);
  if (playEnabled && inCatalog && !document.hidden && (!one('.catalog').matches(':focus-within') || document.activeElement === play) && !one('.detail:not([hidden]) details[open]')) {
    cycleTimer = setInterval(() => step(1), 7000);
  }
  refreshPlay();
}
function stopCycle() { playEnabled = false; updateCycle(); }
function select(panel, announce = true) {
  selected = panel;
  for (let i = 0; i < panels.length; i++) {
    panels[i].hidden = panels[i] !== panel;
    keys[i].setAttribute('aria-current', String(panels[i] === panel));
  }
  one('.device').style.setProperty('--wall', panel.style.getPropertyValue('--tone'));
  const position = visible.indexOf(panel) + 1;
  const label = panel.querySelector('h3').textContent + ' · ' + position + ' of ' + visible.length;
  const status = paging.querySelector('[role=status]');
  status.setAttribute('aria-live', announce ? 'polite' : 'off');
  status.textContent = label;
}
function setFilter(category, preferred) {
  visible = panels.filter((panel) => category === 'All' || panel.dataset.cat === category);
  filters.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.filter === category)));
  keys.forEach((key) => key.classList.toggle('dim', category !== 'All' && key.dataset.cat !== category));
  select(preferred && visible.includes(preferred) ? preferred : visible[0]);
}
function step(delta, announce = false) {
  const index = (visible.indexOf(selected) + delta + visible.length) % visible.length;
  select(visible[index], announce);
}
function panelFromHash(hash) { return panels.find((panel) => '#' + panel.id === hash); }
function linkPanel(panel, scroll) {
  stopCycle();
  if (!visible.includes(panel)) setFilter('All', panel);
  else select(panel);
  if (location.hash !== '#' + panel.id) history.pushState(null, '', '#' + panel.id);
  if (scroll) panel.scrollIntoView({ block:'center', behavior: 'instant' });
}

filters.forEach((filter) => filter.addEventListener('click', () => {
  stopCycle();
  setFilter(filter.dataset.filter);
  if (panelFromHash(location.hash)) history.replaceState(null, '', '#apps');
}));
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#concept-"]');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const panel = panelFromHash(link.hash);
  if (!panel) return;
  event.preventDefault();
  linkPanel(panel, !link.matches('.app-key') || narrow.matches);
});
for (const [direction, delta] of [['.prev', -1], ['.next', 1]]) {
  one(direction).addEventListener('click', () => {
    stopCycle(); step(delta, true);
    if (panelFromHash(location.hash)) history.replaceState(null, '', '#' + selected.id);
  });
}
all('.detail summary').forEach((summary) => summary.addEventListener('click', stopCycle));
play.addEventListener('click', () => { playEnabled = !playEnabled; updateCycle(); });
document.addEventListener('visibilitychange', updateCycle);
reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) stopCycle(); });
one('.catalog').addEventListener('focusin', () => clearInterval(cycleTimer));
one('.catalog').addEventListener('focusout', () => setTimeout(updateCycle, 0));
function handleHash() {
  const panel = panelFromHash(location.hash);
  if (panel) {
    stopCycle();
    if (visible.includes(panel)) select(panel);
    else setFilter('All', panel);
    requestAnimationFrame(() => panel.scrollIntoView({ block:'center' }));
  }
}
one('.filters').hidden = false;
paging.hidden = false;
setFilter('All');
handleHash();
addEventListener('hashchange', handleHash);
if ('IntersectionObserver' in window) {
  const gallery = new IntersectionObserver(([entry]) => {
    inCatalog = entry.isIntersecting;
    updateCycle();
  }, { threshold: .65 });
  gallery.observe(one('.panels'));
}
refreshPlay();
