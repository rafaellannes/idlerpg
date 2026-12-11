import { describe, expect, it } from 'vitest';
import { buildState } from '../../src/sim/snapshot';
import { makeGame } from './helpers';

/** A lista "Heróis da Era" da abertura mostra a zona e o Círculo de cada herói: o dado vem pronto do worker. */

describe('lista de heróis no snapshot: zona e Círculo', () => {
  it('herói novo aparece no Pátio (z1), na campanha (Círculo 0)', () => {
    // Arrange
    const g = makeGame(3);

    // Act
    const [h] = buildState(g, []).characters;

    // Assert
    expect(h).toMatchObject({ name: 'Teste', level: 1, active: true, zone: 'z1', circle: 0 });
  });

  it('cada herói leva o próprio mapa escolhido, também o que não está ativo', () => {
    // Arrange
    const g = makeGame(4);
    const first = g.s.active;
    g.s.characters[0]!.mapChoice = { zone: 'z3', circle: 2 };
    expect(g.apply({ type: 'createChar', name: 'Segundo', skipCampaign: false }).ok).toBe(true);

    // Act
    const list = buildState(g, []).characters;

    // Assert
    expect(list).toHaveLength(2);
    expect(list.find((h) => h.id === first)).toMatchObject({ active: false, zone: 'z3', circle: 2 });
    expect(list.find((h) => h.id !== first)).toMatchObject({ name: 'Segundo', active: true, zone: 'z1', circle: 0 });
  });
});
