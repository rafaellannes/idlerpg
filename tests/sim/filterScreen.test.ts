import { describe, expect, it, vi } from 'vitest';
import { DATA } from '../../src/sim/data';
import { Game, newGameState, RECENT_DROPS } from '../../src/sim/game';
import { ashValue, sellPrice } from '../../src/sim/items';
import { buildState } from '../../src/sim/snapshot';
import { makeItem } from './helpers';

/** O que a tela do Filtro (F10c) recebe pronta do worker: os últimos itens, o destino e quem decidiu, o rendimento por hora. */

describe('prévia do Filtro no snapshot', () => {
  it('guarda os últimos itens que caíram, o mais novo primeiro, no máximo o tamanho da prévia', () => {
    // Arrange
    const g = hero();

    // Act
    for (let i = 0; i < RECENT_DROPS + 5; i++) g.receiveItem(null, makeItem({ rarity: 0, ilvl: 1 + i }), 0, 0);
    const f = buildState(g, []).filter;

    // Assert
    expect(f.recent).toHaveLength(RECENT_DROPS);
    expect(f.recent[0]!.item.ilvl).toBe(RECENT_DROPS + 5);
  });

  it('a prévia é da personagem em jogo: criar, trocar ou apagar a personagem começa a lista do zero', () => {
    for (const change of ['create', 'select', 'delete'] as const) {
      // Arrange: duas personagens; caem itens com a segunda em jogo
      const g = hero();
      const first = g.s.active;
      g.apply({ type: 'createChar', name: 'Outra', skipCampaign: false });
      const second = g.s.active;
      g.receiveItem(null, makeItem({ rarity: 0 }), 0, 0);

      // Act
      const r = change === 'create' ? g.apply({ type: 'createChar', name: 'Terceira', skipCampaign: false })
        : change === 'select' ? g.apply({ type: 'selectChar', id: first })
          : g.apply({ type: 'deleteChar', id: second });

      // Assert
      expect({ change, ok: r.ok, recent: buildState(g, []).filter.recent.length }).toEqual({ change, ok: true, recent: 0 });
    }
  });

  it('trocar o filtro muda o destino dos mesmos itens na hora (a tela não aplica regra)', () => {
    // Arrange
    const g = hero();
    g.apply({ type: 'setFilter', preset: 'beginner' });
    g.receiveItem(null, makeItem({ rarity: 1 }), 0, 0);
    const before = buildState(g, []).filter.recent[0]!;

    // Act
    g.apply({ type: 'setFilter', preset: 'custom', custom: { rules: [{ minRarity: 1, action: 'sell' }], fallback: 'disenchant' } });
    const after = buildState(g, []).filter.recent[0]!;

    // Assert
    expect(before).toMatchObject({ action: 'keep', by: 0 });
    expect(after).toMatchObject({ action: 'sell', by: 0 });
    expect(buildState(g, []).filter.active.rules).toEqual([{ minRarity: 1, action: 'sell' }]);
  });

  it('o rendimento por hora é a soma da amostra escalada pelo tempo dela; com menos de 1 minuto, zero', () => {
    // Arrange
    const g = hero();
    g.apply({ type: 'setFilter', preset: 'custom', custom: { rules: [{ maxRarity: 0, action: 'sell' }, { minRarity: 2, action: 'keep' }], fallback: 'disenchant' } });
    const common = makeItem({ rarity: 0, ilvl: 10 });
    const magic = makeItem({ rarity: 1, ilvl: 10 });

    // Act
    g.receiveItem(null, common, 0, 0);
    const early = buildState(g, []).filter.perHour;
    g.s.tick += 6 * 60 * DATA.config.tickRate; // 6 minutos depois
    g.receiveItem(null, magic, 0, 0);
    g.receiveItem(null, makeItem({ rarity: 2, ilvl: 10 }), 0, 0);
    const late = buildState(g, []).filter.perHour;

    // Assert
    expect(early).toEqual({ keep: 0, gold: 0, ash: 0, minutes: 0 });
    expect(late).toEqual({ keep: 10, gold: Math.round(sellPrice(common) * 10), ash: Math.round(ashValue(magic) * 10), minutes: 6 });
  });
});

describe('regra fixa: melhor que o equipado vai para a bolsa', () => {
  it('vale também num filtro próprio que manda desmanchar tudo', () => {
    // Arrange
    const g = hero(null);
    g.apply({ type: 'setFilter', preset: 'custom', custom: { rules: [{ action: 'disenchant' }], fallback: 'disenchant' } });
    const weapon = makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 30 });

    // Act
    const action = g.receiveItem(null, weapon, 0, 0);

    // Assert
    expect(action).toBe('keep');
    expect(buildState(g, []).filter.recent[0]).toMatchObject({ better: true, action: 'keep', by: 'better' });
  });
});

/** `better`: o que o jogo responde a "é melhor que o equipado?" (null = a regra de verdade, com o espaço da arma vazio). */
function hero(better: boolean | null = false): Game {
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  delete g.char!.equipment.weapon;
  if (better !== null) vi.spyOn(g as unknown as { isBetter: () => boolean }, 'isBetter').mockReturnValue(better);
  return g;
}
