const root = document.documentElement;
const preferences = document.querySelector('.preferences');
const theme = document.querySelector('#theme');
const size = document.querySelector('#text-size');
const preferenceKey = 'geezfonts-guide-reading';

// Keep the guide usable in local files and browsers that disable storage.
try {
  const saved = JSON.parse(localStorage.getItem(preferenceKey));
  if ([...theme.options].some(option => option.value === saved?.theme)) theme.value = saved.theme;
  if ([...size.options].some(option => option.value === saved?.size)) size.value = saved.size;
} catch { /* use the defaults */ }

function applyPreferences() {
  root.dataset.theme = theme.value;
  root.dataset.size = size.value;
}
applyPreferences();
preferences.hidden = false;
preferences.addEventListener('change', () => {
  applyPreferences();
  try {
    localStorage.setItem(preferenceKey, JSON.stringify({ theme: theme.value, size: size.value }));
  } catch { /* the choices still apply to this page */ }
});
document.addEventListener('click', event => {
  if (!preferences.contains(event.target)) preferences.open = false;
});
preferences.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    preferences.open = false;
    preferences.querySelector('summary').focus();
  }
});

const contents = document.querySelector('.contents');
const toggle = contents.querySelector('.chapters-toggle');
const links = [...contents.querySelectorAll('a')];
const sections = links.map(link => document.getElementById(link.hash.slice(1)));
const narrow = matchMedia('(max-width: 55rem)');
function setExpanded(expanded) {
  toggle.setAttribute('aria-expanded', String(expanded));
}
function fitContents() {
  toggle.hidden = !narrow.matches;
  setExpanded(!narrow.matches);
}
fitContents();
narrow.addEventListener('change', fitContents);
toggle.addEventListener('click', () => setExpanded(toggle.getAttribute('aria-expanded') === 'false'));
contents.addEventListener('click', event => {
  if (narrow.matches && event.target.closest('a')) setExpanded(false);
});

let queued = false;
function markChapter() {
  queued = false;
  // Use the last heading above the reading line, including in long chapters.
  const readingLine = Math.min(innerHeight * 0.25, 150);
  let current = 0;
  for (let i = 1; i < sections.length; i++) {
    if (sections[i].getBoundingClientRect().top > readingLine) break;
    current = i;
  }
  if (Math.ceil(scrollY + innerHeight) >= root.scrollHeight) current = sections.length - 1;
  links.forEach((link, index) => {
    if (index === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
function queueMark() {
  if (!queued) {
    queued = true;
    requestAnimationFrame(markChapter);
  }
}
window.addEventListener('scroll', queueMark, { passive: true });
window.addEventListener('resize', queueMark);
window.addEventListener('load', queueMark);
markChapter();
