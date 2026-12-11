# Arquitetura (Fase 1)

## Camadas e fluxo

```
 UI (Preact + signals)          Worker (simulação)                    Arena (PixiJS)
 ─────────────────────          ──────────────────                    ──────────────
 clique ──► Command (zod) ──►   valida + aplica no GameState
                                passo fixo 10/s (tick)
                                ├─ FrameSnapshot (todo tick) ───────► interpola posições, efeitos,
                                │                                      números de dano, feixes de drop
                                └─ StateSnapshot (só quando rev muda) ► painéis (inventário, stats...)
                                autosave 30 s ──► IndexedDB
```

- **Um caminho só para o estado**: a UI nunca muda estado; manda `Command` e recebe snapshot.
- `FrameSnapshot` é leve (posições, vida, eventos do tick). `StateSnapshot` é pesado (itens, stats,
  comparações "e se", mapas, checks) e só vai quando `rev` muda.
- Aba em segundo plano: UI avisa o worker (`setVisibility`), que manda frames a 1/s; a simulação segue.
- Driver de tempo: delta real acumulado → N ticks, catch-up limitado (`data/config.json`), saltos de
  relógio para trás ignorados. A simulação em si só conhece ticks (determinística).
- **Trava de aba**: `navigator.locks.request('oathbrand-sim', {ifAvailable:true})`. Sem trava → tela de aviso,
  worker não sobe.

## Pastas

```
src/
  sim/          regras puras, sem DOM
    rng.ts        PRNG com seed (sfc32) + derivação de sub-seeds
    data.ts       carrega e valida src/data/*.json (zod)
    items.ts      geração de item, afixos, tiers, nomes
    stats.ts      atributos + equipamento + árvore → stats finais, DPS, vida efetiva
    economy.ts    EconomyService (local) + ledger + compactação
    crafting.ts   Ascensão, Reforja, Polimento, Desmanche, Têmpera (RNG = seed do item + contador)
    filter.ts     filtro de loot (presets + regras) → guardar / vender / desmanchar
    combat.ts     monstros em struct-of-arrays, IA do herói, skills, dano
    map.ts        mapa = 4–6 salas prefab + boss, sorteadas/espelhadas pela seed
    events/       MapEvent (onMapStart, onTick, onKill, onMapEnd, rewards): Ruptura, Santuário, Cofre Selado
    game.ts       GameState, aplica comandos, tick, gera snapshots
    telemetry.ts  kills/h, tempo por mapa, mortes
  bridge/       protocol.ts (Commands zod, tipos de snapshot), client.ts (lado UI)
  worker/       sim.worker.ts (driver de tempo, autosave, modo teste), roomSender.ts (quando o quadro leva a sala)
  persist/      save.ts (IndexedDB, backup), migrations.ts, schema.ts (zod), lock.ts
  render/       arena.ts (Pixi), heroAnim.ts (quadro da heroína HD), sprites.ts (pixel art gerada por código),
                room.ts (sala por código ou por kit HD, rocha em volta e luz), roomKit.ts (montagem das salas com
                as peças de canto do kit), monsterAnim.ts (quadro dos monstros HD), viewport.ts (enquadramento da sala na
                janela), font.ts, fxtex.ts
  assets/       sprites/*.png + *.json (atlas dos personagens HD: heroína por scripts/art/atlas.mjs, monstros por
                scripts/art/personagem.mjs a partir de art/prompts/monstro-*.json),
                rooms/<zona>.{png,json} (kit da zona, gerado por scripts/art/roomkit.mjs a partir de
                art/prompts/sala-<zona>.json), ui/ (molduras e peças do HUD), items/<base>.png e skills/<id>.png (ícones com o id do dado,
                juntados por import.meta.glob em ui/icons.ts; gerados por scripts/art/icons.mjs)
  ui/           App.tsx, frame.tsx (HUD sobre o mundo), chronicle.ts (Crônica e drops recentes), nav.ts (janelas),
                layout.ts (caixa do HUD de 16:9 a 4:3 e escala), icons.ts, portrait.ts (retrato do atlas),
                hud.tsx (cartões e avisos), kit.tsx, panels/, styles.css, title.ts e opening*.{tsx,ts,css} (abertura e
                escolha do herói: abre ao carregar o jogo, canvas 2D da cena, pedaço sob demanda com plano B no App)
  data/         *.json + schemas.ts
  i18n/         pt-BR.json, en.json, index.ts
scripts/        balance.ts (simulador sem tela), art/ (pipeline de arte: ComfyUI, PixelLab, atlas, ícones, kits de sala;
                shot.mjs captura a tela em tamanho real com o Chromium do Playwright, para revisar pixel a pixel)
tests/          testes Vitest (sim, persist, ui, render, scripts) e tests/browser (Chromium: layout real e vitrine de efeitos)
```

## Formato do save

```ts
SaveFile = { version: number; savedAt: number; lastSeen: number; state: GameStateData }
```

- Chaves no IndexedDB `oathbrand` / store `saves`: `current` e `backup` (última cópia boa).
  Ao salvar: `current` válido vira `backup`, novo vira `current`.
- Ao carregar: valida com zod + roda migrações (`persist/migrations.ts`, `version` → `version+1`).
  Se `current` falhar, usa `backup`.
- Itens: `{ id, baseId, rarity, ilvl, seed, actions, origin, era, tradable, implicits, affixes, temper,
  reforgeCount, ashInvested, locked }`. Afixo = `{ id, tier, roll }` com `roll` percentil 0–1.
- Mapa em andamento não é salvo (ao carregar, o mapa reinicia).
- Quando salvar: autosave a cada 30 s, ao ocultar a aba e 2 s depois de eventos importantes (comando que muda o save,
  mapa concluído, subida de nível — `Game.takeSaveHint()`). Falha de gravação → mensagem `saveFailed` para a UI.
- Trava de aba: Web Locks; sem Web Locks, posse no localStorage com pulsação (`persist/lock.ts`). Sem posse = aviso,
  a aba não simula.
- Relatório de bug local: `Game.commandLog` (últimos 100 comandos com tick) + erros + seed (`worker/report.ts`),
  pedido pela UI com `SimClient.report()`. Nada sai do dispositivo.

## Economia

- `EconomyService`: `canAfford`, `grant(kind, n, source)`, `spend(kind, n, reason)` → nunca deixa saldo
  negativo. Toda mudança vira `LedgerEvent { tick, kind, delta, reason }`.
- Ledger compacta eventos mais antigos que N ticks em resumos (por dia de jogo) — limite em `config.json`.
- Preços e custos em `data/economy.json`. Carteira (ouro + materiais) e baú são da **Era** (compartilhados
  entre personagens).

## Testes e CI

- Vitest: unitários (rng, itens, stats, crafting, economia, filtro), propriedades com fast-check
  (invariantes do crafting), golden (seed X por N ticks = resultado Y; receitas), migração de save.
- UI: Vitest + Testing Library (kit e tooltip).
- Navegador: projeto `browser` do Vitest no Chromium do Playwright já instalado (`npm run test:browser`; `CHROME` troca o executável). Layout com o CSS real (transbordo, controle coberto) e vitrine de efeitos da arena com capturas em `art/raw/fx-vitrine`. Fora do `npm test` (que roda em qualquer máquina) e do CI por enquanto.
- Save: cópia que não abre vai para `quarentena-<data>-<cópia>` (nunca apagada pelo jogo) com aviso e botão para baixar; versão que consegue abrir uma cópia da quarentena oferece restaurar.
- Simulador de balanceamento: `npm run balance` (e teste rápido no Vitest com as metas de ritmo).
- CI (`.github/workflows/ci.yml`): typecheck → testes → build + orçamento de bundle (6 MB no total; `scripts/bundle-budget.ts` mostra o peso por parte, o download inicial e a memória de textura).
