import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { CREATE_COLUMN, HEAD_GAP, PLATE_H, logoRect, openingLayout, uiRect, type OpeningLayout } from '../../src/ui/openingLayout';

/** Enquadramento da abertura (esqueleto aprovado), puro: escala inteira, nada fora da tela, respiro entre letreiro e cabeça. */

const dprs = fc.constantFrom(1, 1.25, 1.5, 2, 2.625, 3);
/** Paisagem de computador e notebook (largura ≥ 1,2 × altura, altura de 600 a 1440). */
const landscape = fc.record({ h: fc.integer({ min: 600, max: 1440 }), r: fc.double({ min: 1.2, max: 2.4, noNaN: true }), d: dprs })
  .map(({ h, r, d }) => ({ w: Math.round(h * r), h, d }));
/** Em pé (celular e tablet): largura de 320 a 900 e largura/altura abaixo de 0,8. */
const portrait = fc.record({ w: fc.integer({ min: 320, max: 900 }), r: fc.double({ min: 0.42, max: 0.79, noNaN: true }), d: dprs })
  .map(({ w, r, d }) => ({ w, h: Math.ceil(w / r), d }));

function integerScale(l: OpeningLayout): boolean {
  return Number.isInteger(l.k) && l.k >= 1 && Number.isInteger(l.ox) && Number.isInteger(l.oy) && Number.isInteger(l.logo.k) && l.logo.k >= 1;
}

describe('abertura em paisagem', () => {
  it('1440×900 tem a escala do esqueleto aprovado (5) e a coluna de 432 px embaixo à direita', () => {
    // Act
    const l = openingLayout(1440, 900, 1);

    // Assert
    expect(l.mode).toBe('paisagem');
    expect(l.k).toBe(5);
    expect(l.ui).toMatchObject({ left: 976, width: 432, bottom: 40 });
  });

  it('escala inteira; placa, coluna e letreiro dentro da tela; a cabeça abaixo do letreiro; a heroína fora da coluna', () => {
    fc.assert(fc.property(landscape, ({ w, h, d }) => {
      // Act
      const l = openingLayout(w, h, d);
      const logo = logoRect(l);
      const ui = uiRect(l, h);

      // Assert
      return integerScale(l) && l.mode === 'paisagem'
        && l.plate.top >= 0 && l.plate.top + l.plate.height <= h - 11
        && l.heroine.top >= logo.bottom + HEAD_GAP - 1
        && logo.left >= 0 && logo.right <= w && logo.top >= 0
        && ui.left >= 0 && ui.right <= w && ui.top >= 0 && ui.bottom <= h
        && l.heroine.right <= ui.left
        && l.plate.cx + l.plate.width / 2 + 8 <= ui.left && l.plate.cx - l.plate.width / 2 >= 0
        && logo.right <= ui.left;
    }));
  });
});

describe('abertura em pé', () => {
  it('em 360×780 o letreiro não encosta mais na cabeça da heroína (retoque da coordenação): 16 px de respiro', () => {
    // Act
    const l = openingLayout(360, 780, 1);

    // Assert
    expect(l.mode).toBe('retrato');
    expect(l.heroine.top - logoRect(l).bottom).toBeGreaterThanOrEqual(HEAD_GAP);
    expect(l.logo.sub).toBe(false);
  });

  it('escala inteira; letreiro e placa dentro da largura; respiro até a cabeça; a coluna começa embaixo da placa', () => {
    fc.assert(fc.property(portrait, ({ w, h, d }) => {
      // Act
      const l = openingLayout(w, h, d);
      const logo = logoRect(l);
      const ui = uiRect(l, h);

      // Assert
      return integerScale(l) && l.mode === 'retrato'
        && l.oy <= 0
        && logo.left >= 0 && logo.right <= w
        && l.heroine.top >= logo.bottom + HEAD_GAP - 1
        && l.plate.cx - l.plate.width / 2 >= 0 && l.plate.cx + l.plate.width / 2 <= w
        && ui.top >= l.plate.top + l.plate.height
        && ui.left >= 0 && ui.right <= w && ui.bottom <= h
        && l.ui.maxHeight >= 0;
    }));
  });

  it('a cena tem o mesmo tamanho na tela com qualquer devicePixelRatio inteiro: só muda a escala em pixels do aparelho', () => {
    fc.assert(fc.property(portrait, ({ w, h }) => {
      // Act
      const a = openingLayout(w, h, 1);
      const b = openingLayout(w, h, 2);

      // Assert
      return b.k === a.k * 2;
    }));
  });
});

describe('criação em pé (pedido da coordenação: a carta inteira à vista)', () => {
  it('em 360×760, sem a chave de pular, o letreiro fica a 2×; com a chave, cai para 1× e a coluna ganha a altura dela', () => {
    // Act
    const plain = openingLayout(360, 760, 1, true, false);
    const skip = openingLayout(360, 760, 1, true, true);

    // Assert
    expect({ plain: plain.logo.k, skip: skip.logo.k }).toEqual({ plain: 2, skip: 1 });
    expect(760 - 6 - (skip.ui.top ?? 0)).toBeGreaterThanOrEqual(CREATE_COLUMN.base + CREATE_COLUMN.skip);
    expect(skip.heroine.top - logoRect(skip).bottom).toBeGreaterThanOrEqual(HEAD_GAP);
  });

  it('em 390×844 cabe tudo com o letreiro a 2×', () => {
    // Act
    const l = openingLayout(390, 844, 1, true, true);

    // Assert
    expect(l.logo.k).toBe(2);
  });

  it('criando: a coluna chega à altura da criação, ou o letreiro já está a 1×; o respiro até a cabeça continua; a lista não muda', () => {
    fc.assert(fc.property(portrait, fc.boolean(), ({ w, h, d }, skip) => {
      // Act
      const l = openingLayout(w, h, d, true, skip);
      const list = openingLayout(w, h, d);
      const free = openingLayout(w, h, d, true, false);
      const need = CREATE_COLUMN.base + (skip ? CREATE_COLUMN.skip : 0);

      // Assert
      return integerScale(l)
        && (h - 6 - (l.ui.top ?? 0) >= need || l.logo.k === Math.max(1, Math.round(d)))
        && l.heroine.top >= logoRect(l).bottom + HEAD_GAP - 1
        && l.logo.k <= list.logo.k && l.logo.k <= free.logo.k
        && (l.logo.k === list.logo.k || h - 6 - (list.ui.top ?? 0) - (PLATE_H.retratoCriando - PLATE_H.retrato) < need);
    }));
  });
});
