import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { STAT_KEYS } from '../../src/data/schemas';
import { Game, newGameState } from '../../src/sim/game';
import { attrSourceMods, modSources } from '../../src/sim/origin';
import { buildState } from '../../src/sim/snapshot';
import { classOf, computeStats } from '../../src/sim/stats';
import type { AttrKey } from '../../src/sim/state';
import { makeItem } from './helpers';

/**
 * O que a tela de Atributos precisa do worker (docs/auditoria/2026-12-10-ui/prototipo-atributos/README.md): prévia de
 * +1 ponto por atributo, origem de cada número da ficha, pontos seus e dos itens, a distribuição da sugestão e a
 * penalidade de resistência com o nome da área. A tela não calcula nada.
 */
const ATTRS: AttrKey[] = ['str', 'dex', 'int', 'vit'];

function hero(seed = 3, setup: (g: Game) => void = () => undefined): Game {
  const g = new Game(newGameState(seed));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  setup(g);
  return g;
}

describe('attrPreview: os três números depois de +1 ponto em cada atributo', () => {
  it.each(ATTRS)('+1 em %s: a prévia é o que a ficha mostra depois de pôr o ponto', (k) => {
    // Arrange
    const g = hero(3, (x) => { x.char!.attrPoints = 2; x.char!.equipment.chest = makeItem({ rarity: 2, baseId: 'chainmail', ilvl: 20 }); });
    const before = buildState(g, []);

    // Act
    g.apply({ type: 'allocAttr', attr: k, n: 1 });
    const after = buildState(g, []);

    // Assert
    expect(before.stats!.attrPreview[k]).toEqual({
      dps: after.stats!.dps - before.stats!.dps,
      life: Math.round(after.stats!.life) - Math.round(before.stats!.life),
      ehp: after.stats!.ehp.total - before.stats!.ehp.total,
    });
  });
});

describe('attrSplit: pontos seus e os que vêm de itens e talentos', () => {
  it('seus + dos itens = o total que a ficha usa', () => {
    // Arrange
    const g = hero(3, (x) => {
      x.char!.attrs.str += 4;
      x.char!.equipment.amulet = makeItem({ rarity: 2, baseId: 'bone_amulet', ilvl: 30 });
    });

    // Act
    const s = buildState(g, []).stats!;

    // Assert
    for (const k of ATTRS) {
      expect(s.attrSplit[k].own).toBe(g.char!.attrs[k]);
      expect(s.attrSplit[k].own + s.attrSplit[k].bonus).toBe(s.attrs[k]);
    }
  });
});

describe('origem dos números da ficha', () => {
  it('as fontes (itens, talentos, auras e atributos) somam exatamente os modificadores da ficha, para qualquer equipamento', () => {
    fc.assert(fc.property(fc.array(fc.integer({ min: 1, max: 10_000 }), { minLength: 0, maxLength: 6 }), fc.integer({ min: 0, max: 8 }), (seeds, str) => {
      // Arrange
      const g = hero(5);
      const c = g.char!;
      c.attrs.str += str;
      const slots = ['helm', 'chest', 'gloves', 'boots', 'belt', 'amulet'] as const;
      seeds.forEach((s, i) => { const it = makeItem({ seed: s, rarity: 2, baseId: ['iron_helm', 'chainmail', 'leather_gloves', 'leather_boots', 'leather_belt', 'bone_amulet'][i] }); c.equipment[slots[i]!] = it; });

      // Act
      const st = computeStats(c);
      const src = modSources(c);
      const fromAttrs = attrSourceMods(st);

      // Assert
      for (const k of STAT_KEYS) {
        const sum = src.items[k] + src.talents[k] + src.auras[k] + ATTRS.reduce((a, x) => a + fromAttrs[x][k], 0);
        expect(sum).toBeCloseTo(st.mods[k], 9);
      }
    }), { numRuns: 60 });
  });

  it('a ficha traz as partes de cada número com a fonte (a Destreza dá crítico, ataques e esquiva)', () => {
    // Arrange
    const g = hero(3, (x) => { x.char!.attrs.dex += 5; });

    // Act
    const s = buildState(g, []).stats!;

    // Assert
    const crit = s.origin.crit.find((p) => p.src === 'dex');
    expect(crit?.stat).toBe('critChanceInc');
    expect(crit?.v).toBeCloseTo(s.attrs.dex * 2, 6);
    expect(s.origin.aps.some((p) => p.src === 'dex' && p.stat === 'attackSpeedInc')).toBe(true);
    expect(s.origin.evade.some((p) => p.src === 'dex' && p.stat === 'evade')).toBe(true);
    expect(s.bases.crit).toBeGreaterThan(0);
  });

  it('a penalidade de resistência vem com a área e o Círculo de onde ela sai', () => {
    // Arrange
    const g = hero();
    const content = g.currentContent();

    // Act
    const s = buildState(g, []).stats!;

    // Assert
    expect(s.resZone).toEqual({ zone: content.zone.id, circle: content.circle, penalty: content.resPenalty });
  });
});

describe('sugestão de atributos', () => {
  it('a distribuição mostrada é a que o comando aplica, e só nos atributos (os pontos de skill ficam)', () => {
    // Arrange
    const g = hero(3, (x) => { x.char!.attrPoints = 7; x.char!.skillPoints = 2; });
    const plan = buildState(g, []).tree!.attrSuggest;
    const before = { ...g.char!.attrs };

    // Act
    const r = g.apply({ type: 'suggest', only: 'attrs' });

    // Assert
    expect(r.ok).toBe(true);
    expect(Object.values(plan).reduce((a, b) => a + b, 0)).toBe(7);
    for (const k of ATTRS) expect(g.char!.attrs[k] - before[k]).toBe(plan[k]);
    expect(g.char!.skillPoints).toBe(2);
    expect(g.char!.attrPoints).toBe(0);
  });

  it('sem pontos, a sugestão é vazia e a prévia dela é zero', () => {
    // Act
    const t = buildState(hero(), []).tree!;

    // Assert
    expect(t.attrSuggest).toEqual({ str: 0, dex: 0, int: 0, vit: 0 });
    expect(t.attrSuggestPreview).toEqual({ dps: 0, life: 0, ehp: 0 });
  });

  it('os pontos gastos (o que Redistribuir devolve) contam a partir dos atributos iniciais da classe', () => {
    // Arrange
    const g = hero(3, (x) => { x.char!.attrPoints = 3; });
    g.apply({ type: 'allocAttr', attr: 'vit', n: 3 });

    // Act
    const t = buildState(g, []).tree!;

    // Assert
    expect(t.attrSpent).toBe(3);
    expect(classOf(g.char!).startAttrs.vit + 3).toBe(g.char!.attrs.vit);
  });
});
