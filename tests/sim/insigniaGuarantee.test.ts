import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';

/**
 * A primeira Insígnia de cada família vem cedo (análise de 2026-12-11, parte E): uma de Elemento no 2º mapa do Pátio, uma
 * de Força no 1º chefe da campanha e o Estopim (gatilho) na 1ª vitória no Salão, como já era.
 */
const FAMILY_OF = new Map(DATA.insignias.insignias.map((i) => [i.id, i.family]));
const z1 = DATA.zoneById.get('z1')!;

describe('Insígnias garantidas no Pátio', () => {
  it('deve dar uma de Elemento ao concluir o 2º mapa do Pátio, e não antes', () => {
    const g = patio();

    finishMap(g);
    const first = gifts(g);
    finishMap(g);

    expect(first).toEqual([]);
    expect(gifts(g)).toEqual(['element']);
  });

  it('deve dar uma de Força ao vencer o chefe do Pátio', () => {
    const g = patio();

    for (let i = 0; i < z1.bossFromMap!; i++) finishMap(g);

    expect(g.char!.progress.cleared).toContain('z1');
    expect(gifts(g).toSorted()).toEqual(['element', 'force']);
  });
});

// Helpers

function patio(): Game {
  const g = new Game(newGameState(7), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  g.apply({ type: 'setSettings', settings: { autoShop: false } });
  return g;
}

/** Famílias das Insígnias recebidas de presente (o livro-caixa separa o presente do que caiu de monstro). */
function gifts(g: Game): string[] {
  return g.s.ledger.events.filter((e) => e.r === 'gift' && e.k.startsWith('ins:')).map((e) => FAMILY_OF.get(e.k.slice(4))!);
}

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
