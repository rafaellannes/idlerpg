---
name: arpg-balance
description: Idle ARPG game design and balancing workflow for Oathbrand (monster curves, XP, drops, item tiers, crafting costs, gold drains, deaths, map pacing). Use before changing any number in src/data/*.json, adding content (zones, monsters, affixes, skills, events) or judging whether the game feels fair.
---

# Idle ARPG balance (Oathbrand)

Design source of truth: `docs/design.md` (sections "Balanceamento", "Ideias de build", "O prompt").
Decisions already taken: `docs/DECISOES.md`. Latest simulator results: `docs/PROGRESSO.md`.

## Workflow (always in this order)

1. State the hypothesis in one line ("players die too much in z3 because the Rupture swarm…").
2. Measure first: `npm run balance -- 10 1` and `npm run balance -- 10 3` (hours, seed). For a single preset add its id;
   add `versao` as the 4th argument to play only the zones this version ships (`flags.json → content.zoneLimit`), which
   is what the player actually gets. Time to kill per monster tier, map length distribution, first-session milestones
   and the idle player come from `npx tsx scripts/auditoria/ttk.ts <bot|ativo|ocioso> <horas> <seed> <zoneLimit|inf> [preset]`.
   For a specific question write a throwaway probe in `scripts/_probe.ts` using `simulate` / `Game` + `botStep`,
   and delete it afterwards.
3. Change data in `src/data/*.json` (never hardcode numbers). One lever at a time.
4. Re-run both seeds and compare against the design targets below (`scripts/balance.ts` checks the same numbers in `TARGETS`).
5. Update golden snapshots only on purpose (`npx vitest run -u`), and record the reason in `docs/DECISOES.md`.

## Targets (from the design)

- Common monster 0.5–1 s, rare 5–8 s, map boss 30–60 s, map 2–4 min.
- Deaths in content the hero already clears: 0–1/h. Total including auto-advance attempts: ≤ 4/h.
- Gold sinks consume 80–90% of income in the endgame; materials (Pedras, Martelos, Óleos, Cinza) must not pile up by the
  thousands either, or crafting decisions stop mattering.
- Level 30 around 4–6 h; Circle III around 8–10 h; level 100 in 2–3 weeks (Phase 2 curves).

Since commit `02ea2ee` (2026-12-10, user: "tem que balancear, está muito fácil") `scripts/balance.ts` checks exactly
these targets (`TARGETS`: map 120–240 s, common 0.5–1 s, rare 5–8 s, boss 30–60 s, deaths, gold drain 80–90%, level 30
in 4–6 h) and prints time to kill per tier and the first hour. Before it, the script checked looser limits and the first
audit (`docs/auditoria/2026-12-10/AUDITORIA.md`, P6.1 and P6.2) measured bosses at 6–20 s and gold drains of 12–21%.
Still open at that commit: gold drain 43–100%, varying more with the seed than with the build (`docs/DECISOES.md`).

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
  novice. Since `02ea2ee` they also switch on by themselves, with a notice, after 2 maps in a row without any command
  (`onboarding.json → idleAuto.maps`). The balance simulator plays as a veteran (`skipOnboarding`). After touching
  early-game data measure: the first hour idle and active (`npm run personas`, 8 seeds, this version's zones), the
  tutorial journey of a passive, guided and veteran player (`npx tsx scripts/playtest/jornada.ts 60 1`, and seed 3) and
  the version left running with no clicks (`npx tsx scripts/playtest/fatia.ts 3 1`).
- Checks must reflect real danger (the lair passed its checks and still killed): validate checks against simulated
  deaths, not intuition.

## Design rules to keep

- Every build has a visible weakness; no build best at clear, bossing and survival at once.
- Punish lightly (map restart, no XP loss before Circle IV). Never let the idle hero get stuck dying.
- "More" multipliers only from Votos (keystones), specializations and Insígnias; everything else is "increased".
