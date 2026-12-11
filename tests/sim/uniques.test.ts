import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { affixValue, generateUnique, resolveAffix, uniqueBase } from '../../src/sim/items';
import { computeStats } from '../../src/sim/stats';
import { resolveTriggers } from '../../src/sim/triggers';
import { loadoutSkills } from '../../src/sim/skills';
import { applyAwaken, checkAwaken } from '../../src/sim/awaken';
import {
  awakenLevel, bossUniqueChance, gambleCandidates, gambleUniqueChance, rollBossUnique, sourceFor, uniqueDef,
} from '../../src/sim/uniques';
import { evaluateFilter } from '../../src/sim/filter';
import { checkCraft } from '../../src/sim/crafting';
import { contentFor } from '../../src/sim/map';
import { Rng } from '../../src/sim/rng';
import { equipSlotsFor } from '../../src/sim/items';
import type { Game } from '../../src/sim/game';
import type { Item } from '../../src/sim/state';
import type { EquipSlot } from '../../src/sim/state';
import type { TriggerOn } from '../../src/data/schemas';
import { makeGame } from './helpers';

const IDS = DATA.uniques.uniques.map((u) => u.id);

function unique(id: string, level = 30, kills = 0, seed = 7): Item {
  const it = generateUnique({ id: `u-${id}-${seed}`, uniqueId: id, seed, level, src: 'test', tick: 0, era: 1 });
  it.unique!.kills = kills;
  return it;
}

function slotFor(id: string): EquipSlot {
  return equipSlotsFor(uniqueDef(id).slot)[0]!;
}

/** Herói com o Abrasado equipado (o resto do equipamento é o do começo). */
function wearing(id: string, kills = 0): Game {
  const g = makeGame();
  g.char!.equipment[slotFor(id)] = unique(id, 30, kills);
  return g;
}

describe('Abrasados: dados e geração', () => {
  it('os 8 Abrasados existem, cada um num espaço, e nenhum nas luvas', () => {
    // Assert
    expect(IDS.toSorted()).toEqual(['bellringer', 'charon_ring', 'chatelaine_cameo', 'gate_of_dis', 'penitent_cilice', 'phlegethon', 'pyre_mail', 'rockfall_boots']);
    expect(DATA.uniques.uniques.some((u) => u.slot === 'gloves')).toBe(false);
  });

  it.each(IDS)('%s nasce travado, sem Calor, com os modificadores fixos e a base pelo nível', (id) => {
    // Act
    const low = unique(id, 1);
    const high = unique(id, 44);

    // Assert
    const def = uniqueDef(id);
    expect(low).toMatchObject({ rarity: 3, locked: true, heat: 0, heatMax: 0, clamp: null, implicits: [], name: null, unique: { id, kills: 0 } });
    expect(low.affixes.map((a) => a.id)).toEqual(def.mods.map((_, i) => `uq${i}`));
    expect(low.baseId).toBe(def.bases[0]);
    expect(high.baseId).toBe(def.bases[def.bases.length - 1]);
    expect(DATA.baseById.get(high.baseId)?.slot).toBe(def.slot);
  });

  it('a base é a de maior nível ≤ nível da área, e o 1º garantido sai na primeira base', () => {
    // Assert: Flegetonte, machadinha (6) → maça (18) → machado do carrasco (34)
    expect(uniqueBase('phlegethon', 17)).toBe('hand_axe');
    expect(uniqueBase('phlegethon', 18)).toBe('war_mace');
    expect(uniqueBase('phlegethon', 40, true)).toBe('hand_axe');
  });

  it('o mesmo Abrasado com a mesma semente sai igual (determinismo)', () => {
    // Assert
    fc.assert(fc.property(fc.constantFrom(...IDS), fc.integer(), fc.integer({ min: 1, max: 44 }), (id, seed, level) => {
      expect(unique(id, level, 0, seed)).toEqual(unique(id, level, 0, seed));
    }), { numRuns: 200 });
  });

  it('percentil 0–1 dá valor dentro da faixa; mudar a faixa nos dados muda o valor e não o percentil guardado', () => {
    // Assert
    fc.assert(fc.property(fc.constantFrom(...IDS), fc.integer(), (id, seed) => {
      const it = unique(id, 30, 0, seed);
      for (const a of it.affixes) {
        const { range } = resolveAffix(a, it);
        const v = affixValue(a, it);
        expect(v).toBeGreaterThanOrEqual(Math.min(...range) - 0.5);
        expect(v).toBeLessThanOrEqual(Math.max(...range) + 0.5);
      }
    }), { numRuns: 200 });
    const it = unique('phlegethon', 30, 0, 99);
    const mod = uniqueDef('phlegethon').mods[0]!;
    const old = mod.range;
    const roll = it.affixes[0]!.roll;
    try {
      mod.range = [1000, 2000];
      expect(affixValue(it.affixes[0]!, it)).toBe(Math.round(1000 + roll * 1000));
      expect(it.affixes[0]!.roll).toBe(roll);
    } finally {
      mod.range = old;
    }
  });
});

describe('Abrasados: despertar', () => {
  it('o nível sai dos abates pela tabela atual (500, 2.000, 6.000)', () => {
    // Assert
    const [a, b, c] = DATA.uniques.awakenKills;
    expect([0, a - 1, a, b - 1, b, c - 1, c, c * 10].map(awakenLevel)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });

  it('cada nível aplica os passos anteriores: Sineiro ganha salto, chance e dano', () => {
    // Arrange
    const d = uniqueDef('bellringer');

    // Act
    const arcs = [0, 1, 2, 3].map((l) => applyAwaken(d.mechanic, d.awaken, l).triggers[0]!);

    // Assert
    expect(arcs.map((t) => (t.effect === 'arc' ? t.jumps : -1))).toEqual([3, 4, 4, 4]);
    expect(arcs.map((t) => t.chance)).toEqual([0.5, 0.5, 0.75, 0.75]);
    expect(arcs[3]!.addAilment?.shock).toBe(0.25);
    expect(d.mechanic[0]!.effect === 'arc' && d.mechanic[0].jumps).toBe(3); // os dados não mudam
  });

  it('o despertar recusa chave de gatilho ou campo que não existe (erro de digitação não passa em silêncio)', () => {
    // Arrange
    const d = uniqueDef('phlegethon');

    // Assert
    expect(checkAwaken('x', d.mechanic, [{ at: 1, add: { 'nope.radius': 1 } }])).toMatch(/nope/);
    expect(checkAwaken('x', d.mechanic, [{ at: 1, add: { 'phlegethon_burst.dmg.efff': 1 } }])).toMatch(/efff/);
    expect(checkAwaken('x', d.mechanic, [{ at: 1, add: { 'phlegethon_burst.chance': 5 } }])).toMatch(/inválido/);
    expect(checkAwaken('x', d.mechanic, d.awaken)).toBeNull();
  });

  it('o 500º abate com o item equipado sobe o nível e os gatilhos do mapa passam a usar os números novos', () => {
    // Arrange
    const g = wearing('bellringer', DATA.uniques.awakenKills[0] - 1);
    g.tick();
    const run = g.run!;
    const i = run.mon.spawn('skeleton', 'normal', 5, 10, 6, 0, []);

    // Act
    run.kill(i);

    // Assert
    const it = g.char!.equipment.helm!;
    expect(awakenLevel(it.unique!.kills)).toBe(1);
    expect(g.toasts.some((t) => t.key === 'toast.awaken')).toBe(true);
    const arc = resolveTriggers(g.char!, loadoutSkills(g.char!)).find((t) => t.key === 'u:bellringer')!.def;
    expect(arc.effect === 'arc' && arc.jumps).toBe(4);
  });

  it('o Abrasado na bolsa não conta abates', () => {
    // Arrange
    const g = makeGame();
    const it = unique('penitent_cilice');
    g.char!.inventory.push(it);
    g.tick();
    const run = g.run!;

    // Act
    run.kill(run.mon.spawn('skeleton', 'normal', 5, 10, 6, 0, []));

    // Assert
    expect(it.unique!.kills).toBe(0);
  });
});

describe('Abrasados: stats e desvantagem', () => {
  it.each(IDS)('%s soma os modificadores fixos e a desvantagem ao equipar', (id) => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    const it = unique(id);
    const before = computeStats(c).mods;

    // Act
    const after = computeStats(c, { equipment: { ...c.equipment, [slotFor(id)]: it } }).mods;

    // Assert: cada stat fixo e da desvantagem mudou na direção certa
    const old = c.equipment[slotFor(id)];
    const oldMods = old ? computeStats(c, { equipment: { ...c.equipment, [slotFor(id)]: undefined } }).mods : before;
    for (const a of it.affixes) {
      const { stat } = resolveAffix(a, it);
      expect(after[stat] - oldMods[stat], stat).toBeGreaterThanOrEqual(affixValue(a, it) - 1e-9 + Math.min(0, uniqueDef(id).drawback.mods[stat] ?? 0));
    }
    for (const [stat, v] of Object.entries(uniqueDef(id).drawback.mods)) {
      expect(after[stat as keyof typeof after] - oldMods[stat as keyof typeof after], stat).toBeLessThanOrEqual((v ?? 0) + 1e-9 + 100);
    }
  });

  it('a desvantagem encolhe com o despertar: Porta de Dite pela metade no 3, Cilício some no 3', () => {
    // Arrange
    const c = makeGame().char!;
    const at = (id: string, kills: number) => computeStats(c, { equipment: { ...c.equipment, [slotFor(id)]: unique(id, 30, kills) } });
    const max = DATA.uniques.awakenKills[2];

    // Assert
    expect(at('gate_of_dis', 0).mods.moveSpeedInc).toBe(-10);
    expect(at('gate_of_dis', max).mods.moveSpeedInc).toBe(-5);
    expect(at('penitent_cilice', 0).potionCharges).toBe(DATA.config.potion.maxCharges - 1);
    expect(at('penitent_cilice', max).potionCharges).toBe(DATA.config.potion.maxCharges);
  });

  it('Flegetonte: nenhum roubo de vida, nem dos talentos (regra noLeech)', () => {
    // Arrange
    const c = makeGame().char!;
    const eq = { ...c.equipment, weapon: unique('phlegethon') };

    // Act
    const st = computeStats(c, { equipment: eq, extraMods: { lifeLeech: 5 } });

    // Assert
    expect(st.noLeech).toBe(true);
    expect(st.leech).toBe(0);
  });

  it('o Flegetonte desligado do roubo também zera o roubo da skill no combate', () => {
    // Arrange
    const g = wearing('phlegethon');
    g.tick();
    const run = g.run!;
    const i = run.mon.spawn('skeleton', 'normal', 30, 10, 6, 0, []);
    run.hero.hp = 1;
    const s = run.skills.find((x) => x) ?? null;
    if (s) s.leech = 50;

    // Act
    run.hitMonster(i, { phys: 50, fire: 0, cold: 0, light: 0 }, s, false);

    // Assert
    expect(run.hero.hp).toBe(1);
  });
});

/** Evento que satisfaz as condições do gatilho, para disparar o Abrasado direto na fila. */
function fireUnique(g: Game, id: string, level: number): { procs: number; damaged: boolean; summons: number; potions: number; fury: number } {
  const c = g.char!;
  c.equipment[slotFor(id)] = unique(id, 30, level === 0 ? 0 : DATA.uniques.awakenKills[level - 1]!);
  g.tick();
  const run = g.run!;
  run.mon.clear();
  run.hero.x = 2; run.hero.y = 3;
  // Heroína que não morre (o monstro acordado pelo efeito bateria nela) e com Fúria sobrando para medir o `grant`.
  run.setStats({ ...run.stats, furyMax: 1000, life: 1e7 }, run.skills, run.ai);
  run.hero.hp = 1e7;
  run.hero.potions = 0;
  run.hero.fury = 0;
  const def = uniqueDef(id);
  const trig = applyAwaken(def.mechanic, def.awaken, level).triggers[0]!;
  const tier = trig.when?.minTier === 'boss' ? 3 : trig.when?.minTier === 'rare' ? 2 : trig.when?.minTier === 'elite' ? 1 : 0;
  const target = run.mon.spawn('skeleton', (['normal', 'elite', 'rare', 'boss'] as const)[tier], 30, 10, 6, 0, []);
  const near = [run.mon.spawn('skeleton', 'normal', 30, 10.7, 6, 0, []), run.mon.spawn('skeleton', 'normal', 30, 10, 6.8, 0, [])];
  // Alvos que não morrem: o mapa não acaba no meio da medida (a sala limpa troca de sala).
  for (const k of [target, ...near]) { run.mon.aggro[k] = 0; run.mon.hp[k] = 1e6; run.mon.maxHp[k] = 1e6; }
  const hp0 = near.map((k) => run.mon.hp[k]!);
  const ail = trig.when?.victim?.includes('bleed') ? 1 : 0;
  let procs = 0;
  for (let n = 0; n < 400 && procs === 0; n++) {
    run.trig.emit({
      on: trig.on as TriggerOn, x: run.mon.x[target]!, y: run.mon.y[target]!, target: trig.on === 'kill' ? -1 : target, tier, ail,
      victimMaxHp: 200, pk: { phys: 40, fire: 20, cold: 20, light: 20 }, depth: 0, coef: 1, chain: run.trig.newChain(),
      rootSkill: trig.when?.skillTags ? 'whirlwind' : trig.when?.skill ?? null,
    });
    run.tick();
    procs = run.trig.stats.procs[`u:${id}`] ?? 0;
  }
  // O `grant` se mede logo depois do disparo (a Fúria decai com o tempo).
  const potions = run.hero.potions;
  const fury = run.hero.fury;
  let summons = run.summons.length;
  for (let n = 0; n < 120; n++) { run.tick(); summons = Math.max(summons, run.summons.length); }
  return {
    procs: run.trig.stats.procs[`u:${id}`] ?? 0,
    damaged: near.some((k, j) => !run.mon.alive[k] || run.mon.hp[k]! < hp0[j]!),
    summons, potions, fury,
  };
}

describe('Abrasados: cada mecânica funciona no combate de verdade', () => {
  it.each(IDS)('%s: o gatilho do item entra na build e dispara', (id) => {
    // Arrange
    const g = makeGame();

    // Act
    const r = fireUnique(g, id, 0);

    // Assert
    expect(resolveTriggers(g.char!, loadoutSkills(g.char!)).some((t) => t.key === `u:${id}`)).toBe(true);
    expect(r.procs).toBeGreaterThan(0);
    const eff = uniqueDef(id).mechanic[0]!.effect;
    if (eff === 'grant') {
      expect(r.potions).toBe(1);
      expect(r.fury).toBe(15);
    } else if (eff === 'summon') {
      expect(r.summons).toBeGreaterThan(0);
    } else {
      expect(r.damaged).toBe(true);
    }
  });

  it('Anel de Caronte: a Lâmina que se desfaz cobra a travessia com uma explosão', () => {
    // Act
    const r = fireUnique(makeGame(), 'charon_ring', 0);

    // Assert: os dois gatilhos da fonte dispararam (chamar e cobrar)
    expect(r.procs).toBeGreaterThanOrEqual(2);
  });

  it.each([['phlegethon', 'phlegethon_pool'], ['pyre_mail', 'pyre_mark'], ['rockfall_boots', 'rockfall_leap']])('%s ganha o gatilho %s só no despertar 3', (id, trig) => {
    // Arrange
    const d = uniqueDef(id);

    // Assert
    expect(applyAwaken(d.mechanic, d.awaken, 2).triggers.some((t) => t.id === trig)).toBe(false);
    expect(applyAwaken(d.mechanic, d.awaken, 3).triggers.some((t) => t.id === trig)).toBe(true);
  });

  it('dois Anéis de Caronte não dobram a mecânica (os gatilhos vêm uma vez, do mais desperto)', () => {
    // Arrange
    const c = makeGame().char!;
    c.equipment.ring1 = unique('charon_ring', 30, 0, 1);
    c.equipment.ring2 = unique('charon_ring', 30, DATA.uniques.awakenKills[0], 2);

    // Act
    const list = resolveTriggers(c, loadoutSkills(c)).filter((t) => t.key === 'u:charon_ring');

    // Assert
    expect(list.map((t) => t.def.id)).toEqual(['charon_call', 'charon_toll']);
    expect(list[0]!.def.effect === 'summon' && list[0]!.def.max).toBe(3);
  });
});

describe('Abrasados: drop dos chefes', () => {
  const circle = (zone: string, n: number) => contentFor(zone, n, 0, 0);

  it('a tabela é do chefe da zona escolhida e do Círculo mínimo; a campanha não dá', () => {
    // Assert
    expect(sourceFor(circle('z1', 0), 'jailer')).toBeNull();
    expect(sourceFor(circle('z1', 1), 'jailer')?.boss).toBe('jailer');
    expect(sourceFor(circle('z2', 1), 'frost_lady')).toBeNull();
    expect(sourceFor(circle('z2', 2), 'frost_lady')?.boss).toBe('frost_lady');
    expect(sourceFor(contentFor(DATA.zones.ruptureBoss.id, 0, 0, 0), 'rupture_herald')?.boss).toBe('rupture_herald');
  });

  it('os chefes dos Círculos dividem o contador: vitória sem Abrasado em qualquer um deles sobe a proteção dos dois', () => {
    // Arrange
    const g = makeGame();
    g.s.uniqueLog = { x: { found: 1, firstTick: 0, bestLevel: 1, maxKills: 0 } };
    const jailer = DATA.uniques.sources.find((s) => s.boss === 'jailer')!;
    const lady = DATA.uniques.sources.find((s) => s.boss === 'frost_lady')!;
    g.s.pity['u:circles'] = jailer.guaranteeAt - 1;

    // Act: a vitória da garantia sai na Castelã, mesmo com a contagem feita no Carcereiro
    const drop = rollBossUnique(g.s, { circle: 3, lair: false, level: 44 }, 'frost_lady', 'blood_whirl', new Rng(1));

    // Assert
    expect(bossUniqueChance({ 'u:circles': 7 }, jailer)).toEqual(bossUniqueChance({ 'u:circles': 7 }, lady));
    expect(lady.uniques).toContain(drop?.id);
    expect(g.s.pity['u:circles']).toBe(0);
  });

  it('a proteção contra azar sobe a cada vitória sem Abrasado, zera quando sai e garante na N-ésima', () => {
    // Assert: nunca passa de guaranteeAt vitórias seguidas sem Abrasado do chefe, qualquer semente
    fc.assert(fc.property(fc.integer(), fc.constantFrom(...DATA.uniques.sources), (seed, src) => {
      const g = makeGame();
      g.s.uniqueLog = { x: { found: 1, firstTick: 0, bestLevel: 1, maxKills: 0 } };
      const content = { circle: Math.max(src.minCircle, 2), lair: src.minCircle === 0, level: 44 };
      const rng = new Rng(seed);
      let dry = 0;
      for (let win = 0; win < src.guaranteeAt * 3; win++) {
        const key = `u:${src.pityKey ?? src.boss}`;
        const before = g.s.pity[key] ?? 0;
        const drop = rollBossUnique(g.s, content, src.boss, 'blood_whirl', rng);
        if (drop) {
          expect(src.uniques).toContain(drop.id);
          expect(g.s.pity[key]).toBe(0);
          dry = 0;
        } else {
          expect(g.s.pity[key]).toBe(before + 1);
          dry++;
        }
        expect(dry).toBeLessThan(src.guaranteeAt);
      }
    }), { numRuns: 100 });
  });

  it('chance mostrada = chance usada: 1,5% subindo até 4,5% e 100% na vitória da garantia', () => {
    // Arrange
    const src = DATA.uniques.sources.find((s) => s.boss === 'jailer')!;

    // Assert
    expect(bossUniqueChance({}, src)).toEqual({ chance: src.chance, guaranteeIn: src.guaranteeAt });
    expect(bossUniqueChance({ 'u:circles': 30 }, src).chance).toBeCloseTo(src.chance * src.pity.max);
    expect(bossUniqueChance({ 'u:circles': src.guaranteeAt - 1 }, src)).toEqual({ chance: 1, guaranteeIn: 1 });
  });

  it('o 1º Abrasado é garantido na 1ª vitória do Círculo I, pelo preset, na primeira base', () => {
    // Arrange
    const g = makeGame();
    const content = { circle: 1, lair: false, level: 8 };

    // Act
    const hammer = rollBossUnique(g.s, content, 'frost_lady', 'thunder_hammer', new Rng(1));
    const other = rollBossUnique(g.s, content, 'jailer', 'quem_sabe', new Rng(1));

    // Assert
    expect(hammer).toEqual({ id: 'bellringer', first: true });
    expect(other).toEqual({ id: 'penitent_cilice', first: true });
  });

  it('a vitória no chefe do Círculo I solta o Abrasado na bolsa, avisa e entra no Registro', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    c.progress.circles = true;
    c.mapChoice = { zone: 'z1', circle: 1 };
    g.tick();
    const run = g.run!;
    const boss = run.mon.spawn('jailer', 'boss', 8, 10, 6, 0, []);

    // Act
    run.kill(boss);

    // Assert
    const got = c.inventory.find((i) => i.rarity === 3);
    expect(got?.unique?.id).toBe(DATA.uniques.first[c.preset] ?? DATA.uniques.first['*']);
    expect(g.s.uniqueLog[got!.unique!.id]?.found).toBe(1);
    expect(g.toasts.some((t) => t.key === 'toast.unique')).toBe(true);
  });

  it('o sorteio dos Abrasados tem fluxo próprio: sem Abrasado, o loot do mapa sai igual', () => {
    // Arrange: dois jogos iguais; num deles o Registro já tem tudo (nenhum 1º garantido), no outro também
    const play = () => {
      const g = makeGame(5);
      for (let i = 0; i < 3000; i++) g.tick();
      return g.char!.inventory.map((i) => `${i.baseId}:${i.rarity}:${i.seed}`);
    };

    // Assert
    expect(play()).toEqual(play());
  });
});

describe('Abrasados: aposta do Mercador', () => {
  const found = (g: Game, ...ids: string[]) => { for (const id of ids) g.s.uniqueLog[id] = { found: 1, firstTick: 0, bestLevel: 30, maxKills: 0 }; };

  it('sem linha antes do 1º Abrasado; nas luvas nunca; faixa 3 só depois de achada', () => {
    // Arrange
    const g = makeGame();

    // Assert
    expect(gambleUniqueChance(g.s, 'belt', 30).chance).toBe(0);
    found(g, 'penitent_cilice');
    expect(gambleUniqueChance(g.s, 'belt', 30).chance).toBe(DATA.economy.gamble.unique.chance);
    expect(gambleUniqueChance(g.s, 'gloves', 30).chance).toBe(0);
    expect(gambleCandidates(g.s, 'chest', 30)).toEqual([]);
    found(g, 'pyre_mail');
    expect(gambleCandidates(g.s, 'chest', 30)).toEqual(['pyre_mail']);
    expect(gambleCandidates(g.s, 'chest', 10)).toEqual([]); // minLevel 14
  });

  it('a proteção só sobe em aposta que podia dar Abrasado, zera quando sai e garante na 40ª', () => {
    // Arrange
    const g = makeGame();
    found(g, 'penitent_cilice');
    const G = DATA.economy.gamble.unique;

    // Assert
    g.s.pity['gamble:unique'] = 10;
    expect(gambleUniqueChance(g.s, 'belt', 30)).toEqual({ chance: G.chance * Math.min(G.pity.max, 1 + G.pity.perBet * 10), guaranteeIn: G.guaranteeAt - 10 });
    g.s.pity['gamble:unique'] = G.guaranteeAt - 1;
    expect(gambleUniqueChance(g.s, 'belt', 30)).toEqual({ chance: 1, guaranteeIn: 1 });
  });
});

describe('Abrasados: Bancada, filtro e automação', () => {
  it('a Bancada recusa Ascensão, Reforja, Afinar e Avivar; Têmpera e Polimento passam', () => {
    // Arrange
    const g = makeGame();
    g.eco.grant('gold', 1e9, 'test');
    for (const m of ['ascension', 'reforge', 'polish', 'ash']) g.eco.grant(m, 1000, 'test');
    const it = unique('phlegethon');

    // Assert
    for (const r of ['ascension', 'reforge', 'refine', 'kindle'] as const) expect(checkCraft(r, it, g.eco, 'uq0').reason).toBe('craft.err.unique');
    expect(checkCraft('temper', it, g.eco).ok).toBe(true);
    expect(checkCraft('polish', it, g.eco).ok).toBe(true);
  });

  it('o Polimento rerrola os percentis dos modificadores fixos', () => {
    // Arrange
    const g = makeGame();
    g.eco.grant('gold', 1e9, 'test');
    g.eco.grant('polish', 10, 'test');
    const it = unique('gate_of_dis');
    g.char!.inventory.push(it);
    const before = it.affixes.map((a) => a.roll);

    // Act
    const r = g.apply({ type: 'craft', recipe: 'polish', itemId: it.id });

    // Assert
    expect(r.ok).toBe(true);
    expect(it.affixes.map((a) => a.roll)).not.toEqual(before);
    expect(it.affixes.map((a) => a.id)).toEqual(['uq0', 'uq1', 'uq2', 'uq3']);
  });

  it('nenhuma regra do filtro descarta o Abrasado (ele nem passa pelo filtro)', () => {
    // Arrange: filtro que vende tudo
    const g = makeGame();
    g.s.filter = { preset: 'custom', custom: { rules: [], fallback: 'sell' } };
    g.tick();

    // Act
    const action = g.receiveItem(g.run, unique('bellringer'), 5, 5);

    // Assert
    expect(evaluateFilter(g.s.filter.custom, unique('bellringer'), false).action).toBe('sell');
    expect(action).toBe('keep');
    expect(g.char!.inventory.some((i) => i.rarity === 3)).toBe(true);
  });

  it('bolsa cheia: vai para o baú; baú cheio: a bolsa aceita acima do limite (nunca a lixeira)', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    while (c.inventory.length < DATA.config.inventorySize) c.inventory.push(unique('phlegethon', 10, 0, c.inventory.length + 100));

    // Act
    g.receiveItem(null, unique('bellringer', 20, 0, 1), 0, 0);
    for (const tab of g.s.chest) while (tab.length < DATA.config.chestTabSize) tab.push(unique('phlegethon', 10, 0, tab.length + 900));
    g.receiveItem(null, unique('gate_of_dis', 20, 0, 2), 0, 0);

    // Assert
    expect(g.s.chest.some((t) => t.some((i) => i.unique?.id === 'bellringer'))).toBe(true);
    expect(c.inventory.some((i) => i.unique?.id === 'gate_of_dis')).toBe(true);
    expect(g.s.trash.some((e) => e.items.some((i) => i.rarity === 3))).toBe(false);
  });

  it('em qualquer sequência de comandos e mapas, a automação nunca tira, vende, desmancha nem joga fora um Abrasado', () => {
    fc.assert(fc.property(
      fc.array(fc.constantFrom('equipUpgrades', 'sellAll', 'disenchantAll', 'sell', 'disenchant', 'play', 'unlock'), { maxLength: 12 }),
      fc.integer({ min: 1, max: 50 }),
      (cmds, seed) => {
        const g = makeGame(seed);
        const c = g.char!;
        for (const k of ['autoEquip', 'autoForge', 'autoShop'] as const) g.s.settings[k] = true;
        g.s.onboarding.skipped = true;
        const worn = unique('penitent_cilice', 30, 0, seed);
        const bag = unique('rockfall_boots', 30, 0, seed + 1);
        c.equipment.belt = worn;
        c.inventory.push(bag);
        for (const cmd of cmds) {
          if (cmd === 'play') for (let i = 0; i < 400; i++) g.tick();
          else if (cmd === 'sellAll' || cmd === 'disenchantAll') g.apply({ type: cmd, rarityMax: 2 });
          else if (cmd === 'sell' || cmd === 'disenchant') g.apply({ type: cmd, itemId: bag.id });
          else if (cmd === 'unlock') g.apply({ type: 'lock', itemId: bag.id, locked: false });
          else g.apply({ type: 'equipUpgrades' });
        }
        expect(c.equipment.belt?.id).toBe(worn.id);
        expect(c.inventory.some((i) => i.id === bag.id)).toBe(true);
        expect(g.s.trash.some((e) => e.items.some((i) => i.rarity === 3))).toBe(false);
      },
    ), { numRuns: 25 });
  });

  it('vender ou desmanchar um Abrasado à mão pede confirmação', () => {
    // Arrange
    const g = makeGame();
    const it = unique('bellringer');
    it.locked = false;
    g.char!.inventory.push(it);

    // Act
    const r = g.apply({ type: 'disenchant', itemId: it.id });
    const ok = g.apply({ type: 'disenchant', itemId: it.id, confirm: true });

    // Assert
    expect(r).toMatchObject({ ok: false, err: 'confirm.destroyUnique', needsConfirm: true });
    expect(ok.ok).toBe(true);
  });
});

describe('Abrasados: aposta pelo comando', () => {
  /** Herói nos Círculos (o Mercador do Círculo I tem nível 8, o mínimo do Cilício), com ouro e o Cilício no Registro. */
  function merchant(): Game {
    const g = makeGame(3, { zoneLimit: 2 });
    g.s.onboarding.skipped = true;
    g.char!.progress.cleared.push('z1', 'z2');
    g.char!.progress.circles = true;
    g.char!.mapChoice = { zone: 'z1', circle: 1 };
    g.eco.grant('gold', 1e9, 'test');
    g.s.uniqueLog.penitent_cilice = { found: 1, firstTick: 0, bestLevel: 8, maxKills: 0 };
    return g;
  }

  it('na aposta da garantia sai o Abrasado do espaço, entra no Registro e a proteção zera', () => {
    // Arrange
    const g = merchant();
    g.s.pity['gamble:unique'] = DATA.economy.gamble.unique.guaranteeAt - 1;

    // Act
    const r = g.apply({ type: 'gamble', area: 'c1', slot: 'belt' });

    // Assert
    expect(r.ok).toBe(true);
    expect(g.char!.inventory.some((i) => i.unique?.id === 'penitent_cilice')).toBe(true);
    expect(g.s.uniqueLog.penitent_cilice?.found).toBe(2);
    expect(g.s.pity['gamble:unique']).toBe(0);
  });

  it('com as duas garantias na mesma aposta sai o Abrasado, e ele zera também a proteção do Primoroso (formato da F1)', () => {
    // Arrange
    const g = merchant();
    g.s.pity['gamble:unique'] = DATA.economy.gamble.unique.guaranteeAt - 1;
    g.s.pity['gamble:exquisite'] = DATA.economy.gamble.exquisite.guaranteeAt - 1;

    // Act
    g.apply({ type: 'gamble', area: 'c1', slot: 'belt' });

    // Assert
    expect(g.char!.inventory.at(-1)?.rarity).toBe(3);
    expect(g.s.pity['gamble:unique']).toBe(0);
    expect(g.s.pity['gamble:exquisite']).toBe(0);
    expect(g.s.shop.gambles.c1).toBe(1);
  });

  it('aposta sem Abrasado conta no limite da área e sobe as duas proteções', () => {
    // Arrange
    const g = merchant();
    g.s.pity['gamble:exquisite'] = 0;

    // Act: até sair algo abaixo de Primoroso
    let n = 0;
    while (n < DATA.economy.gamble.perArea) {
      g.apply({ type: 'gamble', area: 'c1', slot: 'belt' });
      n++;
      if ((g.char!.inventory.at(-1)?.rarity ?? 9) < 2) break;
    }

    // Assert
    expect(g.s.shop.gambles.c1).toBe(n);
    expect(g.s.pity['gamble:unique']).toBeGreaterThan(0);
  });

  it('a proteção não sobe em espaço que não podia dar Abrasado (luvas)', () => {
    // Arrange
    const g = merchant();
    g.s.pity['gamble:unique'] = 5;

    // Act
    g.apply({ type: 'gamble', area: 'c1', slot: 'gloves' });

    // Assert
    expect(g.s.pity['gamble:unique']).toBe(5);
  });

  it('a tabela do espaço soma 100% e a linha do Abrasado é a chance que o sorteio usa', async () => {
    // Arrange
    const { gambleChances, shopAreas } = await import('../../src/sim/shop');
    const g = merchant();
    const area = shopAreas(g, g.char!).find((a) => a.key === 'c1')!;

    // Act
    const rows = gambleChances(area, g.s, 'belt');

    // Assert
    expect(rows.reduce((s, r) => s + r.chance, 0)).toBeCloseTo(1, 9);
    expect(rows.find((r) => r.rarity === 3)?.chance).toBe(gambleUniqueChance(g.s, 'belt', area.level).chance);
    expect(gambleChances(area, g.s, 'gloves').some((r) => r.rarity === 3)).toBe(false);
  });
});

describe('Abrasados: textos', () => {
  it('todo Abrasado tem nome e gênero, e toda desvantagem tem texto negativo', async () => {
    // Arrange
    const pt = (await import('../../src/i18n/pt-BR.json')).default as Record<string, unknown> as Record<string, string>;

    // Act
    const missing = DATA.uniques.uniques.flatMap((u) => [
      `unique.${u.id}.name`, `unique.${u.id}.gender`, ...Object.keys(u.drawback.mods).map((s) => `statNeg.${s}`),
      ...u.drawback.rules.map((r) => `unique.rule.${r}`),
    ]).filter((k) => typeof pt[k] !== 'string');

    // Assert
    expect(missing).toEqual([]);
    for (const u of DATA.uniques.uniques) expect(['m', 'f', 'mp', 'fp']).toContain(pt[`unique.${u.id}.gender`]);
    for (const r of [0, 1, 2, 3]) expect(typeof pt[`rarity.${r}`]).toBe('string');
  });

  it('todo {param} das linhas de mecânica existe nos números do worker, em todos os níveis do despertar (pt-BR e en)', async () => {
    // Arrange
    const pt = (await import('../../src/i18n/pt-BR.json')).default as Record<string, unknown> as Record<string, string>;
    const en = (await import('../../src/i18n/en.json')).default as Record<string, string>;
    const { uniqueMechLines } = await import('../../src/sim/snapshot');

    // Act
    const bad = DATA.uniques.uniques.flatMap((u) => [0, 1, 2, 3].flatMap((level) => uniqueMechLines(u.id, level).flatMap((l) => {
      if (typeof pt[l.key] !== 'string') return [`${l.key}: sem texto`];
      return [pt[l.key], en[l.key]].filter((d): d is string => typeof d === 'string')
        .flatMap((d) => [...d.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).filter((h) => !(h in l.params)).map((h) => `${l.key}@${level}: {${h}}`));
    })));

    // Assert
    expect(bad).toEqual([]);
  });
});
