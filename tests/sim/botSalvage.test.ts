import { describe, expect, it } from 'vitest';
import { botStep, presetById } from '../../src/sim/bot';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { generateItem } from '../../src/sim/items';

/**
 * O bot do balance desmancha como quem joga (F1, parte 14). Ele desmanchava à mão toda peça que não melhorava o
 * equipamento e terminava 10 h com 24 a 46 mil de Cinza, que nenhum jeito de jogar com o filtro acumula. Quem decide o
 * destino das peças é o filtro; a mochila cheia vende a pior.
 */
describe('botStep e a mochila', () => {
  it('deve deixar na mochila a peça que não é melhoria quando já tem a Cinza que quer', () => {
    // Arrange
    const g = botWithWorsePiece(DATA.economy.shopList.ashWant * 20);

    // Act
    botStep(g, presetById(g.char!.preset));

    // Assert
    expect(g.char!.inventory.map((i) => i.id)).toContain('worse');
  });

  it('deve desmanchar a peça que não é melhoria quando falta Cinza', () => {
    // Arrange
    const g = botWithWorsePiece(0);

    // Act
    botStep(g, presetById(g.char!.preset));

    // Assert
    expect(g.char!.inventory.map((i) => i.id)).not.toContain('worse');
  });
});

// Helpers

/** Um Encantado de nível 1 na mochila de um herói que já veste a mesma peça em nível alto. */
function botWithWorsePiece(ash: number): Game {
  const g = new Game(newGameState(7), { zoneLimit: DATA.flags.content.zoneLimit });
  g.apply({ type: 'createChar', name: 'Bot', skipCampaign: false });
  const c = g.char!;
  const make = (id: string, ilvl: number, rarity: 1 | 2) =>
    generateItem({ id, seed: 5, ilvl, rarity, slot: 'helm', src: 'test', tick: 0, era: g.s.era.id });
  c.equipment.helm = make('worn', 40, 2);
  c.inventory.push(make('worse', 1, 1));
  if (ash > 0) g.eco.grant('ash', ash, 'test');
  return g;
}
