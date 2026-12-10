---
name: game-feel
description: Game feel, juice and chain reactions for Oathbrand's idle arena (hit, crit, death, drop, level up, forge feedback; hit stop, screen shake, particles, damage numbers, sound; triggers on hit/crit/kill/freeze/ignite/shock/block). Use before adding or changing any effect, damage number, sound, hit stop or shake in src/render or src/audio, before designing a skill, Insígnia, Voto or affix that triggers something, and whenever someone says the game feels flat, weightless, noisy, unreadable or "sopa visual", even if they never say "juice".
---

# Game feel (Oathbrand)

Oathbrand is idle: the player spends most of the time watching. Feedback is the content, so every event must read as
its size, and the screen must stay readable when everything happens at once. Background research (talks, games, links)
is in `docs/auditoria/2026-12-10/AUDITORIA.md`, section 5b.

## Where it lives

- Events come from the simulation as `FrameFx` (`src/sim/combat.ts`); the arena only draws them (`src/render/arena.ts`,
  `spawnFx`, `burst`, `revealDrop`, `hitStop`, `shake`, `streak`). Numbers: `src/render/numbers.ts`. Sound: `src/audio/sfx.ts`
  (WebAudio synthesis). Any rule that changes the game (a chain, a proc, damage) belongs in the worker with seeded RNG;
  the renderer never decides outcomes.
- Visual timings (ms of hit stop, particle counts) may live in render code; anything that changes damage, chance or
  duration is balance and goes to `src/data/*.json` (see `arpg-balance`).

## Layers per event

Count the layers (animation, flash, particles, shake, hit stop, sound, number, light) before and after a change.
An important event with one or two layers is a bug. The table is the target. Measured state in the first audit:
hit 4, crit 6 with no hit stop, elite and rare deaths identical to a common one (only 8 → 14 particles), boss 6,
Primoroso drop 7, level up without a flash on the heroine.

| Event | Target layers | Notes |
| --- | --- | --- |
| Hero hit | 4: white flash on the target, impact star in the element color, number, sound with pitch variation | add 1–2 px recoil on the target |
| Crit | 6: bigger number with "!", bigger star, short shake, crit sound, 30–60 ms hit stop | hit stop is what sells weight |
| Common death | 4: death clip, 3 pieces or a "pop", short sound with random pitch, combo counter | the body may linger 1–2 s |
| Elite / rare death | common + aura burst, own sound, 30 ms (elite) / 60 ms (rare) hit stop | must differ from a common death |
| Boss death | 6+: big burst, 90 ms hit stop, shake, own sound, chronicle entry | slow motion 0.3 s is acceptable |
| Drop | beam height and color by rarity, rarity shape (■ ◆ ★), sound by rarity | Primoroso gets anticipation (light gathering) |
| Level up | light column, flash on the heroine, "+1" over her head, sound | never a blocking window |
| Forge | before → after, affixes revealed one by one, sound; a T1 roll gets its own flash and sound | |

Scaling is the point: crit > hit, elite > common, Primoroso > Encantado > Comum. If two sizes of event look the same,
fix that before adding new effects.

## Readability at the peak

The heroine must be findable in any frame. Keep her above her own skill effects (or outline her when many effects are
alive), cap the alpha of her effects over her sprite (around 0.55), count "BLQ"/"ESQ" texts inside the number cap, and
keep toasts and cards out of the arena's center. Test the worst case, not the average: 200 monsters with whirlwind at
rank 10 (`scripts/auditoria/bench/`, scenario "pico") and `npm run test:browser` (the effects showcase).

## Shake and hit stop

- Shake by "trauma" that decays (amplitude grows with trauma squared); events add trauma, they do not set it. Today each
  event sets `shake = max(shake, value)` in `arena.ts`, so two hits in a row feel like one: move to trauma when you touch it.
- Hit stop freezes the arena for a few frames; never stack more than one per frame (take the max).
- "Reduzir tremidas e flashes" (Opções) turns off shake and hit stop and halves particles; keep the hit flash so the
  feedback still reads.

## Chain reactions (design rules)

Today nothing triggers anything (chain depth 0). When adding triggers:

- Data-driven: triggers in `src/data` (`on`: hit, crit, kill, freeze, ignite, shock, block, minionDeath; `effect`:
  explode, arc, shards, embers, summon, shockwave; `chance`, `icd`, `procCoef`), validated by zod.
- Run in the simulation: a FIFO queue per tick, each event carrying `depth` and the coefficient of the link that caused
  it. Effective chance = chance × coefficient (Risk of Rain 2's proc coefficient). Caps: maximum depth (4, 5 with the
  Voto Eco), maximum trigger events per tick (overflow waits for the next tick), internal cooldown per source, the same
  monster hit once per chain by the same trigger. Damage from links merges into one number per target per tick.
- Celebrate growth: a combo counter after 3 links, numbers getting warmer by depth (white → #ffc04a → #f07a24 →
  #b8361a), sound pitch rising about 2 semitones per link, a short hit stop at the end of long chains.
- Test with fast-check: depth never exceeds the cap, events per tick never exceed the cap, the queue always ends, the
  same seed gives the same chain; and the bench "pico" with all chain Insígnias stays under 16.7 ms per frame with the
  CPU 4× slower.

## Sound

Synthesized and cheap, but: one global voice cap (about 12) with priority boss > drop > kill > hit; per-name minimum
gaps (already there); pitch variation on repeated sounds; rising pitch in sequences (kill streaks, chains); a distinct
sound for "better than equipped".

## Before you finish

Capture before/after frames of the event (the showcase or a scene in the bench), look at them side by side at game
size and zoomed, and check the layer table above.
