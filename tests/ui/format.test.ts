import { toastText } from '../../src/ui/hud';
import { describe, expect, it } from 'vitest';
import { setLang, t, tList, tn } from '../../src/i18n';
import { attrHintText, itemTitle, roman } from '../../src/ui/format';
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

describe('nome do Primoroso: o segundo nome concorda com o gênero do primeiro (pedido da coordenação: "Clausura Eterno")', () => {
  const title = (a: number, b: number) => itemTitle({ rarity: 2, baseId: 'short_sword', name: [a, b], affixes: [] });

  it('nome feminino leva a forma feminina, masculino a masculina, e "do/da X" não muda', () => {
    // Arrange
    setLang('pt-BR');
    const n1 = tList('exq1');
    const n2 = tList('exq2');
    const clausura = n1.indexOf('Clausura');
    const pressagio = n1.indexOf('Presságio');

    // Act
    const fem = title(clausura, n2.indexOf('Eterno'));
    const masc = title(pressagio, n2.indexOf('Eterno'));
    const fixed = title(clausura, n2.indexOf('da Forja'));

    // Assert
    expect(fem).toBe('Clausura Eterna');
    expect(masc).toBe('Presságio Eterno');
    expect(fixed).toBe('Clausura da Forja');
  });

  it('cada nome tem gênero e cada segundo nome tem a forma feminina (as listas andam juntas)', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    const g = tList('exq1.gender');
    const f = tList('exq2.f');

    // Assert
    expect(g.length).toBe(tList('exq1').length);
    expect(g.every((x) => x === 'm' || x === 'f')).toBe(true);
    expect(f.length).toBe(tList('exq2').length);
    tList('exq2').forEach((m, i) => { if (m.startsWith('d')) expect(f[i]).toBe(m); else expect(f[i]).not.toBe(m); });
  });
});

describe('tn: plural de verdade pelo i18n (nada de "(s)")', () => {
  it('escolhe zero, um ou muitos pelo número', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    const forms = [0, 1, 3].map((n) => tn('bench.cr.done.fresh', n));
    const noZero = tn('bench.cr.prev.all', 0);

    // Assert
    expect(forms).toEqual(['nenhum afixo novo', '1 afixo novo sorteado', '3 afixos novos sorteados']);
    expect(noZero).toBe(t('bench.cr.prev.all.many', { n: 0 }));
  });
});

describe('toastText das ordens de forja', () => {
  it('lista só o que a forja fez, com plural de verdade', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    const one = toastText('toast.forgeOrders', { tempers: 1, refines: 2, kindles: 0, reforges: 1, gold: 120 });
    const many = toastText('toast.forgeOrders', { tempers: 0, refines: 0, kindles: 0, reforges: 2, gold: 120 });

    // Assert
    expect(one).toBe('Ordens de forja: 1 Têmpera, 2 Afinar e 1 Reforja na bolsa (120 de ouro)');
    expect(many).toBe('Ordens de forja: 2 Reforjas na bolsa (120 de ouro)');
    expect(`${one}${many}`).not.toContain('(s)');
  });
});
