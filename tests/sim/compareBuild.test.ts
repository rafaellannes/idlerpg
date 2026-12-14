import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { Game, newGameState } from '../../src/sim/game';
import { generateItem } from '../../src/sim/items';
import { DATA } from '../../src/sim/data';
import { buildState } from '../../src/sim/snapshot';
import type { EquipSlot, Item } from '../../src/sim/state';

/**
 * Os cinco casos medidos em docs/propostas/comparar-itens.md (A2): o "melhor" antigo dizia "melhor" e a troca automática
 * vestia, e a build piorava. A conta nova olha cada skill da barra contra os monstros da zona e o chefe, a vida efetiva
 * contra o dano da zona com a recuperação, e veta a troca automática quando a build perde.
 */

let n = 0;
/** Peça Primorosa de nível 14 com os afixos dados ([id, tier, percentil]); os implícitos da base ficam. */
function peca(baseId: string, afixos: [string, number, number][]): Item {
  n++;
  const it = generateItem({ id: `cb${n}`, seed: 1000 + n, ilvl: 14, rarity: 2, baseId, src: 'test', tick: 0, era: 1 });
  it.affixes = afixos.map(([id, tier, roll]) => ({ id, tier, roll }));
  return it;
}

/** A mesma base e os mesmos implícitos de `velha`, com outros afixos: a comparação mede só os afixos. */
function parecida(velha: Item, afixos: [string, number, number][]): Item {
  const it = peca(velha.baseId, afixos);
  it.implicits = structuredClone(velha.implicits);
  return it;
}

/** Heroína nível 14 na zona 5 (Diabretes e Senhor das Brasas com fogo, Cavaleiros com físico), Golpe Cortante na vaga 1. */
function heroina(): Game {
  const g = new Game(newGameState(7), { zoneLimit: Infinity });
  const ok = g.apply({ type: 'createChar', name: 'Caso', skipCampaign: false });
  if (!ok.ok) throw new Error(`createChar: ${ok.err}`);
  const c = g.char!;
  c.level = 14;
  c.attrs = { str: 30, dex: 20, int: 10, vit: 25 };
  c.mapChoice = { zone: 'z5', circle: 0 };
  c.tree.cleave = 5;
  c.equipment = {
    weapon: peca('broadsword', [['wpnPhysInc', 4, 0.6], ['physAdd', 4, 0.5]]),
    shield: peca('buckler', [['life', 4, 0.5], ['armor', 4, 0.5]]),
    helm: peca('iron_helm', [['life', 4, 0.5], ['armor', 4, 0.5]]),
    chest: peca('chainmail', [['life', 4, 0.5], ['armor', 4, 0.5]]),
    gloves: peca('gauntlets', [['life', 4, 0.5], ['armor', 4, 0.5]]),
    boots: peca('greaves', [['life', 4, 0.5], ['resCold', 4, 0.5], ['resLight', 4, 0.5]]),
    belt: peca('leather_belt', [['life', 4, 0.5], ['armor', 4, 0.5]]),
    amulet: peca('onyx_amulet', [['life', 4, 0.5], ['physInc', 4, 0.5]]),
    ring1: peca('iron_ring', [['life', 4, 0.5], ['resCold', 4, 0.5]]),
    // o anel forte (vida e dano): a troca de anel do caso cai no ring1
    ring2: peca('iron_ring', [['life', 4, 1], ['fireAdd', 4, 1], ['resLight', 4, 0.5]]),
  };
  c.inventory = [];
  g.touch();
  return g;
}

const vetoesIn = (g: Game, it: Item, slot: EquipSlot) => g.compareSlots(it).find((s) => s.slot === slot)?.vetoes.map((v) => v.key) ?? [];
const planHas = (g: Game, it: Item) => g.upgradePlan().some((p) => p.itemId === it.id);

describe('comparação pela build: os cinco casos medidos', () => {
  it('caso 1: trocar o anel de fogo por um de frio e raio na zona do fogo não é melhor e não troca sozinho', () => {
    // Arrange
    const g = heroina();
    const c = g.char!;
    c.equipment.ring1 = peca('iron_ring', [['resFire', 4, 1], ['life', 4, 0.3]]);
    const novo = parecida(c.equipment.ring1, [['life', 4, 0.8], ['resCold', 4, 1], ['resLight', 4, 1]]);
    c.inventory.push(novo);
    g.touch();

    // Act
    const better = g.isBetter(novo);

    // Assert: a vida efetiva contra o dano da zona (fogo e físico) cai
    expect(better).toBe(false);
    expect(planHas(g, novo)).toBe(false);
    expect(vetoesIn(g, novo, 'ring1')).toContain('defense');
  });

  it('caso 2: numa build só de fogo, trocar a penetração por mais aumento não é melhor', () => {
    // Arrange
    const g = heroina();
    const c = g.char!;
    c.insignias.cleave = ['conv_fire', null];
    c.equipment.amulet = peca('onyx_amulet', [['firePen', 4, 0.7], ['fireInc', 4, 0.5], ['resAll', 4, 0.5]]);
    const novo = parecida(c.equipment.amulet, [['fireInc', 4, 0.9], ['physInc', 4, 0.6], ['resAll', 4, 0.5]]);
    c.inventory.push(novo);
    g.touch();

    // Act
    const cmp = g.compare(novo);

    // Assert: contra Diabretes (40% de fogo) e o chefe (50%) o dano cai
    expect(cmp.dps).toBeLessThan(0);
    expect(g.isBetter(novo)).toBe(false);
    expect(planHas(g, novo)).toBe(false);
  });

  it('caso 3: trocar roubo de vida e vida por abate por +vida perde recuperação e não troca sozinho', () => {
    // Arrange
    const g = heroina();
    const c = g.char!;
    c.equipment.ring1 = peca('iron_ring', [['lifeLeech', 4, 0.8], ['lifeOnKill', 4, 0.8], ['resCold', 4, 0.5]]);
    const novo = parecida(c.equipment.ring1, [['life', 4, 0.6], ['resCold', 4, 0.5]]);
    c.inventory.push(novo);
    g.touch();

    // Act
    const better = g.isBetter(novo);

    // Assert
    expect(better).toBe(false);
    expect(planHas(g, novo)).toBe(false);
    expect(vetoesIn(g, novo, 'ring1')).toContain('recovery');
  });

  it('caso 4: o +1 rank de área conta para a skill de área da barra (o Redemoinho cai de rank e a troca é vetada)', () => {
    // Arrange
    const g = heroina();
    const c = g.char!;
    c.loadout = ['cleave', 'whirlwind', null, null];
    c.tree.whirlwind = 4;
    c.equipment.helm = peca('iron_helm', [['rankArea', 4, 0.5], ['armor', 4, 0.5]]);
    const novo = parecida(c.equipment.helm, [['life', 4, 0.6], ['armor', 4, 0.5]]);
    c.inventory.push(novo);
    g.touch();

    // Act
    const better = g.isBetter(novo);

    // Assert
    expect(better).toBe(false);
    expect(planHas(g, novo)).toBe(false);
    const helm = g.compareSlots(novo).find((s) => s.slot === 'helm')!;
    expect(helm.vetoes.find((v) => v.key === 'skill')).toMatchObject({ key: 'skill', skill: 'whirlwind' });
  });

  it('caso 5: a peça vestida travada não sai na troca automática', () => {
    // Arrange
    const g = heroina();
    const c = g.char!;
    const meu = peca('iron_ring', [['lifeLeech', 4, 0.8], ['resFire', 4, 0.5]]);
    meu.locked = true;
    c.equipment.ring1 = meu;
    const novo = parecida(meu, [['life', 4, 0.9], ['resFire', 4, 0.6]]);
    c.inventory.push(novo);
    g.touch();

    // Act
    g.equipUpgrades();

    // Assert
    expect(c.equipment.ring1?.id).toBe(meu.id);
    expect(vetoesIn(g, novo, 'ring1')).toContain('locked');
  });

  it('uma melhoria limpa (arma melhor, nada a perder) continua melhor e a troca automática veste', () => {
    // Arrange
    const g = heroina();
    const c = g.char!;
    const novo = parecida(c.equipment.weapon!, [['wpnPhysInc', 4, 1], ['physAdd', 4, 1]]);
    c.inventory.push(novo);
    g.touch();

    // Act
    const better = g.isBetter(novo);
    g.equipUpgrades();

    // Assert
    expect(better).toBe(true);
    expect(c.equipment.weapon?.id).toBe(novo.id);
  });
});

describe('comparação pela build: propriedade da troca automática', () => {
  const STATS: [string, number][] = [['life', 4], ['armor', 4], ['resFire', 4], ['resCold', 4], ['resLight', 4], ['physInc', 4], ['fireInc', 4],
    ['lifeLeech', 4], ['lifeOnKill', 4], ['rankArea', 4], ['firePen', 4], ['physAdd', 4]];
  const BASES = ['iron_ring', 'iron_helm', 'onyx_amulet', 'greaves', 'gauntlets', 'leather_belt'];

  it('depois de "Equipar melhorias", nenhuma skill da barra perde além do limite e nenhum check de resistência que passava deixa de passar', () => {
    const C = DATA.config.compare;
    fc.assert(fc.property(
      fc.array(fc.record({ base: fc.constantFrom(...BASES), affs: fc.uniqueArray(fc.constantFrom(...STATS.keys()), { minLength: 1, maxLength: 3 }), roll: fc.double({ min: 0, max: 1, noNaN: true }) }), { minLength: 1, maxLength: 6 }),
      (pieces) => {
        // Arrange
        const g = heroina();
        const c = g.char!;
        c.loadout = ['cleave', 'whirlwind', null, null];
        c.tree.whirlwind = 4;
        for (const p of pieces) c.inventory.push(peca(p.base, p.affs.map((k) => { const [id, tier] = STATS[k]!; return [id, tier, p.roll]; })));
        g.touch();
        const before = g.buildEval();
        const checksBefore = g.evaluateChecks(g.currentContent()).filter((r) => r.key.startsWith('res') && r.ok).map((r) => r.key);

        // Act
        g.equipUpgrades();

        // Assert
        const after = g.buildEval();
        before.skills.forEach((s, i) => {
          const t = after.skills[i];
          if (!s || !t || s.zone <= 0) return;
          expect(t.zone / s.zone - 1).toBeGreaterThanOrEqual(-C.skillLossMax - 1e-9);
          expect(t.boss / s.boss - 1).toBeGreaterThanOrEqual(-C.skillLossMax - 1e-9);
        });
        const okAfter = new Set(g.evaluateChecks(g.currentContent()).filter((r) => r.ok).map((r) => r.key));
        for (const k of checksBefore) expect(okAfter.has(k)).toBe(true);
      },
    ), { numRuns: 40 });
  });
});

describe('comando compareItem e a comparação no snapshot', () => {
  it('deve montar os dois anéis lado a lado, com o veto, o que a troca automática faz e as linhas alinhadas', () => {
    // Arrange: o caso 1 (anel de fogo trocado por frio e raio na zona do fogo)
    const g = heroina();
    const c = g.char!;
    c.equipment.ring1 = peca('iron_ring', [['resFire', 4, 1], ['life', 4, 0.3]]);
    const novo = parecida(c.equipment.ring1, [['life', 4, 0.8], ['resCold', 4, 1], ['resLight', 4, 1]]);
    c.inventory.push(novo);
    g.touch();

    // Act
    const r = g.apply({ type: 'compareItem', itemId: novo.id, slot: 'ring1' });
    const view = buildState(g, []).compare;

    // Assert
    expect(r.ok).toBe(true);
    expect(view?.slot).toBe('ring1');
    expect(view?.slots.map((s) => s.slot)).toEqual(['ring1', 'ring2']);
    const ring1 = view!.slots[0]!;
    expect(ring1.verdict).toBe('warn');
    expect(ring1.auto).toBe('keep');
    expect(ring1.vetoes.map((v) => v.key)).toContain('defense');
    expect(ring1.worn?.id).toBe(c.equipment.ring1.id);
    // o fogo sai (só na vestida) e o frio entra (só na da bolsa), cada um na sua linha
    const fire = ring1.rows.find((x) => x.kind === 'affix' && x.stat === 'resFire' && !x.fixed);
    const cold = ring1.rows.find((x) => x.kind === 'affix' && x.stat === 'resCold' && !x.fixed);
    expect(fire).toMatchObject({ bag: null });
    expect(fire!.diff).toBeLessThan(0);
    expect(cold).toMatchObject({ worn: null });
    expect(view!.zone.dmgTypes).toEqual(expect.arrayContaining(['fire', 'phys']));
    expect(ring1.res.find((x) => x.type === 'fire')?.to).toBeLessThan(ring1.res.find((x) => x.type === 'fire')!.from);
  });

  it('a seta da bolsa vira alerta quando a ficha sobe mas a build perde', () => {
    // Arrange: o caso 4 (elmo de vida sem o +1 de área)
    const g = heroina();
    const c = g.char!;
    c.loadout = ['cleave', 'whirlwind', null, null];
    c.tree.whirlwind = 4;
    c.equipment.helm = peca('iron_helm', [['rankArea', 4, 0.5], ['armor', 4, 0.5]]);
    const novo = parecida(c.equipment.helm, [['life', 4, 0.6], ['armor', 4, 0.5]]);
    c.inventory.push(novo);
    g.touch();

    // Act
    const cmp = buildState(g, []).inventory.find((i) => i.id === novo.id)?.cmp;

    // Assert
    expect(cmp?.better).toBe(false);
    expect(cmp?.warn).toBe(true);
  });

  it('travar a vestida muda a comparação na hora (o cadeado entra na chave do cache)', () => {
    // Arrange: a melhoria limpa de arma
    const g = heroina();
    const c = g.char!;
    const novo = parecida(c.equipment.weapon!, [['wpnPhysInc', 4, 1], ['physAdd', 4, 1]]);
    c.inventory.push(novo);
    g.touch();
    g.apply({ type: 'compareItem', itemId: novo.id });
    const before = buildState(g, []);

    // Act
    g.apply({ type: 'lock', itemId: c.equipment.weapon!.id, locked: true });
    const after = buildState(g, []);

    // Assert
    expect(before.compare?.slots[0]?.auto).toBe('equip');
    expect(before.inventory.find((i) => i.id === novo.id)?.cmp?.better).toBe(true);
    expect(after.compare?.slots[0]?.auto).toBe('locked');
    expect(after.inventory.find((i) => i.id === novo.id)?.cmp?.better).toBe(false);
  });

  it('itemId null fecha; a peça que já saiu da bolsa (vendida pelo filtro sob o mouse) fecha sem aviso', () => {
    // Arrange
    const g = heroina();
    const novo = parecida(g.char!.equipment.weapon!, [['wpnPhysInc', 4, 1]]);
    g.char!.inventory.push(novo);
    g.apply({ type: 'compareItem', itemId: novo.id });

    // Act
    const closed = g.apply({ type: 'compareItem', itemId: null });
    g.apply({ type: 'compareItem', itemId: novo.id });
    const toasts = g.toasts.length;
    const missing = g.apply({ type: 'compareItem', itemId: 'nao-existe' });

    // Assert
    expect(closed.ok).toBe(true);
    expect(missing.ok).toBe(true);
    expect(g.comparing).toBeNull();
    expect(buildState(g, []).compare).toBeNull();
    expect(g.toasts.length).toBe(toasts);
  });
});
