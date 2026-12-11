import { describe, expect, it } from 'vitest';
import ptBR from '../../src/i18n/pt-BR.json';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import type { SlotId } from '../../src/data/schemas';
import { generateItem } from '../../src/sim/items';
import { EQUIP_SLOTS } from '../../src/sim/state';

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
    const keys = ['obj.zone', 'obj.zoneHeld', 'obj.zoneScout', 'obj.circle', 'obj.circleReady', 'obj.circleManual', 'obj.versionDone', 'obj.useHeart',
      'obj.shards', 'obj.lair', 'obj.short.heart', 'obj.short.lairReady', 'obj.short.socket', 'obj.short.forge',
      'maps.check.life', 'maps.check.dps', 'maps.check.resFire', 'maps.check.resCold', 'maps.check.resLight', 'maps.check.level',
      ...HINT_KEYS, ...(DATA.zones.acts[0]?.zones ?? []).map((z) => `zone.to.${z}`)];
    const dict = ptBR as Record<string, unknown>;

    // Act
    const missing = keys.filter((k) => typeof dict[k] !== 'string');

    // Assert
    expect(missing).toEqual([]);
  });
});

/**
 * Teste do usuário (2026-12-10, `docs/analise-teste-2026-12-10.md`, 1b): "ficamos muito tempo presos no mapa 1 sem entender
 * por que não podemos avançar". Depois do chefe do Pátio o herói espera os checks do Salão; o objetivo diz isso, com os
 * números, e o que fazer agora.
 */
describe('objetivo quando a próxima área segura o herói', () => {
  it('deve dizer para onde o herói vai e o que falta nos checks, com quanto tem e quanto precisa', () => {
    // Arrange
    const g = heldInPatio();

    // Act
    const obj = objectiveOf(g);

    // Assert
    expect(obj).toMatchObject({ key: 'obj.zoneHeld', params: { zone: 'z2' }, short: false });
    expect(obj.missing.map((m) => m.key)).toEqual(expect.arrayContaining(['life', 'dps']));
    for (const m of obj.missing) expect(m.have).toBeLessThan(m.need);
  });

  it('não deve trocar a explicação por meta curta enquanto a próxima área segura o herói', () => {
    // Arrange
    const g = heldInPatio();
    g.eco.grant('ascension', 1, 'teste');
    g.eco.grant('gold', 10_000, 'teste');

    // Act
    const keys = new Set(acrossMaps(g, 4).map((o) => o.key));

    // Assert
    expect([...keys]).toEqual(['obj.zoneHeld']);
  });

  it('deve sugerir equipar quando a bolsa tem peça melhor que a equipada, dizendo o espaço', () => {
    // Arrange
    const g = heldInPatio();
    g.char!.inventory.push(generateItem({ id: 'melhor', seed: 9, ilvl: 20, rarity: 2, slot: 'weapon', src: 'teste', tick: 0, era: 1 }));

    // Act
    const obj = objectiveOf(g);

    // Assert
    expect(obj.hint).toEqual({ key: 'hint.equip', params: { slot: 'weapon' } });
  });

  it('deve sugerir distribuir os pontos quando sobra ponto e não há peça melhor na bolsa', () => {
    // Arrange
    const g = heldInPatio();
    g.char!.attrPoints = 2;
    g.char!.skillPoints = 1;

    // Act
    const obj = objectiveOf(g);

    // Assert
    expect(obj.hint).toEqual({ key: 'hint.points', params: { n: 3 } });
  });

  it('deve sugerir a Têmpera na Bancada quando dá para temperar e as ordens de forja não fazem sozinhas', () => {
    // Arrange
    const g = heldInPatio();
    g.apply({ type: 'setSettings', settings: { autoForge: false } });
    g.eco.grant('ash', 1000, 'teste');
    g.eco.grant('gold', 100_000, 'teste');

    // Act
    const obj = objectiveOf(g);

    // Assert
    expect(obj.paths?.bench).toMatchObject({ tool: 'temper', slot: 'weapon' });
    expect(obj.hint?.key).not.toBe('hint.temper');
  });

  it('deve apontar o espaço vazio quando não há o que equipar, distribuir nem forjar', () => {
    // Arrange
    const g = heldInPatio();

    // Act
    const obj = objectiveOf(g);

    // Assert
    const empty = EQUIP_SLOTS.filter((slot) => !g.char!.equipment[slot]);
    expect(obj.hint?.key).toBe('hint.empty');
    expect(empty).toContain(obj.hint?.params.slot);
  });

  it('deve mandar continuar jogando quando todo espaço tem peça e não há nada a fazer agora', () => {
    // Arrange
    const g = heldInPatio();
    fillAllSlots(g);

    // Act
    const obj = objectiveOf(g);

    // Assert
    expect(obj.hint).toEqual({ key: 'hint.play', params: {} });
  });

  it('deve sugerir peça com a resistência que falta no Círculo', () => {
    // Arrange
    const g = circlesGame();
    fillAllSlots(g);
    const st = g.statsWithExtra({ life: 100000, physAdd: 5000, resAll: -100 });
    g.stats = () => st;
    g.char!.level = 60;
    const res = objectiveOf(g).missing.find((m) => m.key.startsWith('res'));

    // Act
    const obj = objectiveOf(g);

    // Assert
    expect(res).toBeDefined();
    expect(obj.key).toBe('obj.circle');
    expect(obj.hint).toEqual({ key: 'hint.res', params: { res: res!.key } });
  });

  it('não deve ter dica no objetivo que não está bloqueado por checks', () => {
    // Arrange
    const g = new Game(newGameState(5), { zoneLimit: 2 });
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });

    // Act
    const obj = objectiveOf(g);

    // Assert
    expect(obj.key).toBe('obj.zoneScout');
    expect(obj.hint).toBeNull();
  });
});

// Helpers

const HINT_KEYS = ['hint.equip', 'hint.points', 'hint.ascend', 'hint.temper', 'hint.empty', 'hint.res', 'hint.play', 'resName.resFire', 'resName.resCold', 'resName.resLight'];

/** Herói novo que acabou de vencer o Pátio e ainda não passa nos checks do Salão (o caso do teste do usuário). */
function heldInPatio(): Game {
  const g = new Game(newGameState(5), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const c = g.char!;
  c.progress.cleared.push('z1');
  c.progress.zoneMaps.z1 = 6;
  c.awaitChecks = 'z1';
  return g;
}

/** Uma peça comum de nível 1 em todo espaço vazio (o herói novo tem só a arma). */
function fillAllSlots(g: Game): void {
  const c = g.char!;
  let n = 0;
  for (const slot of EQUIP_SLOTS) {
    if (c.equipment[slot]) continue;
    const base = slot.startsWith('ring') ? 'ring' : slot;
    c.equipment[slot] = generateItem({ id: `f${n++}`, seed: 77 + n, ilvl: 1, rarity: 0, slot: base as SlotId, src: 'teste', tick: 0, era: 1 });
  }
}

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
