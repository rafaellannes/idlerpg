import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { CROWD_MAX, CROWD_RADIUS, HARD_MAX, HERO_SIDE, INFO_COLORS, INFO_MAX, MAX_NUMBERS, NUMBER_OUTLINE, awayFromHero, boxesOverlap, chainColor, contrastRatio, crowdMerge, findMerge, glyphScale, numberAllowed, numberOverHero, numberStyle, placeNumber, type NumberKind, type RecentNumber } from '../../src/render/numbers';

describe('glyphScale', () => {
  it('deve pôr cada pixel da fonte num número inteiro de pixels da tela (nítido em qualquer resolução)', async () => {
    await fc.assert(fc.property(fc.integer({ min: 1, max: 24 }), fc.boolean(), (res, big) => {
      // Act
      const s = glyphScale(res, big);

      // Assert
      expect(Number.isInteger(Math.round(s * res * 1000) / 1000)).toBe(true);
      expect(s * res).toBeGreaterThanOrEqual(1);
    }));
  });

  it('deve deixar o crítico maior que o golpe comum', () => {
    // Act + Assert
    expect(glyphScale(5, true)).toBeGreaterThan(glyphScale(5, false));
  });

  it('não deve ficar enorme numa tela 1080p (algarismo de ~21 px, não 35)', () => {
    // Act
    const px = glyphScale(5, false) * 5 * 7;

    // Assert
    expect(px).toBeLessThanOrEqual(24);
  });
});

describe('findMerge', () => {
  const recent: RecentNumber[] = [{ x: 100, y: 50, t: 1.0, kind: 'fire' }, { x: 160, y: 50, t: 1.0, kind: 'phys' }];

  it('deve somar o golpe seguinte no mesmo alvo e do mesmo tipo dentro de 0,3 s', () => {
    // Act + Assert
    expect(findMerge(recent, 103, 52, 1.2, 'fire')).toBe(0);
  });

  it('deve somar elementos diferentes e o golpe da cadeia no mesmo alvo num número só', () => {
    // Act + Assert
    expect([findMerge(recent, 103, 52, 1.2, 'cold'), findMerge(recent, 103, 52, 1.2, 'chain')]).toEqual([0, 0]);
  });

  it('não deve somar o crítico com o golpe comum, alvos distantes ou golpes antigos', () => {
    // Act + Assert
    expect([findMerge(recent, 103, 52, 1.2, 'crit'), findMerge(recent, 130, 50, 1.2, 'fire'), findMerge(recent, 100, 50, 1.6, 'fire')]).toEqual([-1, -1, -1]);
  });
});

describe('numberStyle', () => {
  it('deve dar cor por elemento e destaque ao crítico', () => {
    // Act
    const fire = numberStyle('fire', false, 'm');
    const crit = numberStyle('phys', true, 'm');
    const taken = numberStyle('phys', false, 'h');

    // Assert
    expect(fire.color).not.toBe(numberStyle('cold', false, 'm').color);
    expect([crit.big, crit.suffix, crit.kind]).toEqual([true, '!', 'crit']);
    expect(taken.color).toBe(numberStyle('fire', false, 'h').color);
  });
});

describe('numberAllowed', () => {
  it('deve tirar "BLQ" e "ESQ" quando já há 6 números vivos', () => {
    // Act + Assert
    expect([numberAllowed('info', false, INFO_MAX - 1), numberAllowed('info', false, INFO_MAX)]).toEqual([true, false]);
  });

  it('deve deixar o crítico passar do limite dos golpes comuns, até o teto duro', () => {
    // Act + Assert
    expect([numberAllowed('phys', false, MAX_NUMBERS), numberAllowed('crit', true, MAX_NUMBERS), numberAllowed('crit', true, HARD_MAX)])
      .toEqual([false, true, false]);
  });

  it('deve mostrar sempre o dano recebido e a cura', () => {
    // Act + Assert
    expect([numberAllowed('taken', false, 99), numberAllowed('heal', false, 99)]).toEqual([true, true]);
  });

  it('nunca deve deixar um golpe ou texto passar do teto duro, qualquer que seja o tipo', async () => {
    const kinds: NumberKind[] = ['phys', 'fire', 'cold', 'light', 'crit', 'info'];
    await fc.assert(fc.property(fc.constantFrom(...kinds), fc.boolean(), fc.integer({ min: HARD_MAX }), (kind, big, live) => {
      // Act + Assert
      expect(numberAllowed(kind, big, live)).toBe(false);
    }));
  });
});

describe('chainColor', () => {
  it('não deve mudar a cor do golpe direto (profundidade 0)', () => {
    // Act + Assert
    expect(chainColor(0)).toBeNull();
  });

  it('deve esquentar a cor nos 3 primeiros elos (amarelo → laranja → vermelho)', () => {
    // Act
    const greens = [1, 2, 3].map((d) => parseInt(chainColor(d)!.slice(3, 5), 16));

    // Assert
    expect(greens[0]!).toBeGreaterThan(greens[1]!);
    expect(greens[1]!).toBeGreaterThan(greens[2]!);
  });

  it('deve dar uma cor própria a cada um dos 8 elos (Ruína em Cadeia) e parar no 8º', () => {
    // Act
    const colors = [1, 2, 3, 4, 5, 6, 7, 8].map((d) => chainColor(d)!);

    // Assert
    expect(new Set(colors).size).toBe(8);
    expect([chainColor(9), chainColor(40)]).toEqual([colors[7], colors[7]]);
  });

  it('não deve deixar dois elos vizinhos parecidos (sem sopa: distância de cor ≥ 50 entre elo e o seguinte)', () => {
    // Arrange
    const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

    // Act
    const gaps = [1, 2, 3, 4, 5, 6, 7].map((d) => {
      const a = rgb(chainColor(d)!); const b = rgb(chainColor(d + 1)!);
      return Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
    });

    // Assert
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(50);
  });

  it('não deve confundir o elo com o golpe direto de um elemento nem com o crítico', () => {
    // Arrange
    const others = new Set([...(['phys', 'fire', 'cold', 'light'] as const).map((dt) => numberStyle(dt, false, 'm').color), numberStyle('phys', true, 'm').color]);

    // Act + Assert
    for (let d = 1; d <= 8; d++) expect(others.has(chainColor(d)!)).toBe(false);
  });

  it('deve pintar o golpe em cadeia pela profundidade, mas o crítico continua dourado e grande', () => {
    // Act
    const chained = numberStyle('phys', false, 'm', 2);
    const critChained = numberStyle('phys', true, 'm', 2);

    // Assert
    expect([chained.color, chained.kind]).toEqual([chainColor(2), 'chain']);
    expect([critChained.big, critChained.kind]).toEqual([true, 'crit']);
  });
});

describe('contrastRatio', () => {
  it('deve dar 21 entre preto e branco e 1 entre cores iguais', () => {
    // Act + Assert
    expect([Math.round(contrastRatio('#000000', '#ffffff')), contrastRatio('#808080', '#808080')]).toEqual([21, 1]);
  });

  it('deve manter toda cor de número legível contra o contorno escuro (≥ 4,5:1), cadeia inclusive', () => {
    // Arrange
    const colors = [
      ...(['phys', 'fire', 'cold', 'light'] as const).map((dt) => numberStyle(dt, false, 'm').color),
      numberStyle('phys', true, 'm').color, numberStyle('phys', false, 'h').color,
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((d) => chainColor(d)!), ...Object.values(INFO_COLORS),
    ];

    // Act
    const worst = Math.min(...colors.map((c) => contrastRatio(c, NUMBER_OUTLINE)));

    // Assert
    expect(worst).toBeGreaterThanOrEqual(4.5);
  });
});

describe('glyphScale em janela pequena', () => {
  it('deve usar pelo menos 2 px de tela por pixel da fonte a partir da resolução 2 (com 1 px o número sumia no chão)', () => {
    // Act + Assert
    expect([glyphScale(2, false) * 2, glyphScale(3, false) * 3]).toEqual([2, 2]);
  });
});

describe('numberOverHero', () => {
  it('deve achar o número no peito da heroína e não o que está ao lado ou acima da cabeça', () => {
    // Act + Assert
    expect([numberOverHero(0, -14), numberOverHero(20, -14), numberOverHero(0, -40)]).toEqual([true, false, false]);
  });
});

describe('crowdMerge', () => {
  it('deve somar no número mais perto quando o lugar já tem 2 números do mesmo grupo', () => {
    // Arrange
    const live = [{ x: 100, y: 50, kind: 'phys' as const }, { x: 110, y: 52, kind: 'fire' as const }];

    // Act + Assert
    expect([crowdMerge(live, 108, 50, 'cold'), crowdMerge(live.slice(0, 1), 108, 50, 'cold'), crowdMerge(live, 108, 50, 'crit')]).toEqual([1, -1, -1]);
  });

  it('nunca deve somar num número de outro grupo nem longe do aglomerado', async () => {
    const kinds: NumberKind[] = ['phys', 'fire', 'cold', 'light', 'chain', 'crit', 'taken'];
    const num = fc.record({ x: fc.integer({ min: 0, max: 320 }), y: fc.integer({ min: 0, max: 192 }), kind: fc.constantFrom(...kinds) });
    await fc.assert(fc.property(fc.array(num), num, (live, n) => {
      // Act
      const i = crowdMerge(live, n.x, n.y, n.kind);

      // Assert
      if (i < 0) return;
      const r = live[i]!;
      expect(Math.hypot(r.x - n.x, r.y - n.y)).toBeLessThanOrEqual(CROWD_RADIUS);
      expect(r.kind === 'crit').toBe(n.kind === 'crit');
      expect(live.filter((l) => Math.hypot(l.x - n.x, l.y - n.y) <= CROWD_RADIUS).length).toBeGreaterThanOrEqual(CROWD_MAX);
    }));
  });
});

describe('awayFromHero', () => {
  it('deve tirar do corpo da heroína o número que nasceria em cima dela, para o lado mais perto', () => {
    // Act + Assert (heroína com os pés em 160, 100)
    expect([awayFromHero(163, 86, 160, 100), awayFromHero(156, 86, 160, 100), awayFromHero(200, 86, 160, 100)]).toEqual([160 + HERO_SIDE, 160 - HERO_SIDE, 200]);
  });

  it('deve afastar mais o número largo, para a borda dele não encostar no corpo', () => {
    // Act + Assert
    expect(awayFromHero(163, 86, 160, 100, 10)).toBe(160 + HERO_SIDE + 10);
  });

  it('nunca deve deixar o número em cima do corpo dela', async () => {
    await fc.assert(fc.property(fc.integer({ min: -40, max: 40 }), fc.integer({ min: -40, max: 20 }), (dx, dy) => {
      // Act
      const x = awayFromHero(160 + dx, 100 + dy, 160, 100);

      // Assert
      expect(numberOverHero(x - 160, dy)).toBe(false);
    }));
  });
});

describe('placeNumber', () => {
  it('deve deixar o número no lugar quando não cobre ninguém', () => {
    // Act + Assert
    expect(placeNumber([{ x: 100, y: 50, w: 12, h: 9 }], 140, 50, 12, 9)).toEqual({ x: 140, y: 50 });
  });

  it('deve subir uma altura o número que cairia em cima de outro ("3 5 3!" encavalados)', () => {
    // Act + Assert
    expect(placeNumber([{ x: 100, y: 50, w: 12, h: 9 }], 102, 50, 12, 9)).toEqual({ x: 102, y: 41 });
  });

  it('nunca deve deixar o número novo cruzando um vivo quando acha lugar livre', async () => {
    const box = fc.record({ x: fc.integer({ min: 0, max: 320 }), y: fc.integer({ min: 0, max: 192 }), w: fc.integer({ min: 4, max: 30 }), h: fc.integer({ min: 4, max: 16 }) });
    await fc.assert(fc.property(fc.array(box), box, (live, n) => {
      // Act
      const at = placeNumber(live, n.x, n.y, n.w, n.h);

      // Assert: ou o lugar é livre, ou é o recurso de três alturas acima.
      const placed = { ...at, w: n.w, h: n.h };
      const fallback = at.x === n.x && at.y === n.y - 3 * n.h;
      expect(fallback || !live.some((o) => boxesOverlap(placed, o))).toBe(true);
    }));
  });
});
