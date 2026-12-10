import { describe, expect, it } from 'vitest';
import ptBR from '../../src/i18n/pt-BR.json';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import type { StateSnapshot } from '../../src/bridge/snapshots';

/**
 * Objetivo que anda (auditoria de diversão, D5: o mesmo texto ficava 65–333 min na tela): mostra o que falta no check
 * do próximo conteúdo e alterna com metas curtas quando há o que fazer (Covil, Insígnia, forja).
 */
describe('objetivo', () => {
  it('deve mostrar o que falta nos checks do próximo Círculo, com quanto o herói tem e quanto precisa', () => {
    // Arrange
    const g = circlesGame();

    // Act
    const obj = objectiveOf(g);

    // Assert
    expect(obj.key).toBe('obj.circle');
    expect(obj.missing).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: 'dps', need: expect.any(Number), have: expect.any(Number) }),
      expect.objectContaining({ key: 'life' }),
    ]));
    for (const m of obj.missing) expect(m.have).toBeLessThan(m.need);
  });

  it('deve dizer em quantos mapas o herói avança quando já passa em todos os checks', () => {
    // Arrange
    const g = circlesGame();
    strong(g);
    g.char!.streak = 3;

    // Act
    const obj = objectiveOf(g);

    // Assert
    const left = DATA.config.autoProgress.advanceAfter - 3;
    expect(obj).toMatchObject({ key: 'obj.circleReady', params: { n: 2, maps: left }, missing: [] });
    expect(obj.bar).toEqual({ have: 3, need: DATA.config.autoProgress.advanceAfter });
  });

  it('deve pedir para escolher o Círculo em Mapas quando o herói está pronto e o modo é repetir', () => {
    // Arrange
    const g = circlesGame();
    strong(g);
    g.apply({ type: 'setAutoMode', mode: 'repeat' });

    // Act
    const obj = objectiveOf(g);

    // Assert
    expect(obj).toMatchObject({ key: 'obj.circleManual', params: { n: 2 } });
  });

  it('deve alternar com a meta curta do Covil quando há Lascas para um Coração', () => {
    // Arrange
    const g = circlesGame();
    g.eco.grant('shard', DATA.events.rupture.heartCost, 'teste');

    // Act
    const keys = acrossMaps(g, 4).map((o) => o.key);

    // Assert
    expect(keys).toContain('obj.circle');
    expect(keys).toContain('obj.short.heart');
  });

  it('deve mostrar o que falta para o Covil na meta curta dele', () => {
    // Arrange
    const g = circlesGame();
    g.eco.grant('heart', 1, 'teste');

    // Act
    const lair = acrossMaps(g, 4).find((o) => o.key === 'obj.short.lairReady');

    // Assert
    expect(lair?.short).toBe(true);
    expect(lair?.missing.map((m) => m.key)).toEqual(expect.arrayContaining(['dps', 'life']));
  });

  it('deve alternar com a meta curta de encaixar a Insígnia que cabe numa skill equipada', () => {
    // Arrange
    const g = circlesGame();
    const ins = DATA.insignias.insignias.find((x) => x.id === 'brutality') ?? DATA.insignias.insignias[0]!;
    g.eco.grant(`ins:${ins.id}`, 1, 'teste');

    // Act
    const keys = acrossMaps(g, 4).map((o) => o.key);

    // Assert
    expect(keys).toContain('obj.short.socket');
  });

  it('deve ficar no objetivo principal quando não há meta curta', () => {
    // Arrange
    const g = circlesGame();

    // Act
    const keys = new Set(acrossMaps(g, 4).map((o) => o.key));

    // Assert
    expect([...keys]).toEqual(['obj.circle']);
  });

  it('deve ter texto para toda chave que o objetivo pode mostrar e para cada check que pode faltar', () => {
    // Arrange
    const keys = ['obj.zone', 'obj.zoneScout', 'obj.circle', 'obj.circleReady', 'obj.circleManual', 'obj.versionDone', 'obj.useHeart',
      'obj.shards', 'obj.lair', 'obj.short.heart', 'obj.short.lairReady', 'obj.short.socket', 'obj.short.forge',
      'maps.check.life', 'maps.check.dps', 'maps.check.resFire', 'maps.check.resCold', 'maps.check.resLight', 'maps.check.level'];
    const dict = ptBR as Record<string, unknown>;

    // Act
    const missing = keys.filter((k) => typeof dict[k] !== 'string');

    // Assert
    expect(missing).toEqual([]);
  });
});

// Helpers

/** Herói fraco (nível 1, espada inicial) com os Círculos abertos, no Círculo I. */
function circlesGame(): Game {
  const g = new Game(newGameState(5), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const c = g.char!;
  c.progress.cleared.push('z1', 'z2');
  c.progress.circles = true;
  c.mapChoice = { zone: 'z1', circle: 1 };
  return g;
}

/** Herói que passa em qualquer check (nível alto e muito dano, vida e resistência). */
function strong(g: Game): void {
  g.char!.level = 60;
  const st = g.statsWithExtra({ life: 100000, physAdd: 5000, resAll: 90 });
  g.stats = () => st;
}

function objectiveOf(g: Game): StateSnapshot['objective'] {
  return buildState(g, []).objective;
}

/** O objetivo em N mapas seguidos (a alternância anda pelo contador de mapas). */
function acrossMaps(g: Game, n: number): StateSnapshot['objective'][] {
  const out: StateSnapshot['objective'][] = [];
  for (let i = 0; i < n; i++) {
    out.push(objectiveOf(g));
    g.s.mapCounter++;
  }
  return out;
}
