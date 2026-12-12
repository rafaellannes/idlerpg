---
name: game-ui
description: Rules for every Oathbrand screen and HUD element so the interface looks like a dark-fantasy game and not a web admin panel (UI kit, iron frames in nine-slice, fonts, palette, no native browser controls, touch targets, portrait layout up to 900 px, hints inside the viewport, toasts that never cover the arena, rarity color + shape, error boundaries, i18n). Use before creating or reshaping any window, panel, tooltip, modal, toast, HUD piece or start screen in src/ui or src/ui/styles.css, and when reviewing a screenshot for "cara de IA", "genérico", "parece site" or layout bugs on phone or tablet.
---

# Game UI (Oathbrand)

`preact-ui` covers how to write components; `frontend-design` covers taste in general. This skill is the house style
for a game screen and the defects the audits already found. Screen plans and references: `docs/revisao-telas.md`,
`docs/ux-hud.md`, `docs/arte.md`; the audit mocks live in `docs/auditoria/*/mocks/`.

## Process

1. Research the same screen in the reference games first (Path of Exile 1 and 2, Hero Siege, Torchlight, Last Epoch;
   Ashensfall only as an idle quality bar), side by side, and write what each does. Never copy Ashensfall's layout or
   names (the user had to make the project rename several).
2. Plan with the tokens below, then build only with kit components (`src/ui/kit.tsx`). A screen needing a new control
   gets a new kit component, not a native element.
3. Capture the screen at 360, 768, 1024 and 1440 px (empty, full, long names, error) and review it with the checklist
   at the end before showing it.

## Tokens

- **Palette** (`docs/design.md` → Paleta base): stone `#1b1424 #2e2440 #4a3d5c #6e5f80 #9a8aa6`; fire `#6a1a10 #b8361a
  #f07a24 #ffc04a #fff2b0`; hero/magic blue `#1a2050 #2c48a8 #4a7ae0 #8ab8ff`; runes violet `#c07af0`; rarity white
  `#e8e8e8`, blue `#5a8cff`, yellow `#ffd84a`. No neutral grey dark mode, no purple-blue gradients, no glass or blur.
- **Fonts** (bundled, OFL): Jacquard 12 only for window and screen titles, at multiples of 12 px (24, 48, 96);
  Alegreya SC for labels, tabs, buttons, names; Alegreya for running text. Numbers use Alegreya SC with
  `font-variant-numeric: lining-nums tabular-nums` (`--t-num`, `.num` in `styles.css`), so they don't shift as they
  change; never bring back a system or monospace face for numbers.
- **Frames:** windows use `.moldura` (nine-slice of `src/assets/ui/janela.png`); small panels and HUD cards use
  `celula.png`; item slots `celula-bolsa.png`; the item card (hint and preview) `carta-<raridade>.png`, one per rarity
  (`.carta.rN`, `.bc-carta`); portrait `retrato.png`. Iron with bronze, not rounded cards with soft
  shadows. One border style per role.
- **Icons:** pixel-art icons from `src/assets/*` (`ui/icons.ts`), drawn with `image-rendering: pixelated` at integer
  scale. No emoji, no vector icon sets, no font glyphs standing in for art (the locked-item padlock is `LOCK_ICON`, `src/assets/ui/cadeado.png`).

## Controls

No native `<select>`, `<input type=range>`, checkbox, radio or number styled by the browser: they render Chrome-blue and
read as a web form. The kit (`src/ui/kit.tsx`) has the equivalents: `Choice` (a row of iron buttons, a radiogroup),
`Toggle` (an iron switch with a lit or unlit ember), `Slider` (a chain track with a bronze lozenge; arrows, Home/End,
pointer drag), `Stepper` ("−  value  +") and `Campo` (a text field on an engraved plate, only where the player must type: the
hero name and the APAGAR confirmation). No screen has a native control any more (2026-12-11);
`tests/browser/controles-nativos.test.tsx` fails if one shows up on Opções, Filtro, Mapas, Atributos or Equipamento at
1440 or 360 px. Every control shows focus (`:focus-visible` cyan outline), works with the keyboard, has an accessible name,
and gets a 44 px target on coarse pointers.

## Layout

- The world is full screen; the HUD sits in a 16:9-to-4:3 box (`ui/layout.ts`), windows dock on the right and never
  cover the heroine's lane; Esc closes; each window has a keyboard shortcut.
- **Portrait arrangement** (`isPortrait`: width ≤ 900 and width/height < 0.8, class `.retrato`): rules for phones and
  portrait tablets go on `.retrato`, never on a `max-width: 760px` media query alone. The item hint once rendered at
  x = −297 on a 768×1024 tablet because of that.
- Anything floating (item hint, upgrade list, tooltip) must stay inside the viewport at every width; on touch it opens
  as a sheet, not on hover.
- Touch targets ≥ 44 px on coarse pointers (`@media (pointer: coarse)`), including tabs, small slots and filter fields.
  Put these rules on the pointer, not on `.retrato`: a 1024×768 tablet is landscape and touch. Inside a HUD group drawn
  at scale `--k` (0.5 on that tablet) use `calc(44px / var(--escala, 1))` (`--escala` is the group's scale; the menu cell is
  `--cela`). A later rule of the same specificity silently undoes a coarse rule (a `.btn-small` further down once did), so
  check with `tests/browser-toque/alvos.test.tsx` (hit area measured with `elementFromPoint`, HUD and every window on six
  touch screens), not by reading the CSS. Never give a flex or grid item a `min-width` for touch: it replaces the automatic
  minimum (the text width) and the button shrinks under its own label (the tip's "Entendi" ran 9 px past its frame);
  widen with padding or a fixed width on glyph-only controls, and the same test checks that no label leaves its button.
- Hover previews never change the size or position of anything (reserve the space, toggle `visibility`), and there is no
  hover preview in `.retrato` or with `(hover: none)` (`canHover()` in `ui/touch.ts`): on touch the first tap selects and
  the selection is the preview. A preview that pushed the bag down made taps miss the item on phones and portrait tablets
  (re-audit R1, 2026-12-10). Test taps and clicks with a real pointer (`userEvent.click`, or the `tap` command of the
  `browser-toque` project), never `element.click()`.
- Toasts: at most 2 visible, never over the arena's center or over an open window; one-time tips are shown once per
  account. The death card goes to a corner, never on top of a window. On phones in portrait the toast and the guide
  balloon share one slot above the menu, outside the arena, one at a time (the toast hides the balloon); the toast keeps
  to 2 lines with a short button, and cut text opens on tap.
- Every window should be wrapped in an error boundary, so a broken panel shows "this window failed" and the HUD keeps
  running. `WindowBoundary` (`kit.tsx`) wraps every window in `WindowHost`; use it for any new floating panel too.

## Text and numbers

- All text through `t()` (`src/i18n`); keys built at runtime (`enchName.${stat}`, `tier.${x}`) need a test that every
  possible key exists, or the player sees the raw key.
- Decimal comma in PT-BR everywhere (`format.ts` helpers), thousands as "20,1k"; the UI never converts ticks to seconds
  itself (the worker sends seconds).
- Write for the player in plain words; buttons say what happens ("Equipar", "Usar Pedra de Ascensão"); errors say what
  to do. Tip texts must match the device (touch vs keys) and never name where the guide balloon is: it moves with the
  layout (above the menu on desktop and on phones in portrait, above the route in the low and phone-landscape layouts).
- Rarity is color plus shape (■ Comum, ◆ Encantado, ★ Primoroso) and border style.

## "Cara de IA" checklist (fail any → fix before showing)

System-ui/Inter/Roboto/Consolas visible · gradient or glass decoration · identical rounded grey cards · native form
controls · emoji or vector icons · everything centered with uniform spacing · marketing or placeholder copy · bare HTML
modal or tooltip without a game frame · neutral grey dark mode · blurred (non-integer) pixel art or mixed pixel
densities · fade/slide on everything · inconsistent radius/shadow/border. Then the "no logo" test: would someone call
this screen a dark-fantasy game or an admin panel?

## Tests

- `tests/browser/layout.test.tsx` (real CSS in Chromium): nothing wider than the screen, every visible control receives
  the click, portrait sizes 360–900 px including 768×1024 and 820×1180. Add the new screen there.
- Component tests with Testing Library and a fixed `StateSnapshot` (pattern in `tests/ui/panels/bench.test.tsx`).
