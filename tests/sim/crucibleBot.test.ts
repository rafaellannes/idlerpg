import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { generateItem } from '../../src/sim/items';
import { PRESETS, botCrucibleStats, temperReserve, useCrucible } from '../../src/sim/bot';
import type { StatKey } from '../../src/data/schemas';
import type { AffixRoll, Item } from '../../src/sim/state';
import { makeGame } from './helpers';

/** Espada Encantada com os afixos dados (por stat), na bolsa. */
function sword(id: string, stats: StatKey[], rarity: 1 | 2 = 1): Item {
  const it = generateItem({ id, seed: id.length * 31, ilvl: 30, rarity, baseId: 'broadsword', src: 'teste', tick: 0, era: 1 });
  const affixes: AffixRoll[] = stats.map((st) => {
    const def = DATA.affixes.affixes.find((a) => a.stat === st && a.slots.includes('weapon'))!;
    return { id: def.id, tier: 3, roll: 0.5 };
  });
  return { ...it, affixes };
}

const WANT: StatKey[] = ['physAdd', 'attackSpeedInc', 'critMulti'];

describe('Crisol do jogador (bot das personas)', () => {
  it('junta duas peças da bolsa com stats queridos diferentes, marca os dois e nunca mexe no equipado', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    const worn = c.equipment.weapon!;
    const wornBefore = structuredClone(worn);
    c.inventory.push(sword('aaaa', ['physAdd', 'manaRegen']), sword('bbbbbb', ['attackSpeedInc', 'str']));
    g.eco.grant('ash', 1e6, 'teste');
    const fusions = botCrucibleStats.fusions;

    // Act
    const did = useCrucible(g, WANT);

    // Assert
    expect(did).toBe(true);
    expect(botCrucibleStats.fusions).toBe(fusions + 1);
    expect(c.equipment.weapon).toEqual(wornBefore);
    expect(c.inventory.filter((i) => i.baseId === 'broadsword').length).toBe(1);
    const last = g.crucibleLast!;
    const marked = last.fate.filter((f) => f.outcome !== 'new').length;
    expect(marked).toBe(2);
  });

  it('não funde quando o par não traz 2 stats queridos diferentes', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    c.inventory.push(sword('aaaa', ['physAdd', 'manaRegen']), sword('bbbbbb', ['physAdd', 'str']));
    g.eco.grant('ash', 1e6, 'teste');

    // Act / Assert
    expect(useCrucible(g, WANT)).toBe(false);
    expect(c.inventory.length).toBe(2);
  });

  it('guarda a Cinza da próxima Têmpera dos equipados: sem sobra, não funde', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    c.inventory.push(sword('aaaa', ['physAdd']), sword('bbbbbb', ['attackSpeedInc']));
    const reserve = temperReserve(g);
    g.eco.grant('ash', reserve, 'teste');

    // Act / Assert
    expect(reserve).toBeGreaterThan(0);
    expect(useCrucible(g, WANT)).toBe(false);
    expect(g.eco.balance('ash')).toBe(reserve);
  });

  it('cada preset diz o que quer, só com stats que existem em afixos', () => {
    // Arrange
    const stats = new Set(DATA.affixes.affixes.map((a) => a.stat));

    // Assert
    for (const p of PRESETS) {
      expect(p.wants.length, p.id).toBeGreaterThan(0);
      expect(p.wants.filter((st) => !stats.has(st)), p.id).toEqual([]);
    }
  });
});
