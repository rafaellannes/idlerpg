---
name: arpg-balance
description: Idle ARPG game design and balancing workflow for Oathbrand (monster curves, XP, drops, item tiers, crafting costs, gold drains, deaths, map pacing). Use before changing any number in src/data/*.json, adding content (zones, monsters, affixes, skills, events) or judging whether the game feels fair.
---

# Idle ARPG balance (Oathbrand)

Design source of truth: `docs/design.md` (sections "Balanceamento", "Ideias de build", "O prompt").
Decisions already taken: `docs/DECISOES.md`. Latest simulator results: `docs/PROGRESSO.md`.

## Workflow (always in this order)

1. State the hypothesis in one line ("players die too much in z3 because the Rupture swarm…").
2. Measure first: `npm run balance -- 10 1` and `npm run balance -- 10 3` (hours, seed). For a single preset add its id.
   For a specific question write a throwaway probe in `scripts/_probe.ts` using `simulate` / `Game` + `botStep`,
   and delete it afterwards.
3. Change data in `src/data/*.json` (never hardcode numbers). One lever at a time.
4. Re-run both seeds; compare against the targets in `scripts/balance.ts` (`TARGETS`).
5. Update golden snapshots only on purpose (`npx vitest run -u`), and record the reason in `docs/DECISOES.md`.

## Targets (from the design)

- Common monster 0.5–1 s, rare 5–8 s, map boss 30–60 s, map 2–4 min (Phase 1 accepts 80–260 s average).
- Deaths in content the hero already clears: 0–1/h. Total including auto-advance attempts: ≤ 4/h.
- Gold sinks consume 80–90% of income in the endgame (Phase 1 accepts ≥ 30% with the bot spending).
- Level 30 around 4–6 h; Circle III around 8–10 h; level 100 in 2–3 weeks (Phase 2 curves).

## Levers and what they move

- `monsters.json → scaling`: curves are `base × L^pow × growth^L` (hp, dmg, xp). Pure exponentials diverge from
  player power (too easy early, impossible late).
- `progression.json → xpCurve`: time per level. `levelDiff`: anti-overlevel XP penalty.
- `economy.json → drops`: item/material chances, boss items, pity (`perMap`, `max`). Fewer drops, more relevant.
- `affixes.json → tierIlvl`: when tiers unlock (T1 at ilvl 44 = Rupture lair only in Phase 1).
- `zones.json`: zone levels, pack counts/sizes, checks (life, DPS, resistances after penalty), circle sizes.
- `events.json`: Rupture swarm size/duration (the main source of surprise deaths), shards per kill, heart cost.
- `config.json → autoProgress`: advance after N clean maps, fall back after N deaths, level slack.

## Lessons already learned here

- An event that extends its own timer per kill can run forever: cap total duration.
- A full inventory silently stopped all progression: always check what happens when containers fill up.
- Effective HP must weight the worst resistance, or "equip upgrades" ignores the hole that kills.
- Unspent points and unequipped items make the idle hero die. Since 2026-12-09 automations are *earned* (docs/jornada-progressiva.md):
  locked until the player equips 3 times and allocates by hand, which happens within the first ~7 min for a guided
  novice. The balance simulator plays as a veteran (`skipOnboarding`). Measure the journey per persona
  (`art/raw/playtest/personas.ts`) after touching early-game data.
- Checks must reflect real danger (the lair passed its checks and still killed): validate checks against simulated
  deaths, not intuition.

## Design rules to keep

- Every build has a visible weakness; no build best at clear, bossing and survival at once.
- Punish lightly (map restart, no XP loss before Circle IV). Never let the idle hero get stuck dying.
- "More" multipliers only from Oaths, specializations and Insígnias; everything else is "increased".
