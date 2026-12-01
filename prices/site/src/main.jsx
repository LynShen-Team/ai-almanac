// Browser entry: the page is already rendered at build time; React takes it over once models.json arrives.
import './styles.css';
import { useEffect } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { gsap } from 'gsap';
import { Flip } from 'gsap/Flip';
import { SplitText } from 'gsap/SplitText';
import App from './App.jsx';

gsap.registerPlugin(Flip, SplitText);

const html = document.documentElement;
const root = document.getElementById('app');
const { lang, base, siteUrl, repoUrl } = root.dataset;
let platform = [];
let recent = [];
let capability = null;
try {
  const boot = JSON.parse(document.getElementById('boot')?.textContent || '{}');
  platform = boot.platform || [];
  recent = boot.recent || [];
  capability = boot.capability || null;
} catch {
  /* the boards then show no rows */
}

function store(k, v) {
  try {
    if (v === undefined) return localStorage.getItem(k);
    localStorage.setItem(k, v);
  } catch {
    return null;
  }
  return null;
}

// First visit from a Chinese-language browser: offer the Chinese page directly.
if (lang === 'en' && !store('lang') && /^zh\b/i.test(navigator.language || '') && !location.search.includes('lang=en')) {
  location.replace('zh/' + location.search);
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a.lang');
  if (!a) return;
  store('lang', a.dataset.lang);
  a.href = a.getAttribute('href') + location.search;
});

// The control kit (scripts/ui/kit.js) adds nothing inside the root while it carries data-k-hydrate. Hydration is
// asynchronous, so the attribute goes only in the first effect, after React has committed the hydrated tree.
function Hydrated({ children }) {
  useEffect(() => {
    root.removeAttribute('data-k-hydrate');
    window.LoopUI?.refresh();
  }, []);
  return children;
}

fetch(base + 'v1/models.json')
  .then((r) => r.json())
  .then((dataset) => {
    // The hero entrance plays only if script arrived before the words were shown anyway.
    const enter = html.classList.contains('m-enter') && !html.classList.contains('m-enter-done');
    hydrateRoot(
      root,
      <Hydrated>
        <App lang={lang} dataset={dataset} base={base} siteUrl={siteUrl} repoUrl={repoUrl} platform={platform} recent={recent} capability={capability} enter={enter} />
      </Hydrated>,
    );
  })
  .catch(() => {
    html.classList.add('m-enter-done'); // the pre-rendered page stays usable
    root.removeAttribute('data-k-hydrate');
    window.LoopUI?.refresh();
  });
