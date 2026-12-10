import { describe, expect, it } from 'vitest';
import { setLang } from '../../src/i18n';
import { attrHintText, roman } from '../../src/ui/format';
import { buildState } from '../../src/sim/snapshot';
import { makeGame } from '../sim/helpers';

describe('attrHintText', () => {
  it('deve descrever o efeito de 1 ponto com os números dos dados (o texto fixo ficou errado quando o ponto passou a valer 5×)', () => {
    // Arrange
    setLang('pt-BR');
    const s = buildState(makeGame(), []).stats!;

    // Act
    const hint = attrHintText(s.attrPerPoint.str);

    // Assert
    expect(hint).toBe('+10 de vida máxima, +2,5% de dano físico aumentado');
  });

  it('não deve arredondar o efeito (0,75% de velocidade de ataque aparecia como 0,8%)', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    const hint = attrHintText([{ stat: 'attackSpeedInc', v: 0.75 }]);

    // Assert
    expect(hint).toBe('+0,75% de velocidade de ataque');
  });
});

describe('roman', () => {
  it('escreve os Círculos de I a X', () => {
    // Act
    const all = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(roman);

    // Assert
    expect(all).toEqual(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']);
  });
});
