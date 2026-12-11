import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { triggerSchema, type TriggerOn } from '../../src/data/schemas';
import { DATA } from '../../src/sim/data';
import { buildFrame, buildState } from '../../src/sim/snapshot';
import { loadoutSkills } from '../../src/sim/skills';
import { computeStats } from '../../src/sim/stats';
import { TriggerRuntime, type ResolvedTrigger, type TrigEvent, type TrigHost } from '../../src/sim/triggers';
import { sheetOf, vowWarnings } from '../../src/sim/treeWhatIf';
import type { Game } from '../../src/sim/game';
import type { MapRun } from '../../src/sim/combat';
import { makeGame } from './helpers';

const vow = (id: string) => DATA.classes.classes[0]!.nodes.find((n) => n.id === id)!;
const AT = { level: 30, resPenalty: 0 };

describe('Votos na ficha (ganho e fraqueza sempre juntos)', () => {
  it('Pacto de Sangue: mais DPS, vida por abate em dobro; poção mais fraca e sem regeneração', () => {
    // Arrange
    const g = heroWith({ thick: 1 });
    const off = sheetOf(g.char!, AT);

    // Act
    const on = sheetOf(withNode(g, 'vow_blood_pact'), AT);

    // Assert
    expect(on.dps / off.dps).toBeCloseTo(1 + vow('vow_blood_pact').vow!.more.hit!, 5);
    expect(on.potionHeal).toBeLessThan(off.potionHeal);
    expect(on.lifeRegen).toBe(0);
  });

  it('Bastião: mais armadura e bloqueio; menos velocidade de ataque', () => {
    // Arrange
    const g = heroWith({});
    const off = sheetOf(g.char!, AT);

    // Act
    const on = sheetOf(withNode(g, 'vow_bastion'), AT);

    // Assert
    expect(on.armor).toBeGreaterThanOrEqual(off.armor);
    expect(on.block).toBeGreaterThan(off.block);
    expect(on.attackSpeed).toBeLessThan(off.attackSpeed);
  });

  it('Bastião: o bloqueio passa do teto de 50% até o teto novo dele', () => {
    // Arrange: bloqueio de 70 antes do Voto
    const g = heroWith({});
    const c = withNode(g, 'vow_bastion');

    // Act
    const st = computeStats(c, { extraMods: { block: 55 } });

    // Assert
    expect(st.block).toBe(Math.min(vow('vow_bastion').vow!.blockCap!, 55 + (vow('vow_bastion').mods.block ?? 0)));
    expect(st.block).toBeGreaterThan(DATA.progression.caps.block);
  });

  it('Mão Firme: mais dano de acerto e crítico zerado', () => {
    // Arrange
    const g = heroWith({});
    const off = sheetOf(g.char!, AT);

    // Act
    const on = sheetOf(withNode(g, 'vow_steady_hand'), AT);

    // Assert
    expect(on.critChance).toBe(0);
    expect(off.critChance).toBeGreaterThan(0);
    expect(on.dps).toBeGreaterThan(off.dps);
  });

  it('Ruína em Cadeia: menos vida, e as cadeias passam a ir até 8 elos sem perder chance', () => {
    // Arrange
    const g = heroWith({});
    const before = computeStats(g.char!);

    // Act
    const st = computeStats(withNode(g, 'vow_fuse'));

    // Assert
    expect(st.life).toBeLessThan(before.life);
    expect(st.vow).toMatchObject({ maxDepth: 8, keepRootCoef: true, perLinkMore: vow('vow_fuse').vow!.more.perChainLink });
    expect(before.vow).toMatchObject({ maxDepth: DATA.triggers.rules.maxDepth, keepRootCoef: false, perLinkMore: 0 });
  });
});

describe('avisos de Votos que se anulam', () => {
  it('Mão Firme avisa quais nós de crítico comprados deixam de valer e quantos pontos, antes e depois da compra', () => {
    // Arrange
    const g = heroWith({ brute: 1, precision: 2 });

    // Act
    const before = vowWarnings(g.char!);
    const after = vowWarnings(withNode(g, 'vow_steady_hand'));

    // Assert
    expect(before).toContainEqual({ vow: 'vow_steady_hand', bought: false, key: 'tree.warn.noCrit', ids: ['precision'], pts: 2 });
    expect(after).toContainEqual({ vow: 'vow_steady_hand', bought: true, key: 'tree.warn.noCrit', ids: ['precision'], pts: 2 });
  });

  it('Pira Adormecida avisa os gatilhos de abate da build e briga com a Ruína em Cadeia', () => {
    // Arrange
    const g = heroWith({ open_wounds: 1, gore: 2, corpse_burst: 1, vow_fuse: 1 });

    // Act
    const w = vowWarnings(g.char!).filter((x) => x.vow === 'vow_banked_ember');

    // Assert
    expect(w).toContainEqual({ vow: 'vow_banked_ember', bought: false, key: 'tree.warn.bank', ids: ['node:corpse_burst'], pts: 0 });
    expect(w).toContainEqual({ vow: 'vow_banked_ember', bought: false, key: 'tree.warn.vows', ids: ['vow_fuse'], pts: 0 });
  });

  it('a tela recebe os avisos e os números do texto de cada Voto', () => {
    // Arrange
    const g = heroWith({ precision: 1, brute: 1 });

    // Act
    const tree = buildState(g, []).tree!;
    const steady = tree.entries.find((e) => e.id === 'vow_steady_hand')!;

    // Assert
    expect(tree.vowWarnings.map((w) => w.key)).toContain('tree.warn.noCrit');
    expect(steady.vowParams).toEqual({ hit: 40 });
    expect(steady.whatIf?.sheet.find((x) => x.key === 'critChance')?.after).toBe(0);
  });
});

describe('TriggerRuntime com as regras do Voto', () => {
  it('com a chance que não cai, o elo passa adiante o coeficiente da raiz', () => {
    // Arrange
    const fired: number[] = [];
    const rt = new TriggerRuntime(1, { hasBuff: () => false, fire: (f) => fired.push(f.coef) });
    rt.setTriggers([resolved('t', 'kill', 0.5)]);
    rt.setRules(8, true);

    // Act: 20 raízes com coeficiente 0,8 (a chance de cada uma é sorteada; as que saem levam o coeficiente)
    for (let k = 0; k < 20; k++) rt.emit(root('kill', 0.8, rt.newChain()));
    rt.process();

    // Assert: sem a regra, o elo levaria 0,8 × 0,5 = 0,4
    expect(fired.length).toBeGreaterThan(0);
    expect(new Set(fired)).toEqual(new Set([0.8]));
  });

  it('nunca passa do teto de profundidade que a build pôs, mesmo com elos que se repetem sem fim', async () => {
    await fc.assert(fc.property(fc.integer({ min: 1, max: 8 }), fc.boolean(), fc.nat(), (maxDepth, keep, seed) => {
      // Arrange: cada abate dispara um efeito que mata de novo (cadeia infinita sem o teto)
      let deepest = 0;
      // eslint-disable-next-line prefer-const
      let rt: TriggerRuntime;
      const host: TrigHost = {
        hasBuff: () => false,
        fire: (f) => { deepest = Math.max(deepest, f.depth); rt.emit({ ...f.ev, depth: f.depth, coef: f.coef }); },
      };
      rt = new TriggerRuntime(seed, host);
      rt.setTriggers([resolved('loop', 'kill', 1)]);
      rt.setRules(maxDepth, keep);

      // Act
      rt.emit(root('kill', 1, rt.newChain()));
      for (let t = 0; t < 40 && rt.pending > 0; t++) rt.process();

      // Assert
      expect(deepest).toBeLessThanOrEqual(maxDepth);
      expect(rt.pending).toBe(0);
    }));
  });
});

describe('Pira Adormecida no combate', () => {
  it('o abate fora da suprema vira brasa guardada e não dispara o gatilho de abate', () => {
    // Arrange: Corpos que Estouram sempre explodiria
    const { run } = arenaWith({ vow_banked_ember: 1 });
    const i = run.mon.spawn('skeleton', 'normal', 5, 5, 5, 0, []);

    // Act
    run.kill(i);
    run.trig.process();

    // Assert
    expect(run.bank).toEqual([{ x: run.mon.x[i], y: run.mon.y[i] }]);
    expect(run.trig.stats.links).toBe(0);
  });

  it('a suprema detona todas as brasas juntas, fere quem está perto delas e esvazia a pira', () => {
    // Arrange
    const { run, ult } = arenaWith({ vow_banked_ember: 1 });
    run.bank = [{ x: 5, y: 5 }, { x: 5.2, y: 5 }];
    const near = run.mon.spawn('knight', 'normal', 30, 5, 5.3, 0, []);
    const far = run.mon.spawn('knight', 'normal', 30, 15, 9, 0, []);
    const hp = [run.mon.hp[near]!, run.mon.hp[far]!];

    // Act
    run.cast(3, ult, near);

    // Assert
    expect(run.mon.hp[near]).toBeLessThan(hp[0]!);
    expect(run.mon.hp[far]).toBe(hp[1]);
    expect(run.bank).toEqual([]);
  });

  it('sem o Voto, o abate segue disparando os gatilhos de abate como antes', () => {
    // Arrange
    const { run } = arenaWith({});
    const i = run.mon.spawn('skeleton', 'normal', 5, 5, 5, 0, []);

    // Act
    run.kill(i);
    run.trig.process();

    // Assert
    expect(run.bank).toEqual([]);
    expect(run.trig.stats.links).toBe(1);
  });
});

describe('Pira e gatilhos no quadro da arena', () => {
  it('o abate guardado sai como efeito "bank" e a brasa fica no quadro, com o teto da Pira', () => {
    // Arrange
    const { g, run } = arenaWith({ vow_banked_ember: 1 });
    const i = run.mon.spawn('skeleton', 'normal', 5, 5, 5, 0, []);
    run.fx = [];

    // Act
    run.kill(i);
    const fx = run.fx.filter((f) => f.t === 'trig').map((f) => f.t === 'trig' && f.e);
    const frame = buildFrame(g)!;

    // Assert
    expect(fx).toEqual(['bank']);
    expect(frame.bank).toEqual([run.mon.x[i], run.mon.y[i]]);
    expect(frame.hero.vows).toEqual(['vow_banked_ember']);
    expect(frame.hero.bankMax).toBe(DATA.classes.classes[0]!.nodes.find((n) => n.id === 'vow_banked_ember')!.vow!.bank!.max);
  });

  it('a detonação sai como uma explosão "pyre" por brasa, sem se confundir com o "explode" dos gatilhos', () => {
    // Arrange
    const { run, ult } = arenaWith({ vow_banked_ember: 1 });
    run.bank = [{ x: 5, y: 5 }, { x: 6, y: 5 }, { x: 7, y: 5 }];
    const near = run.mon.spawn('knight', 'normal', 30, 5, 5.3, 0, []);
    run.fx = [];

    // Act
    run.cast(3, ult, near);

    // Assert
    const trig = run.fx.filter((f) => f.t === 'trig');
    expect(trig.filter((f) => f.t === 'trig' && f.e === 'pyre')).toHaveLength(3);
    expect(trig.some((f) => f.t === 'trig' && f.e === 'explode' && f.d === 0 && !f.src)).toBe(false);
  });

  it('o efeito de gatilho leva o id do gatilho que disparou', () => {
    // Arrange
    const { run } = arenaWith({});
    const i = run.mon.spawn('skeleton', 'normal', 5, 5, 5, 0, []);
    run.mon.spawn('skeleton', 'normal', 5, 5.05, 5, 0, []);
    run.fx = [];

    // Act
    run.kill(i);
    run.trig.process();

    // Assert
    expect(run.fx.find((f) => f.t === 'trig')).toMatchObject({ e: 'explode', src: 'always' });
  });

  it('sem Voto, o quadro não traz Voto nem brasa', () => {
    // Arrange
    const { g } = arenaWith({});

    // Act
    const frame = buildFrame(g)!;

    // Assert
    expect(frame.hero.vows).toEqual([]);
    expect(frame.hero.bankMax).toBe(0);
    expect(frame.bank).toEqual([]);
  });
});

// Helpers

function heroWith(tree: Record<string, number>): Game {
  const g = makeGame();
  g.char!.level = 30;
  Object.assign(g.char!.tree, tree);
  return g;
}

function withNode(g: Game, id: string) {
  const c = g.char!;
  return { ...c, tree: { ...c.tree, [id]: 1 } };
}

/** Mapa com a Suprema na barra, um gatilho de abate garantido e a árvore pedida (sem os monstros do mapa). */
function arenaWith(tree: Record<string, number>): { g: Game; run: MapRun; ult: NonNullable<ReturnType<typeof loadoutSkills>[number]> } {
  const g = makeGame();
  g.tick();
  const c = g.char!;
  c.level = 30;
  c.slotsOpen = ['main', 'area', 'buff', 'ultimate'];
  c.tree.unleash = 1;
  c.loadout[3] = 'unleash';
  Object.assign(c.tree, tree);
  const run = g.run!;
  const skills = loadoutSkills(c);
  run.setStats(computeStats(c), skills, c.ai);
  run.trig.setTriggers([resolved('always', 'kill', 1)]);
  run.hero.hp = run.stats.life;
  run.hero.mana = 999;
  run.mon.clear();
  return { g, run, ult: skills[3]! };
}

function resolved(id: string, on: TriggerOn, procCoef: number): ResolvedTrigger {
  const def = triggerSchema.parse({ id, on, effect: 'explode', dmg: { from: 'hit', eff: 0 }, radius: 0.1, chance: 1, icd: 0, procCoef });
  return { key: `t:${id}`, def, icdTicks: 0, scopeSkill: null };
}

function root(on: TriggerOn, coef: number, chain: number): TrigEvent {
  return { on, x: 0, y: 0, target: 0, tier: 0, ail: 0, victimMaxHp: 0, pk: null, depth: 0, coef, chain, rootSkill: null };
}
