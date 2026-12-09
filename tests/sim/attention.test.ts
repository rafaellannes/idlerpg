import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { buildState } from '../../src/sim/snapshot';
import { insigniaFits } from '../../src/sim/skills';
import { skillDef } from '../../src/sim/stats';
import { makeGame, makeItem } from './helpers';

describe('atenção do menu (buildState)', () => {
  it('não deve chamar atenção para nada num herói recém-criado', () => {
    // Arrange
    const g = makeGame();

    // Act
    const a = buildState(g, []).attention;

    // Assert
    expect(a).toEqual({});
  });

  it('deve marcar Skills quando há Insígnia guardada que cabe numa skill equipada com encaixe livre', () => {
    // Arrange
    const g = makeGame();
    const main = skillDef(g.char!.loadout[0]!);
    const ins = DATA.insignias.insignias.find((i) => insigniaFits(i, main))!;
    g.eco.grant(`ins:${ins.id}`, 1, 'test');

    // Act
    const a = buildState(g, []).attention;

    // Assert
    expect(a.skills).toBe('dot');
  });

  it('deve avisar no Inventário quando a bolsa está cheia', () => {
    // Arrange
    const g = makeGame();
    g.char!.equipment.weapon = makeItem({ ilvl: 30, rarity: 2, baseId: 'short_sword' });
    for (let i = 0; i < DATA.config.inventorySize; i++) g.char!.inventory.push(makeItem({ ilvl: 1, rarity: 0, baseId: 'short_sword' }));

    // Act
    const a = buildState(g, []).attention;

    // Assert
    expect(a.inventory).toBe('warn');
  });
});
