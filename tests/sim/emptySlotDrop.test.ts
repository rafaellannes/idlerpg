import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { slotOf } from '../../src/sim/items';
import { EQUIP_SLOTS, type Item } from '../../src/sim/state';

/**
 * Peça garantida para espaço vazio (F1, parte 13; teste do usuário, 1b: "ficamos muito tempo presos no mapa 1"). Ao vencer
 * o Pátio a heroína tinha 4 a 7 dos 10 espaços preenchidos e ficava 6 a 15 mapas esperando os checks do Salão. Na zona com
 * `emptySlotDrop`, todo mapa concluído com espaço vazio dá uma peça para um desses espaços.
 */
describe('peça garantida para espaço vazio no Pátio', () => {
  it('deve dar, ao concluir um mapa do Pátio, uma peça que cabe num espaço vazio', () => {
    // Arrange
    const g = patio();
    const empty = emptyBaseSlots(g);

    // Act
    finishMap(g);

    // Assert
    const got = newItems(g);
    expect(got).toHaveLength(1);
    expect(empty).toContain(slotOf(got[0]!));
  });

  it('deve sair na raridade dos dados, sem passar do teto da zona, e no nível do mapa', () => {
    // Arrange
    const g = patio();

    // Act
    finishMap(g);

    // Assert
    const z1 = DATA.zoneById.get('z1')!;
    const [it] = newItems(g);
    expect(it!.rarity).toBe(Math.min(z1.emptySlotDrop!, z1.rarityMax ?? 2));
    expect(it!.ilvl).toBe(z1.level);
  });

  it('não deve dar peça quando todo espaço já tem peça', () => {
    // Arrange
    const g = patio();
    for (const slot of EQUIP_SLOTS) g.char!.equipment[slot] ??= { ...g.char!.equipment.weapon!, id: `cheio-${slot}` };

    // Act
    finishMap(g);

    // Assert
    expect(newItems(g)).toHaveLength(0);
  });

  it('não deve repetir o espaço que já tem peça esperando na bolsa', () => {
    // Arrange
    const g = patio();
    finishMap(g);
    const first = slotOf(newItems(g)[0]!);

    // Act
    finishMap(g);

    // Assert
    const slots = newItems(g).map(slotOf);
    expect(slots).toHaveLength(2);
    // Só os anéis têm dois espaços: a mesma peça repete apenas quando era anel e o outro anel ainda estava vazio.
    expect(slots.filter((s) => s === first).length).toBeLessThanOrEqual(first === 'ring' ? 2 : 1);
  });

  it('não deve dar peça fora da zona que tem a regra (Salão)', () => {
    // Arrange
    const g = patio();
    g.char!.progress.cleared.push('z1');
    g.char!.mapChoice = { zone: 'z2', circle: 0 };

    // Act
    finishMap(g);

    // Assert
    expect(DATA.zoneById.get('z2')!.emptySlotDrop).toBeUndefined();
    expect(newItems(g)).toHaveLength(0);
  });

  it('não deve dar peça nos Círculos jogados no Pátio (a regra é da campanha)', () => {
    // Arrange
    const g = patio();
    g.char!.progress.cleared.push('z1', 'z2');
    g.char!.progress.circles = true;
    g.char!.mapChoice = { zone: 'z1', circle: 1 };
    g.apply({ type: 'setAutoMode', mode: 'repeat' }); // fica no Pátio (no modo avançar o Círculo segue a zona-bônus)

    // Act
    finishMap(g);

    // Assert
    expect(g.lastReport?.content).toBe('z1@1');
    expect(newItems(g)).toHaveLength(0);
  });
});

// Helpers

/** Heroína nova no Pátio, sem tutorial e sem automações (a peça fica na bolsa para o teste ver). */
function patio(): Game {
  const g = new Game(newGameState(7), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  g.apply({ type: 'setSettings', settings: { autoEquip: false, autoShop: false, autoForge: false } });
  return g;
}

/** Espaços vazios do equipamento, pelo tipo de peça (os dois anéis são "ring"). */
function emptyBaseSlots(g: Game): string[] {
  return EQUIP_SLOTS.filter((s) => !g.char!.equipment[s]).map((s) => (s.startsWith('ring') ? 'ring' : s));
}

/** Itens da bolsa que vieram da regra (origem marcada pelo jogo). */
function newItems(g: Game): Item[] {
  return g.char!.inventory.filter((it) => it.origin.src.endsWith(':slot'));
}

/** Termina o mapa em andamento: monstros com 1 de vida e a heroína cheia (o mapa acaba em poucos segundos). */
function finishMap(g: Game): void {
  if (!g.run) g.tick();
  const maps = g.char!.stats.maps;
  let guard = 0;
  while (g.char!.stats.maps === maps && guard++ < 20000) {
    const m = g.run?.mon;
    if (m) for (let i = 0; i < m.n; i++) if (m.alive[i]) m.hp[i] = Math.min(m.hp[i]!, 1);
    if (g.run) g.run.hero.hp = g.run.stats.life;
    g.tick();
  }
}
