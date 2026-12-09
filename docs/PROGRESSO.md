# Progresso

Atualize este arquivo ao terminar cada sistema (o que foi feito, testes, o que falta).

## Estado atual

**Fase 1 (MVP) em construção.** Ordem pedida no design: arquitetura → Fase 1 jogável → simulador → parar e
pedir revisão antes da Fase 2.

## Checklist da Fase 1

- [x] Arquitetura curta (`docs/ARQUITETURA.md`)
- [x] Scaffold (Vite 8 + TS 7 estrito + Preact 11 + Pixi 8 + Vitest 5 + zod 4)
- [x] RNG com seed (`sim/rng.ts`) + dados JSON validados por zod (`data/schemas.ts`, `sim/data.ts`)
- [x] Geração de itens (Comum/Encantado/Primoroso, implícitos, tiers T1–T5, teto por item level) — `sim/items.ts`
- [x] Stats, DPS e vida efetiva — `sim/stats.ts`, `sim/skills.ts`
- [x] Economia (EconomyService, ledger, compactação) — `sim/economy.ts`
- [x] Crafting Fase 1 + preview + proteção contra azar (drops) — `sim/crafting.ts`, `sim/loot.ts`
- [x] Filtro de loot (presets + regras) + bolsa de materiais + lixeira (desfaz 20) — `sim/filter.ts`, `sim/game.ts`
- [x] Combate (SoA, IA do herói, 4 skills + Insígnias, poção, sai de golpe marcado) — `sim/combat.ts`, `sim/monsters.ts`
- [x] Ato 1 (4 zonas + boss) + Círculos I–III + checks + resumo da morte + avanço/recuo automático
- [x] Ruptura + Santuário + Cofre Selado (interface `MapEvent`, feature flags) — `sim/events/`
- [x] Personagens (até 6), atributos, árvore, Renome, Nível de Lenda (contagem), presets + alocação automática
- [x] Telemetria local (amostras dos últimos 20 mapas por personagem)
- [x] Simulador de balanceamento (`npm run balance`, `sim/headless.ts`, `sim/bot.ts`) — 3 presets dentro das metas
- [x] Testes da simulação: 66 (unitários, fast-check, golden, simulador rápido)
- [ ] Worker + bridge + snapshots + driver de tempo + modo `?test=1`
- [ ] Save IndexedDB (versionado, backup, migração) + trava de aba
- [ ] Render Pixi (salas, herói, monstros, efeitos, números, feixes, luz)
- [ ] UI (HUD, abas, tooltip com tiers e comparação, "Equipar melhorias", bancada, filtro, mapas)
- [ ] CI (`.github/workflows/ci.yml`)

## Resultado do simulador (10 h, seeds 1 e 3)

Nível 30 em 3,5–6 h; nível 40 em 8–10 h; campanha em 1,1–3,2 h; ~3.000–4.700 kills/h; mapa médio 106–115 s;
boss 25–48 s; mortes 0,4–1,6/h (0–0,1/h "no tier certo"); dreno de ouro 57–98%. Todos chegam ao Círculo III
em ~8 h. Metas no script: `scripts/balance.ts` (`TARGETS`).

## Próximos passos

Ver checklist acima, de cima para baixo.

## Backlog para as próximas implementações (pedidos do usuário)

- **Bolsa de transbordo limitada** (pedido em 2026-12-09): quando o inventário de 60 enche, os itens guardados pelo
  filtro vão para uma bolsa extra com limite (ex.: 20–30 slots) em vez de serem vendidos na hora. Ao abrir o jogo,
  o jogador revisa a bolsa. Hoje (Fase 1) a regra provisória é: inventário cheio → se o item novo for melhor que o
  pior item destravado, o pior é vendido (vai para a lixeira, desfazível); senão o novo é vendido.
- **Opções do inventário cheio** (configuráveis pelo jogador): o que fazer quando inventário + bolsa enchem —
  vender o pior, desmanchar o pior, parar de guardar (só materiais), ou guardar só "melhor que o equipado".
- **Descarte/venda automática configurável**: regras de auto-venda/auto-desmanche por raridade, item level, slot e
  tier, além dos presets do filtro; resumo do que foi vendido/desmanchado por sessão (liga com RF-40).

## Notas para a próxima sessão

Parada em 2026-12-09 (limite de uso). Já existe, mas ainda não ligado/testado no navegador:
- `src/bridge/snapshots.ts`, `src/bridge/client.ts`, `src/sim/snapshot.ts` (frame + estado), `src/worker/sim.worker.ts`
- `src/persist/` (save IndexedDB com backup, migrações, trava de aba) — falta teste de migração em `tests/persist/`
- `src/i18n/` (pt-BR completo, en parcial)
- `src/render/pixel.ts`, `templates.ts`, `sprites.ts` (atlas), `room.ts` (salas + luz em faixas com dithering)

Falta (nesta ordem): `src/render/arena.ts` (Pixi: salas, entidades interpoladas, efeitos, números de dano em
fonte pixel, feixes de drop) → `index.html` + `src/main.tsx` (trava de aba, `?test=1`, `window.__TEST__`) →
UI Preact (`src/ui/`: HUD com globos, abas Inventário/Personagem/Skills/Filtro/Bancada/Mapas/Ruptura/Opções,
tooltip com tiers, seletor de personagem, resumo da morte) → teste no navegador → CI (`.github/workflows/ci.yml`)
+ `scripts/bundle-budget.mjs` (o `npm run build` já referencia esse script) → manifest/service worker (PWA).
Commits: sempre SEM linha Co-Authored-By (pedido do usuário).
