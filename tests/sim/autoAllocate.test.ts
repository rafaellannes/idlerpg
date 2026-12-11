import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { xpToNext, type Game } from '../../src/sim/game';
import { makeGame } from './helpers';

describe('distribuição automática espera o jogador (decisão do usuário em 2026-12-09)', () => {
  it('ao subir de nível no meio do mapa, os pontos ficam para o jogador, com aviso', () => {
    // Arrange
    const g = autoGame();
    const c = g.char!;

    // Act
    g.addXp(c, xpToNext(c.level));

    // Assert
    expect(c.skillPoints).toBeGreaterThan(0);
    expect(c.talentPoints).toBeGreaterThan(0);
    expect(c.attrPoints).toBeGreaterThan(0);
    expect(g.toasts.map((x) => x.key)).toContain('toast.pointsWait');
  });

  it('no fim do mapa em que os pontos chegaram, eles continuam esperando', () => {
    // Arrange
    const g = autoGame();
    const c = g.char!;
    g.addXp(c, xpToNext(c.level));
    const points = { skill: c.skillPoints, talent: c.talentPoints };

    // Act
    finishMap(g);

    // Assert
    expect({ skill: c.skillPoints, talent: c.talentPoints }).toEqual(points);
  });

  it('no fim do mapa seguinte, o herói distribui sozinho o que o jogador não usou', () => {
    // Arrange
    const g = autoGame();
    const c = g.char!;
    g.addXp(c, xpToNext(c.level));
    finishMap(g);
    const before = c.level;

    // Act
    finishMap(g);

    // Assert: os que já esperavam foram distribuídos; só podem ficar os de nível ganho neste mapa (o Pátio dá experiência
    // em dobro, então a heroína pode subir de novo no meio dele), que esperam o mapa seguinte. Sem nível novo, um ponto de
    // skill só fica se nenhum rank pode subir agora (teto de rank do nível).
    const fresh = c.level - before;
    expect(c.talentPoints).toBe(fresh * DATA.config.talentPointsPerLevel);
    expect(c.attrPoints).toBe(fresh * DATA.config.attrPointsPerLevel);
    if (fresh === 0) expect(idleSkillPoint(g)).toBe(false);
    else expect(c.skillPoints).toBeGreaterThanOrEqual(fresh * DATA.config.skillPointsPerLevel);
  });

  it('morrer no mapa também distribui os pontos que já esperavam (o herói não fica fraco morrendo de novo)', () => {
    // Arrange
    const g = autoGame();
    const c = g.char!;
    g.addXp(c, xpToNext(c.level));
    finishMap(g);

    // Act
    let guard = 0;
    while (c.stats.deaths === 0 && guard++ < 20000) {
      if (g.run) g.run.hero.hp = 0;
      g.tick();
    }

    // Assert
    expect(c.stats.deaths).toBe(1);
    expect(c.talentPoints).toBe(0);
    expect(idleSkillPoint(g)).toBe(false);
  });

  it('ao avançar para uma área nova, o herói usa os pontos parados antes de entrar (não chega fraco ao conteúdo difícil)', () => {
    // Arrange
    const g = autoGame();
    const c = g.char!;
    c.progress.zoneMaps.z1 = 3;
    c.level = 8;
    finishMap(g); // o mapa seguinte é o do chefe do Pátio
    g.tick();
    c.skillPoints = 3; // pontos novos no meio do mapa do chefe (pela regra normal, esperariam o próximo mapa)
    c.talentPoints = 3;
    const z2 = DATA.zoneById.get('z2')!;
    const saved = z2.checks;
    z2.checks = { life: 1, dps: 1 }; // o teste é sobre os pontos, não sobre os checks

    // Act
    try {
      finishMap(g);
    } finally {
      z2.checks = saved;
    }

    // Assert
    expect(c.mapChoice.zone).toBe('z2');
    expect(c.talentPoints).toBe(0);
    expect(idleSkillPoint(g)).toBe(false);
  });

  it('com a distribuição automática desligada, os pontos nunca são gastos sozinhos', () => {
    // Arrange
    const g = autoGame();
    g.apply({ type: 'setSettings', settings: { autoAllocate: false } });
    const c = g.char!;
    g.addXp(c, xpToNext(c.level));

    // Act
    finishMap(g);
    finishMap(g);

    // Assert
    expect(c.skillPoints).toBeGreaterThan(0);
    expect(c.talentPoints).toBeGreaterThan(0);
  });
});

// Helpers

/** Herói com as automações liberadas e ligadas, já dentro do primeiro mapa. */
function autoGame(): Game {
  const g = makeGame(5);
  g.apply({ type: 'skipOnboarding' });
  g.apply({ type: 'setSettings', settings: { autoAllocate: true } });
  g.char!.skillPoints = 0;
  g.char!.talentPoints = 0;
  g.char!.attrPoints = 0;
  g.tick();
  g.toasts.length = 0;
  return g;
}

/** Sobrou ponto de skill com algum rank que pode subir agora? (o ponto que espera o teto de rank é esperado) */
function idleSkillPoint(g: Game): boolean {
  const c = g.char!;
  return c.skillPoints > 0 && c.loadout.some((id) => id !== null && g.nodeAvailability(c, id).ok);
}

/** Joga até o fim do mapa atual, com os monstros caindo num golpe. */
function finishMap(g: Game): void {
  const maps = g.char!.stats.maps;
  let guard = 0;
  while (g.char!.stats.maps === maps && guard++ < 20000) {
    const m = g.run?.mon;
    if (m) for (let i = 0; i < m.n; i++) if (m.alive[i]) m.hp[i] = Math.min(m.hp[i]!, 1);
    g.tick();
  }
}
