import { describe, expect, it } from 'vitest';
import type { Game } from '../../src/sim/game';
import { makeGame } from './helpers';

describe('automação para quem não mexe no jogo', () => {
  it('deve ligar as automações que faltam depois de 2 mapas sem comando, com um aviso que fica até fechar', () => {
    // Arrange
    const g = makeGame(5);

    // Act
    finishMap(g);
    const afterOne = { ...g.s.settings };
    finishMap(g);

    // Assert
    expect(afterOne.autoEquip).toBe(false);
    expect(g.s.settings).toMatchObject({ autoEquip: true, autoAllocate: true, autoForge: true });
    expect(g.s.onboarding.unlocked).toEqual(expect.arrayContaining(['autoEquip', 'autoAllocate', 'autoForge']));
    expect(g.toasts.filter((x) => x.key === 'tip.idleAuto')).toEqual([expect.objectContaining({ kind: 'tip', params: { n: 2 } })]);
  });

  it('deve recomeçar a contagem quando o jogador dá um comando', () => {
    // Arrange
    const g = makeGame(5);

    // Act
    finishMap(g);
    g.apply({ type: 'markTip', id: 'inventory' });
    finishMap(g);

    // Assert
    expect(g.s.settings.autoEquip).toBe(false);
    expect(g.toasts.some((x) => x.key === 'tip.idleAuto')).toBe(false);
  });

  it('não deve religar uma automação que o jogador liberou e desligou', () => {
    // Arrange
    const g = makeGame(5);
    g.s.onboarding.unlocked.push('autoEquip');
    g.apply({ type: 'setSettings', settings: { autoEquip: false } });

    // Act
    finishMap(g);
    finishMap(g);

    // Assert
    expect(g.s.settings).toMatchObject({ autoEquip: false, autoAllocate: true, autoForge: true });
  });

  it('deve contar a morte como mapa sem comando', () => {
    // Arrange
    const g = makeGame(5);

    // Act
    dieOnce(g);
    dieOnce(g);

    // Assert
    expect(g.s.settings.autoAllocate).toBe(true);
  });

  it('não deve avisar quem pulou a primeira hora (as automações já estão liberadas)', () => {
    // Arrange
    const g = makeGame(5);
    g.apply({ type: 'skipOnboarding' });

    // Act
    finishMap(g);
    finishMap(g);

    // Assert
    expect(g.toasts.some((x) => x.key === 'tip.idleAuto')).toBe(false);
  });
});

// Helpers

/** Joga até o fim do mapa atual sem dar comando, com os monstros caindo num golpe. */
function finishMap(g: Game): void {
  const maps = g.char!.stats.maps;
  let guard = 0;
  while (g.char!.stats.maps === maps && guard++ < 20000) {
    const m = g.run?.mon;
    if (m) for (let i = 0; i < m.n; i++) if (m.alive[i]) m.hp[i] = Math.min(m.hp[i]!, 1);
    g.tick();
  }
}

/** Deixa o herói morrer uma vez sem dar comando. */
function dieOnce(g: Game): void {
  const deaths = g.char!.stats.deaths;
  let guard = 0;
  while (g.char!.stats.deaths === deaths && guard++ < 20000) {
    if (g.run) g.run.hero.hp = Math.min(g.run.hero.hp, 1);
    const m = g.run?.mon;
    if (m) for (let i = 0; i < m.n; i++) if (m.alive[i]) m.dmg[i] = 1e6;
    g.tick();
  }
}
