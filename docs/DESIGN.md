# Loop design language

How Loop looks and moves. The palette, the type and the page layouts stay as they are; this file is about the
controls and their motion, which every page now takes from one kit instead of each section writing its own.

Files:

- `scripts/ui/tokens.json`: every value below (colour, radius, size, duration, easing). Plain JSON, so another
  front end can read the same file. `scripts/home.mjs` takes the palette from it; `scripts/ui.mjs` turns the rest
  into CSS custom properties (`--k-*`).
- `scripts/ui/kit.css`, `scripts/ui/kit.js`: the kit. `scripts/post/95-ui.mjs` puts it on every page that has the
  site bar (styles last in `<head>`, script first in `<body>`). About 21 KB of CSS and 20 KB of JS inline on each page,
  5.2 KB and 6.5 KB gzipped.
- `scripts/ui.mjs` also exports `copyButtonHtml()` and `COPY_ICON` for pages rendered at build time.

## Principles

1. **Paper and ink.** A control is a sheet on paper or a mark in ink. Being chosen means ink arrives: it slides in,
   spreads from where you pressed, or draws itself. No glow, no gradients, no hue that is not in the palette.
2. **Every press answers.** A button sinks to 0.96 within 90 ms and springs back when released. A change of state
   shows on the control itself (the copy button turns into a tick), not in a toast.
3. **Things travel, they do not appear.** The sliding piece of a segmented control stretches across the gap and
   settles; menus open from the corner they belong to; digits roll in the direction the number moved.
4. **Calm but visible.** 160 to 520 ms, one easing family, a small overshoot only where something lands. Nothing
   loops except live markers, which breathe on a four-second rhythm. Under `prefers-reduced-motion` every duration is
   0 and nothing loops.
5. **No layout shift.** Labels that change keep their width (both labels share one grid cell); the thumb is drawn
   behind the buttons, not inside them.

## Motion tokens

| Token | Value | Use |
| --- | --- | --- |
| `press` | 90 ms, `out` | sinking on pointer down |
| `fast` | 160 ms | colour and border changes, menu highlight |
| `base` | 260 ms | the leading edge of a thumb, focus ring |
| `slow` | 420 ms | the trailing edge of a thumb, springing back, chevrons |
| `ink` | 520 ms | ink spreading in a chip or switch |
| `roll` | 420 ms | one digit rolling |
| `menu` | 180 ms | a menu opening (120 ms closing) |
| `done` | 1600 ms | how long a "copied" state stays |
| `handoff` | 90 ms | delay of a thumb's trailing edge |
| easing `out` | `cubic-bezier(.22,1,.36,1)` | default |
| easing `spring` | `cubic-bezier(.3,1.35,.5,1)` | landing, springing back (small overshoot) |
| easing `settle` | `cubic-bezier(.25,1.2,.45,1)` | trailing edges, digits |
| easing `ink` | `cubic-bezier(.2,.75,.25,1)` | ink spreading |
| `press-scale` | 0.96 | |

Animate `transform`/`scale`/`translate`, `opacity`, `clip-path` and the thumb's `left`/`right`. Nothing else.

## Controls

| Control | Markup | Behaviour | After |
| --- | --- | --- | --- |
| Button | `.btn`, `.btn.ghost` | press and spring back; one ink button per group | UI Moments pill |
| Segmented control | `.seg > button[aria-pressed]` (or `aria-checked`) | the thumb's leading edge moves first, the trailing edge follows 90 ms later and settles | React Bits RubberSegment (behaviour) |
| Section tabs | `.tabs > button[role=tab][aria-selected]` | same thumb, drawn as a 2 px ink line | same |
| Single-choice chip row | `.chips[role=tablist] > button[aria-selected]` | same thumb, in ink; the chosen label turns paper | same |
| Multi-choice chip | `.chip[aria-pressed]` | ink spreads from the point that was pressed; recedes when turned off | UI Moments Ink Switch |
| Switch | `input[type=checkbox]` inside `label.chk-ctl`, `label.tog`, or with `data-k-switch` | ink spreads from the knob across the track; the knob squashes and rebounds; `role=switch` | UI Moments Ink Switch |
| Checkbox, radio | any other `input[type=checkbox|radio]` | the box fills with ink and the tick is wiped in left to right; the radio dot grows; both pop to 0.8 and back | React Bits SpringCheck (behaviour), UI Moments Stroke Checklist |
| Copy | `copyButtonHtml(label, done, 'data-k-copy="…"')`, or `data-k-copy-from="prev|code|<selector>"` | the clipboard turns into a tick, the label rolls up to "Copied" for 1.6 s, announced politely | UI Moments Copy Button |
| Number that changes | `LoopUI.roll(el, text)` | changed characters roll in the direction of the change, right-most first | UI Moments Odometer Stepper |
| Select | any `<select>` on a fine pointer | a capsule button; the menu opens from its corner and its highlight glides between rows; arrows, Home/End, type-ahead, Esc. Touch screens keep the system picker, styled as the same capsule | React Bits GlideSelect (behaviour) |
| Menu in the bar | `details.aa-more` | same opening and gliding highlight | same |
| Field | `input[type=search|text|url|number|email]`, `.k-field` | focus: border darkens and a 4 px ink ring at 8 %; `LoopUI.shake(el)` on a bad entry | UI Moments Code Shake |
| Busy | `.copy.run[disabled]` | the play triangle becomes a turning arc | React Bits StatusMark (behaviour) |
| Live marker | `.is-live`, `.aa-live-dot.out`, `.dot.critical` | breathes: four seconds in, four out | UI Moments Breath Orb |
| Theme button | `.aa-theme` | sun and moon trade places with a quarter turn | |

Kit defaults for `.seg`, `.chip`, `.chips`, `.tabs`, `.btn` and `.k-field` have zero specificity (`:where`), so a
section's own rule still wins. New markup should use these names and add no CSS of its own for them.

## Rules for page code

- State lives in ARIA attributes (`aria-pressed`, `aria-checked`, `aria-selected`, `aria-expanded`); the kit
  watches them. Do not add a sliding indicator, a count-up or a copied-label timer of your own.
- A server-rendered React root carries `data-k-hydrate` until it has hydrated; the kit adds nothing inside it before
  then (otherwise hydration fails). The root removes the attribute and calls `LoopUI.refresh()`.
- The kit keeps its own state in attributes (`data-kt`, `data-k-live`, `data-k-native`), never in `className`, so a
  React re-render cannot drop it.
- Hit targets: 32 px at least on a fine pointer, 36 px on touch.

## Do not

- Neon, glow, gradients of colour, blue as the main action, sci-fi chrome (corner brackets, scan lines, numbered
  panels), monospace everywhere.
- Bouncing or wobbling things that did not just land; timed entrance animations on data; anything that moves while
  the page scrolls.
- Toasts for things a control can show itself.
- Hover scale on cards and rows (a card may lift 2–3 px; a row changes colour only).

## Sources and licences

- UI Moments (https://github.com/guanmo-ai/ui-moments), originals, MIT. Code adapted in `kit.css` / `kit.js`; the
  notice is in `scripts/ui/LICENSE-ui-moments.txt`, the list in `scripts/ui/CREDITS.md`.
- React Bits Micro (https://reactbits.dev/c/micro), MIT + Commons Clause. Only behaviour is followed here (the
  two-edge thumb, the gliding menu, the check spring, the status arc); no React Bits code is copied into the kit.
  React Bits code that the prices page vendors (`prices/site/src/vendor/react-bits/`) keeps its own licence file and
  is not covered by the repository's MIT licence.
