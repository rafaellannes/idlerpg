---
name: auditoria
description: Full audit of the Oathbrand prototype by a 4-expert panel (ARPG + idle game design, pixel art and game UI art direction, front-end performance, product QA) and re-audits after another agent applies fixes. Use whenever the user asks for an "auditoria", "parecer", "banca", "reauditar", "verificar de novo as correções", "o que melhorou desde a última auditoria", or pastes the audit prompt, even if they only ask whether earlier audit items were fixed. Audit only, so this skill never changes game code.
---

# Auditoria (Oathbrand)

The user runs audits and fixes in separate sessions: the auditor measures, judges and proposes; another agent applies
the plan; then the auditor re-verifies. Mixing the roles loses the independent check the user relies on, so in an audit
session do not edit `src/`, `tests/`, data or docs other than the audit's own files, even after the user approves plan
items (confirm and hand off instead).

The user's full prompt is in [references/prompt.md](references/prompt.md). Read it at the start of every audit: it
defines the steps (0 to 8, plus 4B), the grades, the severity scale, the problem format and the deliverable. The rules
below override what the prompt says about folders.

## Where things go

- Everything an audit produces goes in `docs/auditoria/<AAAA-MM-DD>/` (add `-reauditoria` or `-2` for a second one on
  the same day): `AUDITORIA.md`, `logs/`, `screens/`, `mocks/`, one-off diagnostic scripts and the simulator output.
  `screens/` is ignored by git (it reaches 100+ MB); everything else is committed.
- Reusable tools live in `scripts/auditoria/` (see its `README.md`). They write to `AUDIT_OUT`
  (default `docs/auditoria/<today>`), so run them with `AUDIT_OUT=docs/auditoria/<folder>` when needed.
- Before writing, read every earlier `docs/auditoria/*/AUDITORIA.md` (the first one is `2026-12-10`). Section 10 of the
  report compares item by item: improved, worse, unchanged, with the new evidence for each.

## Validate every verdict with the project skills

A finding is only as good as the rule behind it. Before writing the report, load each skill that covers an audited area
and check the findings against it: a finding the skill contradicts gets fixed or dropped; a rule of the skill the game
breaks becomes a finding. List in the report which skills validated each section.

| Area | Skills |
| --- | --- |
| Arena, effects, render | `pixijs`, `game-feel`, `pixel-art-pipeline` |
| Interface and screens | `game-ui`, `preact-ui`, `frontend-design`, `accessibility-engineering` |
| Worker, save, tab lock, PWA | `browser-platform`, `zod-v4` |
| Data and balance | `arpg-balance`, `zod-v4` |
| Build and performance | `vite` |
| Tests and quality | `vitest`, `javascript-testing-expert`, `verification-before-completion`, `systematic-debugging` |

Also read `.claude/skills/SOURCES.md`: a skill added after this list still counts.

## Step by step (what to run)

Use the project's own commands first (`CLAUDE.md`), then the audit tools. Record each command and its result in
`logs/` and in the report's "Comandos executados".

0. **Recon:** `docs/SPEC.md` (if missing, say so on top and use `docs/design.md` + `docs/DECISOES.md`),
   `docs/PROGRESSO.md`, `package.json`, `vitest.config.ts`. Run `npm ci`, `npm run typecheck`, `npm run lint`,
   `CI=true npx vitest run --project unit --coverage --coverage.reportsDirectory=$AUDIT_OUT/coverage`, `npm run build`
   and `npm run test:browser`. The browser showcase writes to `art/raw/fx-vitrine`: copy the frames you cite into the
   audit folder.
1. **Play:** `npm run build`, then `npx tsx scripts/auditoria/play.spec.ts 360,768,1024,1440 teste,checkin,tempo,normal,corrupcao`
   (4 widths, full flow, check-in taps, time to playable with emulated 4G, 60 s of real-time combat frames, reload,
   second tab, corrupted save). FPS: `npx tsx scripts/auditoria/bench/run.ts`. Memory: `npx tsx scripts/auditoria/perf-mem.ts 10`
   (measures growth; to find what is retained, use the `memory-leak-debugging` skill with the `chrome-devtools` MCP).
   Fun: `npx tsx scripts/auditoria/diversao.ts parado,ativo 600 11,12,13,14 versao`, compared with the fun targets the
   user approved (`docs/DECISOES.md`, 2026-12-10) and with `docs/auditoria/2026-12-10-diversao/`.
   Save loss when nothing is readable: `npx tsx scripts/auditoria/save-downgrade.ts`.
2. **"Cara de IA":** read the screenshots one by one; the `layoutAudit` entries in `logs/play-*.json` give the font
   families and touch targets under 44 px per screen. Use the checklist in the `game-ui` skill.
3. **Arena:** screenshots of combat, peak (`fps-pico-*.png`) and each zone; compare with `docs/arte.md` and the
   `pixel-art-pipeline` skill.
4. **Game feel and 4B:** count layers per event in `src/render/arena.ts` (`spawnFx`), `src/render/numbers.ts`,
   `src/audio/sfx.ts`; chain depth in `src/sim/combat.ts`. Web research is mandatory (the prompt lists the sources).
5. **Mechanics × SPEC:** `npx vitest run --config scripts/auditoria/vitest.config.ts` (crafting and economy invariants,
   10-minute determinism, affix names). Add the invariants that are still missing there, not in `tests/`.
6. **Balance:** `npm run balance -- 10 1 all` and seed 3 (and `versao` for the version the player gets), plus
   `bash scripts/auditoria/run-sims.sh` (time to kill per monster tier, map length, levels, first-session milestones,
   drains, idle player). Compare with the design targets, not only with the script's `TARGETS`.
7. **UX:** check-in count from `play.spec.ts`; `accessibility-engineering` for the DOM screens.
8. **Technique:** UI computing rules, determinism, budget (`npm run build` prints the initial download), save
   migration and quarantine, `any`, numbers in code, dead code, coverage against 90% sim / 70% UI.

## Report rules

- Evidence for every critique: screenshot path, `file:line` or a measured number. What was not measured is written as
  "não medido" and goes into the plan.
- Use the glossary names (`docs/design.md` → "Nomes do jogo"; Voto, not Juramento) and flag any PoE / Hero Siege name
  the game uses.
- Keep the problem format from the prompt; add the roadmap of to-dos (section 8b) after the 3-wave plan.
- End by listing the commands and asking which plan items to authorize; do not start fixing.

## Pitfalls already hit (save the time)

- `tsx` wraps named functions with `__name()`: every Playwright context needs
  `addInitScript({ content: 'window.__name = function (f) { return f; };' })` before `page.evaluate` with inner functions.
- The Vite dev server reloads the page on its first visit (dependency optimization): warm the bench page before measuring.
- Headless Chromium keeps a background tab `visible`: the hidden-tab test (RNF-09) needs a headed Chrome.
- Playwright video needs an ffmpeg build that is not installed; use frame sequences unless the user approves the download.
- Resource Timing undercounts textures the PixiJS worker fetches; use `npm run build`'s report for download size.
- The game saves on `pagehide`: to tamper with IndexedDB, close the game page and use another page of the same origin
  (for example `/manifest.webmanifest`).
- Run Vitest with `CI=true` so a run never rewrites snapshots.
