/**
 * Auditoria — invariantes do crafting e da economia que os testes do projeto não cobrem (Passo 5 e Passo 8).
 * Não altera o jogo: só importa src/. Rodar:  CI=true npx vitest run --config scripts/auditoria/vitest.config.ts
 */
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import ptBR from '../../src/i18n/pt-BR.json';
import affixesJson from '../../src/data/affixes.json';
import { applyCraft, RECIPES, type RecipeId } from '../../src/sim/crafting';
import { DATA } from '../../src/sim/data';
import { LocalEconomy } from '../../src/sim/economy';
import { Game, newGameState } from '../../src/sim/game';
import { ashValue, baseStats, bestTierForIlvl, generateItem, maxAffixes } from '../../src/sim/items';
import { gameStateSchema, type Item, type Rarity } from '../../src/sim/state';
import type { Command } from '../../src/bridge/protocol';
import { backupToKeep, unsafeToOverwrite } from '../../src/persist/save';

const recipeArb = fc.constantFrom<RecipeId>(...RECIPES);
const rich = () => {
  const s = newGameState(1);
  s.wallet = { gold: 1e9, ascension: 1e5, reforge: 1e5, polish: 1e5, ash: 1e9 };
  return { s, eco: new LocalEconomy(s) };
};
const item = (seed: number, ilvl: number, rarity: Rarity): Item => generateItem({ id: 'a', seed, ilvl, rarity, src: 'aud', tick: 0, era: 1 });

describe('auditoria: crafting (decisões 1, 2, 5, 6, 7, 8, 12, 18)', () => {
  it('implícitos ficam fora do limite e nenhuma receita os troca de tipo ou some com eles (decisão 1)', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 2 ** 31 }), fc.integer({ min: 1, max: 80 }), fc.constantFrom<Rarity>(0, 1, 2),
      fc.array(recipeArb, { maxLength: 30 }), (seed, ilvl, rarity, seq) => {
        const { eco } = rich();
        const it = item(seed, ilvl, rarity);
        const implicitIds = it.implicits.map((a) => `${a.id}:${a.tier}`);
        for (const r of seq) {
          applyCraft(r, it, eco);
          expect(it.implicits.map((a) => `${a.id}:${a.tier}`)).toEqual(implicitIds);
          expect(it.affixes.length).toBeLessThanOrEqual(maxAffixes(it.rarity));
          expect(it.affixes.length + it.implicits.length).toBeLessThanOrEqual(maxAffixes(it.rarity) + 2);
        }
      }), { numRuns: 200 });
  });

  it('Ascensão em Encantado/Primoroso com espaço mantém os afixos que existem e soma 1 (decisão 2)', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 2 ** 31 }), fc.integer({ min: 1, max: 80 }), fc.constantFrom<Rarity>(1, 2), (seed, ilvl, rarity) => {
      const { eco } = rich();
      const it = item(seed, ilvl, rarity);
      if (it.affixes.length >= maxAffixes(2)) return;
      const before = it.affixes.map((a) => `${a.id}:${a.tier}:${a.roll}`);
      const r = applyCraft('ascension', it, eco);
      if (!r.ok) return;
      expect(it.affixes.slice(0, before.length).map((a) => `${a.id}:${a.tier}:${a.roll}`)).toEqual(before);
      expect(it.affixes.length).toBe(before.length + 1);
    }), { numRuns: 200 });
  });

  it('Polimento só muda valores: tipo e tier de cada afixo ficam (decisão 12 / "valores dentro do tier")', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 2 ** 31 }), fc.integer({ min: 1, max: 80 }), fc.constantFrom<Rarity>(0, 1, 2), (seed, ilvl, rarity) => {
      const { eco } = rich();
      const it = item(seed, ilvl, rarity);
      const shape = [...it.implicits, ...it.affixes].map((a) => `${a.id}:${a.tier}`);
      applyCraft('polish', it, eco);
      expect([...it.implicits, ...it.affixes].map((a) => `${a.id}:${a.tier}`)).toEqual(shape);
      for (const a of [...it.implicits, ...it.affixes]) { expect(a.roll).toBeGreaterThanOrEqual(0); expect(a.roll).toBeLessThanOrEqual(1); }
    }), { numRuns: 200 });
  });

  it('Têmpera escala só os stats base (+4% por nível) e não mexe nos afixos (decisão 6)', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 2 ** 31 }), fc.integer({ min: 1, max: 80 }), (seed, ilvl) => {
      const { eco } = rich();
      const it = item(seed, ilvl, 1);
      const affixes = JSON.stringify([it.implicits, it.affixes]);
      const b0 = baseStats(it);
      for (let k = 0; k < 5; k++) applyCraft('temper', it, eco);
      const b5 = baseStats(it);
      expect(JSON.stringify([it.implicits, it.affixes])).toBe(affixes);
      const pct = DATA.items.temper.basePctPerLevel / 100;
      if (b0.dmg && b5.dmg) expect(b5.dmg[1]).toBeCloseTo(b0.dmg[1] * (1 + 5 * pct), 0);
      if (b0.armor && b5.armor) expect(b5.armor).toBeCloseTo(b0.armor * (1 + 5 * pct), 0);
    }), { numRuns: 100 });
  });

  it('contador de Reforja persiste no save (ida e volta pelo schema) e nunca zera (decisão 7)', () => {
    const g = new Game(newGameState(9));
    g.apply({ type: 'createChar', name: 'Aud', skipCampaign: false });
    const c = g.char!;
    const it = item(77, 30, 2);
    c.inventory.push(it);
    g.s.wallet = { gold: 1e9, reforge: 50 };
    for (let k = 0; k < 7; k++) expect(g.apply({ type: 'craft', recipe: 'reforge', itemId: it.id }).ok).toBe(true);
    const back = gameStateSchema.parse(JSON.parse(JSON.stringify(g.s)));
    const again = back.characters[0]!.inventory.find((x) => x.id === it.id)!;
    expect(again.reforgeCount).toBe(7);
  });

  it('desmanchar item temperado devolve 50% da Cinza investida, além do valor base (decisão 8)', () => {
    const { eco } = rich();
    const it = item(5, 30, 1);
    const base = ashValue(it);
    const ashBefore = eco.balance('ash');
    for (let k = 0; k < 3; k++) applyCraft('temper', it, eco);
    // A Cinza investida é a que saiu da carteira (desde a F1 parte 12 o custo cresce com o nível do item, economy.json → ash).
    expect(it.ashInvested).toBe(ashBefore - eco.balance('ash'));
    expect(it.ashInvested).toBeGreaterThan(0);
    expect(ashValue(it)).toBeCloseTo(base + it.ashInvested * 0.5, 0);
  });

  it('o RNG da ação depende só da seed do item e do contador de ações (decisão 18)', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 2 ** 31 }), fc.array(recipeArb, { minLength: 1, maxLength: 12 }), (seed, seq) => {
      const a = item(seed, 40, 1);
      const b = structuredClone(a);
      b.id = 'outro-id';
      const ea = rich().eco; const eb = rich().eco;
      for (const r of seq) { applyCraft(r, a, ea); applyCraft(r, b, eb); }
      expect({ ...a, id: '' }).toEqual({ ...b, id: '' });
    }), { numRuns: 100 });
  });
});

describe('auditoria: economia pelo Game.apply (sequências aleatórias de comandos)', () => {
  /** Interpreta números como comandos sobre o estado atual (itens e espaços reais), mais ticks de jogo. */
  function run(seed: number, ops: number[]): Game {
    const g = new Game(newGameState(seed));
    g.apply({ type: 'createChar', name: 'Fuzz', skipCampaign: false });
    g.apply({ type: 'skipOnboarding' });
    g.lab = true;
    for (const op of ops) {
      const c = g.char!;
      const inv = c.inventory;
      const pick = inv.length ? inv[op % inv.length]! : null;
      const kinds: (() => Command | null)[] = [
        () => (pick ? { type: 'sell', itemId: pick.id } : null),
        () => (pick ? { type: 'disenchant', itemId: pick.id, confirm: true } : null),
        () => ({ type: 'undoTrash', index: op % Math.max(1, g.s.trash.length) }),
        () => (pick ? { type: 'craft', recipe: RECIPES[op % 4]!, itemId: pick.id, confirm: true } : null),
        () => ({ type: 'buy', id: (['polish', 'reforge', 'ascension', 'insignia'] as const)[op % 4]! }),
        () => (pick ? { type: 'equip', itemId: pick.id } : null),
        () => ({ type: 'unequip', slot: (['weapon', 'helm', 'chest', 'ring1'] as const)[op % 4]! }),
        () => ({ type: 'sellAll', rarityMax: op % 3 }),
        () => ({ type: 'disenchantAll', rarityMax: op % 3 }),
        () => ({ type: 'forgeHeart' }),
        () => ({ type: 'lab', what: (['materials', 'item', 'levels'] as const)[op % 3]! }),
        () => ({ type: 'resetAttrs' }),
        () => ({ type: 'resetTree' }),
      ];
      const cmd = kinds[op % kinds.length]!();
      if (cmd) g.apply(cmd);
      for (let t = 0; t < op % 40; t++) g.tick();
    }
    return g;
  }

  it('ouro e materiais nunca ficam negativos nem NaN; bolsa nunca passa de 60; o estado continua válido no schema', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 2 ** 31 }), fc.array(fc.integer({ min: 0, max: 10_000 }), { maxLength: 120 }), (seed, ops) => {
      const g = run(seed, ops);
      for (const [k, v] of Object.entries(g.s.wallet)) {
        expect(Number.isFinite(v), `carteira ${k}`).toBe(true);
        expect(v, `carteira ${k}`).toBeGreaterThanOrEqual(0);
      }
      expect(g.char!.inventory.length).toBeLessThanOrEqual(DATA.config.inventorySize);
      const all = [...g.char!.inventory, ...Object.values(g.char!.equipment).filter((x): x is Item => !!x)];
      for (const it of all) {
        expect(it.affixes.length).toBeLessThanOrEqual(maxAffixes(it.rarity));
        for (const a of it.affixes) expect(a.tier).toBeGreaterThanOrEqual(bestTierForIlvl(it.ilvl));
      }
      expect(gameStateSchema.safeParse(JSON.parse(JSON.stringify(g.s))).success).toBe(true);
    }), { numRuns: 60 });
  });
});

describe('auditoria: determinismo (Passo 8)', () => {
  it('mesma seed + mesmos comandos por 10 min simulados = mesmo estado final (2 execuções)', () => {
    const play = () => {
      const g = new Game(newGameState(4242));
      g.apply({ type: 'createChar', name: 'Det', skipCampaign: false });
      for (let t = 0; t < 6000; t++) {
        g.tick();
        if (t === 1200) g.apply({ type: 'equipUpgrades' });
        if (t === 3000) g.apply({ type: 'suggest' });
      }
      return JSON.stringify(g.s);
    };
    const a = play();
    const b = play();
    expect(a.length).toBeGreaterThan(1000);
    expect(a).toBe(b);
  });
});

describe('auditoria: crafting dirigido (Calor, Afinar, Grampo; reauditoria de 2026-12-10)', () => {
  // Os testes do projeto (tests/sim/directed.test.ts) cobrem estes casos com 1 item fixo; aqui, qualquer item.
  it('Afinar, repetido em afixos sorteados, nunca passa do teto de tier do nível do item e nunca deixa Calor negativo', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 2 ** 31 }), fc.integer({ min: 1, max: 80 }), fc.constantFrom<Rarity>(1, 2),
      fc.array(fc.nat(), { minLength: 1, maxLength: 25 }), (seed, ilvl, rarity, picks) => {
        const { eco } = rich();
        const it = item(seed, ilvl, rarity);
        if (!it.affixes.length) return;
        for (const p of picks) {
          applyCraft('refine', it, eco, it.affixes[p % it.affixes.length]!.id);
          for (const a of it.affixes) expect(a.tier).toBeGreaterThanOrEqual(bestTierForIlvl(it.ilvl));
          expect(it.heat).toBeGreaterThanOrEqual(0);
        }
      }), { numRuns: 200 });
  });

  it('Reforja com Grampo, repetida, nunca muda o afixo preso (tipo, tier e valor) nem deixa Calor negativo', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 2 ** 31 }), fc.integer({ min: 1, max: 80 }), fc.constantFrom<Rarity>(1, 2),
      fc.nat(), fc.integer({ min: 1, max: 15 }), (seed, ilvl, rarity, pick, times) => {
        const { eco } = rich();
        const it = item(seed, ilvl, rarity);
        if (!it.affixes.length) return;
        const kept = { ...it.affixes[pick % it.affixes.length]! };
        it.clamp = kept.id;
        for (let k = 0; k < times; k++) {
          const r = applyCraft('reforge', it, eco);
          if (!r.ok) break;
          expect(it.affixes.find((a) => a.id === kept.id)).toEqual(kept);
          expect(it.heat).toBeGreaterThanOrEqual(0);
        }
      }), { numRuns: 200 });
  });
});

describe('auditoria: save (regra da skill browser-platform)', () => {
  // "an invalid current never overwrites a good backup": backupToKeep decide o que vira backup a cada save.
  it('uma cópia ilegível em current nunca vira o backup, com ou sem trustCurrent', () => {
    const unreadable = { version: 999, state: { lixo: true } };
    expect(unsafeToOverwrite(unreadable)).toBe(true);
    expect(backupToKeep(unreadable, false)).toBeNull();
    // Com trustCurrent (o worker confia no que ele mesmo gravou), a cópia ilegível passa para o backup sem checagem:
    // no play.spec.ts (corrupção com a página aberta) o backup bom foi trocado pela cópia 999 e só a quarentena a pegou.
    expect(backupToKeep(unreadable, true)).toBeNull();
  });
});

describe('auditoria: textos', () => {
  it('todo stat de afixo tem nome de Encantado (senão o item mostra a chave crua, ex.: "enchName.potionCharges")', () => {
    const stats = new Set<string>();
    JSON.stringify(affixesJson, (k, v: unknown) => { if (k === 'stat' && typeof v === 'string') stats.add(v); return v; });
    const missing = [...stats].filter((s) => !(`enchName.${s}` in (ptBR as Record<string, unknown>)));
    expect(missing).toEqual([]);
  });
});
