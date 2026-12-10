---
name: pixel-art-pipeline
description: How Oathbrand makes and ships pixel art (heroine, monsters, room kits, item/skill/menu icons, effects, UI frames) with the PixelLab MCP and the local FLUX (ComfyUI) generator, then packs it with scripts/art (atlas, personagem, roomkit, icons, fx, png8) into src/assets. Use before generating, editing, reviewing or importing any sprite, tile, icon, effect or frame, before touching src/assets or art/prompts, and whenever someone judges how a character or scene looks, even if they only say "a arte", "o sprite" or "ficou feio".
---

# Pixel art pipeline (Oathbrand)

The art direction and every past decision are in `docs/arte.md` (read the sections for the asset type you touch) and
`docs/DECISOES.md`. This skill is the short version: who makes what, how it gets into the game, and how to review it.

## Style target (what the user approved and rejected)

- Target: 16-bit SNES JRPG finish (Chrono Trigger) with Hero Siege's horde readability; castle taken by ash and hell.
  The heroine "A1" (white braid, dark steel with bronze, ember mark on chest and cape, runed greatsword) is the style
  reference every new character is generated against.
- Rejected, do not propose again as final art: anything drawn by code (shaded primitives, procedural sprites, the old
  `src/render/templates.ts` art), generic packs (0x72, 7Soul1), smooth "AI look" without a pixel grid. Code art is
  only a placeholder, and you must say so.
- Never copy or rip sprites from commercial games; references are for style only. Names never come from PoE, Hero
  Siege or Ashensfall.

## Who makes what

| Asset | Tool | Then |
| --- | --- | --- |
| Characters and their animations (heroine, monsters, bosses) | PixelLab (MCP or `scripts/art/pixellab.mjs`): `char-pro` with the heroine as style, `anim-char` per direction (pixminimax front/side, v3 back and death) | `node scripts/art/personagem.mjs art/prompts/monstro-<nome>.json` (or `atlas.mjs` for the heroine) → `src/assets/sprites/<nome>.{png,json}` |
| Room kits (walls, rock, floor slabs, 2×2 blocks, objects) | PixelLab `room`, `tileset`, `inpaint` on a mosaic of the base slab, `objects` | `node scripts/art/roomkit.mjs art/prompts/sala-<zona>.json` → `src/assets/rooms/<zona>.{png,json}`; register the zone in `src/render/zoneArt.ts` |
| Item, skill, menu and material icons | local FLUX (`scripts/art/comfy-gen.mjs`, `batch.mjs` with `art/prompts/lote*.json`) | `node scripts/art/icons.mjs --src art/raw/<lote>` → `src/assets/items|skills|menu|materials/<id>.png` (file name = data id) |
| Effects (slash, impact, beam, projectiles) | local FLUX on pure black background | `node scripts/art/fx.mjs --in … --out src/assets/fx/<nome>.png` (light becomes alpha via `lightAlpha.mjs`) |
| UI frames (window, cell, portrait, boss bar) | PixelLab `ui` | cut into `src/assets/ui/`, used as nine-slice in CSS |

Raw outputs go to `art/raw/` (ignored by git); only processed art enters `src/assets`. Prompts and maps live in
`art/prompts/` (versioned) so an asset can be remade.

Costs: the user pays PixelLab Tier 1 (2,000 generations a month; character pro 25, room 25, inpaint 10, animation 1 per
direction). FLUX is free but needs the GPU idle (`docs/arte.md` → "Geração local"). State the expected cost before a
big batch.

## Technical rules

- Arena: logical room 320×192 at 16 px tiles; HD sprites at 4 px of art per logical pixel; integer scale with nearest
  filtering (4× in 1080p). If a frame would need a fractional scale, change the layout, not the filter.
- Atlases are paletted PNG (`png8.mjs`, up to 255 colors + transparent) with the anchor at the feet; mirrored directions
  are not stored (west, south-west, north-west).
- Every kit needs a plain slab and at least one 2×2 block, or the room assembly fails (`tests/render/roomKit.test.ts`).
- Every icon file must match a data id (`tests/ui/icons.test.ts`); every effect texture must have transparent
  background (`tests/render/fxAssets.test.ts`).
- Download budget: `npm run build` prints the size per part and the initial download; a new zone pack (~0.7 MB) must
  load on demand, not with the first screen.
- Third-party art (if any) needs its license checked and an entry in `CREDITOS.txt`; CC-BY-SA only in prototypes.

## Review before showing anything (user rule)

After every image: inspect it critically, zoom in, and compare side by side with the reference and with the previous
version, then fix or name the issues. Checklist (full version in `docs/arte.md` → "Revisão de imagem"): light
direction and color vs the room, palette and saturation, scale vs doors and props, camera angle, edges (halo, hard
outline), same proportions and detail level as the other characters, readability at game size, generator defects
(weapon split between hands or duplicated, extra or missing limbs, fused objects, gibberish glyphs; check the grip at
6–8×), and a comparison with Hero Siege / Path of Exile / Torchlight frames. Generate 3–4 seeds per character and keep
the clean one; a defect in a base sprite spreads to every direction, so fix the base first.

In the game: run `npm run test:browser` (effects showcase in `art/raw/fx-vitrine`) and look at the frames, and capture
real-size screenshots with `node scripts/art/shot.mjs` when judging pixels (the app's browser panel shrinks images).
