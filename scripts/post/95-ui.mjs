// Post-build step: the control kit (scripts/ui.mjs) on every page that has the site bar, whichever script built it.
// Its styles go last in <head>, so they restyle each section's own controls; its script goes first in <body>, so
// window.LoopUI exists before the page's own scripts run (it waits for the DOM before touching anything).
import { readFileSync, writeFileSync } from 'node:fs';
import { walk } from './_lib.mjs';
import { UI_CSS, UI_JS } from '../ui.mjs';

export default function ({ dist }) {
  let n = 0;
  for (const f of walk(dist).filter((p) => p.endsWith('.html'))) {
    let html = readFileSync(f, 'utf8');
    if (!html.includes('class="aa-bar"') || html.includes('<script data-k-kit>')) continue;
    html = html.replace('</head>', () => `<style>${UI_CSS}</style>\n</head>`);
    html = html.replace(/<body([^>]*)>/i, (m) => `${m}\n<script data-k-kit>${UI_JS}</script>`);
    writeFileSync(f, html);
    n++;
  }
  console.log(`ui: control kit on ${n} pages`);
}
