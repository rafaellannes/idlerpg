import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { bonusZoneAt } from '../../src/sim/map';
import { buildState } from '../../src/sim/snapshot';

describe('Círculos nesta versão (pedido do usuário: "criar as zonas mais difíceis")', () => {
  it('vencer a última zona da versão abre os Círculos (antes só abriam depois da zona 5)', () => {
    // Arrange
    const g = versionGame();
    const c = g.char!;
    c.progress.cleared.push('z1');
    c.progress.zoneMaps.z2 = 9;
    c.level = 12;
    g.apply({ type: 'selectMap', zone: 'z2', circle: 0 });

    // Act
    finishMap(g);

    // Assert
    expect(c.progress.cleared).toContain('z2');
    expect(c.progress.circles).toBe(true);
    expect(g.toasts.map((x) => `${x.key}:${String(x.params?.tab ?? '')}`)).toContain('toast.unlock:circles');
  });

  it('com os Círculos abertos, o objetivo aponta o próximo Círculo (antes ficava em "campanha vencida")', () => {
    // Arrange
    const g = versionGame();
    const c = g.char!;
    c.progress.cleared.push('z1', 'z2');
    c.progress.circles = true;

    // Act
    const obj = buildState(g, []).objective;

    // Assert
    expect(obj).toMatchObject({ key: 'obj.circle', params: { n: 1 } });
  });

  it('os Círculos desta versão só têm as zonas da versão', () => {
    // Arrange
    const g = versionGame();
    g.char!.progress.circles = true;

    // Act
    const zones = g.circleZones();
    const z3 = g.apply({ type: 'selectMap', zone: 'z3', circle: 1 });
    const z2 = g.apply({ type: 'selectMap', zone: 'z2', circle: 1 });

    // Assert
    expect(zones).toEqual(['z1', 'z2']);
    expect(z3.ok).toBe(false);
    expect(z2.ok).toBe(true);
  });

  it('a zona com bônus de drop dos Círculos é sempre uma zona desta versão (o herói segue o bônus de verdade)', () => {
    // Arrange
    const g = versionGame();
    const c = g.char!;
    c.progress.circles = true;
    c.autoMode = 'advance';

    // Act
    const seen = new Set<string>();
    for (let k = 0; k < 40; k++) {
      g.s.tick = k * DATA.config.bonusZoneMinutes * 60 * DATA.config.tickRate;
      c.mapChoice = { zone: 'z1', circle: 1 };
      const content = g.currentContent();
      if (content.bonus) seen.add(content.zone.id);
      seen.add(bonusZoneAt(g.s.tick, g.s.seed, g.circleZones()));
    }

    // Assert
    expect([...seen].every((z) => ['z1', 'z2'].includes(z))).toBe(true);
  });

  it('a escada vai do Círculo I ao X, subindo de nível, e o X chega ao nível dos afixos T1', () => {
    // Act
    const levels = DATA.zones.circles.map((c) => c.level);

    // Assert
    expect(DATA.zones.circles.map((c) => c.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(levels).toEqual(levels.toSorted((a, b) => a - b));
    expect(levels.at(-1)).toBeGreaterThanOrEqual(DATA.affixes.tierIlvl.at(-1)!);
  });

  it('o Covil da Ruptura fica ao alcance depois da campanha desta versão (antes nível 44)', () => {
    // Act
    const lair = DATA.zones.ruptureBoss.level;

    // Assert
    expect(lair).toBeLessThanOrEqual(DATA.zones.circles[2]!.level);
  });
});

// Helpers

function versionGame(): Game {
  const g = new Game(newGameState(5), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  return g;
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
