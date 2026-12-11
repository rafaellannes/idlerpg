import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { contentFor } from '../../src/sim/map';

/**
 * Experiência por zona (F1, parte 13; teste do usuário, 1b): no Pátio os monstros são de nível 1 e quase todos comuns, e a
 * heroína chegava ao fim dele no nível 3, quando o Salão pede nível 3 e vida e dano de nível 5. A zona com `xpMult` multiplica
 * a experiência dos abates na campanha; os Círculos na mesma zona seguem o próprio multiplicador (o do Fervor).
 */
describe('experiência multiplicada por zona (contentFor)', () => {
  it('deve usar o multiplicador do Pátio no Pátio da campanha', () => {
    // Arrange
    const z1 = DATA.zoneById.get('z1')!;

    // Act
    const content = contentFor('z1', 0, 0, 1);

    // Assert
    expect(z1.xpMult).toBeGreaterThan(1);
    expect(content.xpMult).toBe(z1.xpMult);
  });

  it('deve manter 1 na zona que não tem multiplicador (Salão)', () => {
    // Arrange
    const z2 = DATA.zoneById.get('z2')!;

    // Act
    const content = contentFor('z2', 0, 0, 1);

    // Assert
    expect(z2.xpMult).toBeUndefined();
    expect(content.xpMult).toBe(1);
  });

  it('não deve levar o multiplicador do Pátio para os Círculos jogados nele', () => {
    // Arrange
    const circle = DATA.zones.circles[0]!.n;

    // Act
    const content = contentFor('z1', circle, 0, 1, ['z1'], 0);

    // Assert
    expect(content.xpMult).toBe(1);
  });
});
