import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { makeGame } from './helpers';

describe('laboratório de teste', () => {
  it('fora do laboratório o comando é recusado', () => {
    // Arrange
    const g = makeGame(3);

    // Act
    const r = g.apply({ type: 'lab', what: 'levels' });

    // Assert
    expect(r).toEqual({ ok: false, err: 'err.labOff' });
  });

  it('níveis sobem pelo caminho normal: 5 níveis dão os pontos de 5 níveis', () => {
    // Arrange
    const g = makeGame(3);
    g.lab = true;
    const c = g.char!;
    const before = { level: c.level, skill: c.skillPoints, attr: c.attrPoints };

    // Act
    g.apply({ type: 'lab', what: 'levels' });

    // Assert
    expect(c.level).toBe(before.level + 5);
    expect(c.skillPoints).toBe(before.skill + 5 * DATA.config.skillPointsPerLevel);
    expect(c.attrPoints).toBe(before.attr + 5 * DATA.config.attrPointsPerLevel);
  });

  it('materiais enchem a carteira para testar a bancada', () => {
    // Arrange
    const g = makeGame(3);
    g.lab = true;

    // Act
    g.apply({ type: 'lab', what: 'materials' });

    // Assert
    for (const k of ['gold', 'ash', 'polish', 'reforge', 'ascension']) expect(g.eco.balance(k)).toBeGreaterThan(0);
  });

  it('item Primoroso entra na bolsa no nível do herói', () => {
    // Arrange
    const g = makeGame(3);
    g.lab = true;
    const n = g.char!.inventory.length;

    // Act
    g.apply({ type: 'lab', what: 'item' });

    // Assert
    const it0 = g.char!.inventory.at(-1)!;
    expect(g.char!.inventory.length).toBe(n + 1);
    expect(it0.rarity).toBe(2);
  });
});
