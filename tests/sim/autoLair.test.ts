import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';

/**
 * Covil da Ruptura no modo automático (auditoria de diversão, D3: 0 mapas no Covil em 8 partidas e 6.600–12.000 Lascas
 * paradas). O herói entra sozinho quando passa nos checks do Covil; forjar o Coração é automação conquistada.
 */
describe('forja do Coração automática', () => {
  it('deve liberar a forja automática depois de forjar um Coração à mão', () => {
    // Arrange
    const g = circlesGame();
    g.eco.grant('shard', DATA.events.rupture.heartCost, 'teste');

    // Act
    g.apply({ type: 'forgeHeart' });

    // Assert
    expect(g.s.onboarding.unlocked).toContain('autoHeart');
    expect(g.s.settings.autoHeart).toBe(true);
    expect(g.toasts.map((x) => x.key)).toContain('onb.auto.autoHeart');
  });

  it('deve forjar um Coração no fim do mapa quando não há nenhum pronto', () => {
    // Arrange
    const g = circlesGame({ skip: true });
    g.apply({ type: 'setAutoMode', mode: 'repeat' });
    g.apply({ type: 'setSettings', settings: { autoShop: false } }); // sem a lista, as Lascas de sobra ficam (só 1 Coração)
    g.eco.grant('shard', DATA.events.rupture.heartCost * 3, 'teste');

    // Act
    finishMap(g);

    // Assert
    expect(g.eco.balance('heart')).toBe(1);
    expect(g.eco.balance('shard')).toBeGreaterThanOrEqual(DATA.events.rupture.heartCost * 2);
  });

  it('não deve forjar outro Coração enquanto um espera', () => {
    // Arrange
    const g = circlesGame({ skip: true });
    g.apply({ type: 'setAutoMode', mode: 'repeat' });
    g.eco.grant('heart', 1, 'teste');
    g.eco.grant('shard', DATA.events.rupture.heartCost * 3, 'teste');

    // Act
    finishMap(g);

    // Assert
    expect(g.eco.balance('heart')).toBe(1);
  });

  it('deve ligar a forja sozinha, com aviso, depois de alguns mapas com Lascas para um Coração sem o jogador forjar', () => {
    // Arrange: o jogador mexe no jogo todo mapa (a regra do jogador parado não vale), mas nunca forja
    const g = circlesGame();
    g.apply({ type: 'setAutoMode', mode: 'repeat' });
    g.eco.grant('shard', DATA.events.rupture.heartCost, 'teste');

    // Act
    for (let i = 0; i < DATA.onboarding.taskAuto.maps; i++) {
      g.apply({ type: 'markTip', id: `mexeu${i}` });
      finishMap(g);
    }

    // Assert
    expect(g.s.settings.autoHeart).toBe(true);
    expect(g.toasts.filter((x) => x.key === 'onb.task.autoHeart')).toHaveLength(1);
  });

  it('deve recomeçar a contagem quando a tarefa deixa de estar pendente', () => {
    // Arrange
    const g = circlesGame();
    g.apply({ type: 'setAutoMode', mode: 'repeat' });
    g.eco.grant('shard', DATA.events.rupture.heartCost, 'teste');
    for (let i = 0; i < DATA.onboarding.taskAuto.maps - 1; i++) {
      g.apply({ type: 'markTip', id: `mexeu${i}` });
      finishMap(g);
    }

    // Act
    g.apply({ type: 'forgeHeart' }); // forjou à mão: a automação libera pelo caminho normal
    g.apply({ type: 'setSettings', settings: { autoHeart: false } });
    g.eco.grant('shard', DATA.events.rupture.heartCost - 1, 'teste');
    finishMap(g);

    // Assert
    expect(g.s.settings.autoHeart).toBe(false);
    expect(g.toasts.some((x) => x.key === 'onb.task.autoHeart')).toBe(false);
  });
});

describe('Covil no modo automático', () => {
  it('deve entrar no Covil no fim do mapa quando a build passa nos checks dele, gastando o Coração e avisando', () => {
    // Arrange
    const g = circlesGame({ skip: true });
    strong(g);
    g.eco.grant('heart', 1, 'teste');

    // Act
    finishMap(g);

    // Assert
    expect(g.s.pendingLair).toBe(true);
    expect(g.eco.balance('heart')).toBe(0);
    expect(g.toasts.map((x) => x.key)).toContain('toast.autoLair');
  });

  it('não deve entrar com a build abaixo dos checks do Covil', () => {
    // Arrange
    const g = circlesGame({ skip: true });
    g.eco.grant('heart', 1, 'teste');

    // Act
    finishMap(g);

    // Assert
    expect(g.s.pendingLair).toBe(false);
    expect(g.eco.balance('heart')).toBe(1);
  });

  it('não deve entrar no modo repetir (o jogador escolheu o mapa)', () => {
    // Arrange
    const g = circlesGame({ skip: true });
    strong(g);
    g.apply({ type: 'setAutoMode', mode: 'repeat' });
    g.eco.grant('heart', 1, 'teste');

    // Act
    finishMap(g);

    // Assert
    expect(g.s.pendingLair).toBe(false);
  });

  it('deve esperar alguns mapas depois de vencer o Covil antes de voltar', () => {
    // Arrange
    const g = circlesGame({ skip: true });
    strong(g);
    g.eco.grant('heart', 2, 'teste');
    finishMap(g); // entra
    finishMap(g); // vence o Covil

    // Act
    finishMap(g);

    // Assert
    expect(g.lastReport?.content).not.toBe(DATA.zones.ruptureBoss.id);
    expect(g.s.pendingLair).toBe(false);
    expect(g.char!.lairWait).toBe(DATA.events.rupture.autoLair.everyMaps - 1);
  });

  it('deve esperar mais depois de perder no Covil', () => {
    // Arrange
    const g = circlesGame({ skip: true });
    strong(g);
    g.eco.grant('heart', 2, 'teste');
    finishMap(g); // entra

    // Act
    for (let i = 0; i < DATA.config.autoProgress.fallbackAfter; i++) dieOnce(g);

    // Assert
    expect(g.s.pendingLair).toBe(false);
    expect(g.char!.lairWait).toBe(DATA.events.rupture.autoLair.retryMaps);
  });
});

// Helpers

/** Herói com os Círculos e a Ruptura abertos, no Círculo I, modo avançar. `skip`: automações liberadas. */
function circlesGame(opts: { skip?: boolean } = {}): Game {
  const g = new Game(newGameState(5), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  if (opts.skip) g.apply({ type: 'skipOnboarding' });
  const c = g.char!;
  c.progress.cleared.push('z1', 'z2');
  c.progress.circles = true;
  c.mapChoice = { zone: 'z1', circle: 1 };
  g.toasts.length = 0;
  return g;
}

/** Herói que passa em qualquer check (nível alto e muito dano, vida e resistência). */
function strong(g: Game): void {
  g.char!.level = 60;
  const st = g.statsWithExtra({ life: 100000, physAdd: 5000, resAll: 90 });
  g.stats = () => st;
}

/** Joga até o fim do mapa atual, com os monstros caindo num golpe. */
function finishMap(g: Game): void {
  if (!g.run) g.tick();
  const maps = g.char!.stats.maps;
  let guard = 0;
  while (g.char!.stats.maps === maps && guard++ < 30000) {
    const m = g.run?.mon;
    if (m) for (let i = 0; i < m.n; i++) if (m.alive[i]) m.hp[i] = Math.min(m.hp[i]!, 1);
    if (g.run) g.run.hero.hp = g.run.stats.life;
    g.tick();
  }
}

/** Deixa o herói morrer uma vez. */
function dieOnce(g: Game): void {
  if (!g.run) g.tick();
  const deaths = g.char!.stats.deaths;
  let guard = 0;
  while (g.char!.stats.deaths === deaths && guard++ < 30000) {
    if (g.run) g.run.hero.hp = Math.min(g.run.hero.hp, 1);
    const m = g.run?.mon;
    if (m) for (let i = 0; i < m.n; i++) if (m.alive[i]) m.dmg[i] = 1e6;
    g.tick();
  }
}
