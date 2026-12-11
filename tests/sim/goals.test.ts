import { afterEach, describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { buildFrame } from '../../src/sim/snapshot';

/**
 * Objetivo pequeno quando não dá para avançar (proposta de salas, 3.4; decisão do usuário: recompensa sorteada entre
 * material, barra para uma Pedra de Ascensão e baú, com as três possibilidades e as chances à vista).
 */
const G = DATA.events.goals;
const savedRewards = G.rewards.map((r) => [...r] as typeof r);
afterEach(() => {
  G.rewards.splice(0, G.rewards.length, ...savedRewards.map((r) => [...r] as typeof r));
});

describe('Game: contagem de mapas sem poder avançar', () => {
  it('deve contar os mapas vencidos em que a build não passa no que a área seguinte pede', () => {
    // Arrange: heroína de nível 1 no Pátio, longe dos checks do Salão
    const g = stuckGame(31);

    // Act
    for (let i = 0; i < 3; i++) finishMap(g);

    // Assert
    expect(g.char!.goals.stuck).toBe(3);
  });

  it('deve zerar a contagem quando a heroína muda de área', () => {
    // Arrange
    const g = stuckGame(31);
    for (let i = 0; i < 3; i++) finishMap(g);

    // Act: o jogador leva a heroína para o Salão e ela vence um mapa lá
    g.char!.progress.cleared.push('z1');
    g.apply({ type: 'selectMap', zone: 'z2', circle: 0 });
    finishMap(g);
    g.apply({ type: 'selectMap', zone: 'z1', circle: 0 });
    finishMap(g);

    // Assert
    expect(g.char!.goals.stuck).toBeLessThan(3);
  });
});

describe('Game: objetivo do mapa', () => {
  it('não deve haver objetivo antes de a heroína ficar presa pelo número de mapas dos dados', () => {
    // Arrange
    const g = stuckGame(32);
    for (let i = 0; i < G.afterMaps - 1; i++) finishMap(g);

    // Act
    g.tick();

    // Assert
    expect(g.mapGoal).toBeNull();
  });

  it('deve sortear um objetivo com o evento dele no mapa depois de presa, e avisar', () => {
    // Arrange
    const g = stuckGame(33);
    for (let i = 0; i < G.afterMaps; i++) finishMap(g);

    // Act
    g.tick();

    // Assert
    const goal = g.mapGoal!;
    expect(goal).not.toBeNull();
    expect(g.run!.events).toContain(goal.event);
    expect(goal.kind).not.toBe('ambush'); // o Pátio está abaixo do nível mínimo da emboscada
    expect(g.toasts.map((x) => x.key)).toContain('toast.goal');
  });

  it('deve pagar a recompensa sorteada ao cumprir o objetivo e contar no resumo do mapa', () => {
    // Arrange
    const g = stuckGame(34);
    for (let i = 0; i < G.afterMaps; i++) finishMap(g);

    // Act
    finishMap(g);

    // Assert
    const keys = (g.lastReport?.rewards ?? []).map((r) => r.key);
    expect(keys.some((k) => k.startsWith('goal.reward.'))).toBe(true);
    expect(g.toasts.some((x) => x.key.startsWith('toast.goalDone.'))).toBe(true);
  });

  it('deve dar a Pedra de Ascensão quando a barra enche, e zerar a barra', () => {
    // Arrange: só a barra como recompensa, faltando um ponto
    G.rewards.splice(0, G.rewards.length, ['bar', 1]);
    const g = stuckGame(35);
    for (let i = 0; i < G.afterMaps; i++) finishMap(g);
    g.char!.goals.bar = G.bar.need - 1;
    const before = g.eco.balance(G.bar.kind);

    // Act
    finishMap(g);

    // Assert
    expect(g.eco.balance(G.bar.kind)).toBe(before + G.bar.amount);
    expect(g.char!.goals.bar).toBe(0);
  });

  it('deve mostrar no quadro as três recompensas com chances que somam 100%, e a barra', () => {
    // Arrange
    const g = stuckGame(36);
    for (let i = 0; i < G.afterMaps; i++) finishMap(g);
    g.tick();

    // Act
    const goal = buildFrame(g)!.map.goal!;

    // Assert
    expect(goal.rewards.map((r) => r.kind).toSorted()).toEqual(['bar', 'chest', 'material']);
    expect(goal.rewards.reduce((s, r) => s + r.chance, 0)).toBeCloseTo(1);
    expect(goal.materials.reduce((s, m) => s + m.chance, 0)).toBeCloseTo(1);
    expect(goal.bar).toMatchObject({ have: 0, need: G.bar.need });
  });

  it('deve sortear as três recompensas ao longo de vários mapas cumpridos', () => {
    // Arrange
    const g = stuckGame(37);
    for (let i = 0; i < G.afterMaps; i++) finishMap(g);

    // Act
    const seen = new Set<string>();
    for (let i = 0; i < 30 && seen.size < 3; i++) {
      finishMap(g);
      for (const r of g.lastReport?.rewards ?? []) if (r.key.startsWith('goal.reward.')) seen.add(r.key);
    }

    // Assert
    expect([...seen].toSorted()).toEqual(['goal.reward.bar', 'goal.reward.chest', 'goal.reward.material']);
  });
});

// Helpers

/** Heroína nova no Pátio, já passada dos mapas de aprendizado, presa pelos checks do Salão; modo repetir. */
function stuckGame(seed: number): Game {
  const g = new Game(newGameState(seed), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  g.apply({ type: 'setAutoMode', mode: 'repeat' });
  g.apply({ type: 'setSettings', settings: { autoEquip: false, autoAllocate: false } });
  g.char!.progress.zoneMaps.z1 = 10;
  g.toasts.length = 0;
  return g;
}

/** Joga até o fim do mapa atual, com os monstros caindo num golpe e sem dano. */
function finishMap(g: Game): void {
  if (!g.run) g.tick();
  const maps = g.char!.stats.maps;
  let guard = 0;
  while (g.char!.stats.maps === maps && guard++ < 40000) {
    const m = g.run?.mon;
    if (m) for (let i = 0; i < m.n; i++) if (m.alive[i]) { m.hp[i] = Math.min(m.hp[i]!, 1); m.dmg[i] = 0; }
    if (g.run) g.run.hero.hp = g.run.stats.life;
    g.tick();
  }
  expect(g.char!.stats.maps).toBeGreaterThan(maps);
}
