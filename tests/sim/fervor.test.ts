import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { commandSchema } from '../../src/bridge/protocol';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { buildMapPlan, clampFervor, contentFor, fervorEffect } from '../../src/sim/map';
import { buildState } from '../../src/sim/snapshot';
import type { HeroStats } from '../../src/sim/stats';

/**
 * Fervor do mapa (F6; docs/endgame-juice.md, item 1; auditoria de diversão, D2 e D8): dificuldade escolhida por Círculo
 * de 0 a 10, com mais monstros, raros e ondas em troca de mais loot e XP. O modo avançar sobe sozinho até alguns pontos
 * abaixo de onde a build passa nos checks (a opção segura), e o recuo por 2 mortes desce 1 ponto.
 */
const F = DATA.zones.fervor;
const TOP = DATA.zones.circles.at(-1)!;
/** Pontos que o automático fica abaixo do limite dos checks. */
const B = F.auto.below;

describe('fervorEffect', () => {
  it('deve não somar nada no Fervor 0', () => {
    // Act
    const fx = fervorEffect(0);

    // Assert
    expect(fx).toMatchObject({ level: 0, packs: 0, packSize: 0, rares: 0, waves: 0, quant: 0, rarity: 0, xp: 0 });
  });

  it('deve somar 1 raro a cada rareEvery pontos e 1 onda a cada waveEvery pontos', () => {
    // Act
    const fx = fervorEffect(F.max);

    // Assert
    expect(fx.rares).toBe(Math.floor(F.max / F.rareEvery));
    expect(fx.waves).toBe(Math.floor(F.max / F.waveEvery));
  });

  it('deve crescer ponto a ponto em densidade, loot, XP e exigência', async () => {
    await fc.assert(fc.property(fc.integer({ min: 0, max: F.max - 1 }), (f) => {
      // Act
      const a = fervorEffect(f);
      const b = fervorEffect(f + 1);

      // Assert
      for (const k of ['packs', 'packSize', 'rares', 'waves', 'quant', 'rarity', 'xp'] as const) expect(b[k]).toBeGreaterThanOrEqual(a[k]);
      expect(b.quant + b.rarity + b.xp).toBeGreaterThan(a.quant + a.rarity + a.xp);
      expect(b.checks.dps).toBeGreaterThan(a.checks.dps);
    }));
  });

  it('deve ficar sempre entre 0 e o máximo dos dados, para qualquer número pedido', async () => {
    await fc.assert(fc.property(fc.double(), (x) => {
      // Act
      const f = clampFervor(x);

      // Assert
      expect(Number.isInteger(f)).toBe(true);
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThanOrEqual(F.max);
    }));
  });
});

describe('contentFor com Fervor', () => {
  it('deve somar grupos, ondas, quantidade, raridade, XP e checks no Círculo', () => {
    // Act
    const base = contentFor('z1', TOP.n, 0, 1);
    const hot = contentFor('z1', TOP.n, 0, 1, DATA.zones.circleZones, F.max);

    // Assert
    const fx = fervorEffect(F.max);
    expect(hot.fervor).toBe(F.max);
    expect(hot.packBonus).toBe(base.packBonus + fx.packs);
    expect(hot.waves).toEqual([base.waves[0] + fx.waves, base.waves[1] + fx.waves]);
    expect(hot.packSize[1]).toBeGreaterThan(base.packSize[1]);
    expect(hot.quant).toBeCloseTo(base.quant + fx.quant);
    expect(hot.rarity).toBeCloseTo(base.rarity + fx.rarity);
    expect(hot.xpMult).toBeCloseTo(1 + fx.xp);
    expect(hot.extraRares).toBe(fx.rares);
    expect(hot.checks.dps).toBeGreaterThan(base.checks.dps!);
    expect(hot.checks.resFire).toBe(base.checks.resFire);
  });

  it('deve ignorar o Fervor na campanha e no Covil', () => {
    // Act
    const zone = contentFor('z2', 0, 0, 1, DATA.zones.circleZones, F.max);
    const lair = contentFor(DATA.zones.ruptureBoss.id, 0, 0, 1, DATA.zones.circleZones, F.max);

    // Assert
    expect(zone).toEqual(contentFor('z2', 0, 0, 1));
    expect(lair.fervor).toBe(0);
    expect(lair.xpMult).toBe(1);
  });
});

describe('buildMapPlan com Fervor', () => {
  it('deve montar o mesmo mapa de antes no Fervor 0', async () => {
    await fc.assert(fc.property(fc.integer(), (seed) => {
      // Act
      const a = buildMapPlan(contentFor('z1', 3, 0, 1), seed);
      const b = buildMapPlan(contentFor('z1', 3, 0, 1, DATA.zones.circleZones, 0), seed);

      // Assert
      expect(b.rooms).toEqual(a.rooms);
    }));
  });

  it('deve pôr os raros do Fervor nas salas comuns, nunca na do chefe', async () => {
    await fc.assert(fc.property(fc.integer(), fc.integer({ min: 0, max: F.max }), (seed, f) => {
      // Arrange
      const content = contentFor('z2', TOP.n, 0, 1, DATA.zones.circleZones, f);

      // Act
      const plan = buildMapPlan(content, seed);

      // Assert
      const rares = plan.rooms.filter((r) => !r.boss).flatMap((r) => r.packs).filter((p) => p.tier === 'rare');
      expect(rares.length).toBeGreaterThanOrEqual(content.extraRares);
      for (const r of plan.rooms.filter((x) => x.boss)) expect(r.packs.some((p) => p.tier === 'rare')).toBe(false);
      for (const r of plan.rooms.filter((x) => !x.boss)) {
        expect(r.waves.length).toBeGreaterThanOrEqual(content.waves[0]);
        expect(r.waves.length).toBeLessThanOrEqual(content.waves[1]);
      }
    }), { numRuns: 60 });
  });
});

describe('Game: Fervor por Círculo', () => {
  it('deve valer só no Círculo escolhido e desligar o automático ao escolher à mão', () => {
    // Arrange
    const g = circlesGame(TOP.n);

    // Act
    const r = g.apply({ type: 'setFervor', circle: TOP.n, level: 4 });

    // Assert
    expect(r.ok).toBe(true);
    expect(g.char!.fervor.auto).toBe(false);
    expect(g.currentContent().fervor).toBe(4);
    expect(g.fervorOf(g.char!, TOP.n - 1)).toBe(0);
  });

  it('deve recusar Fervor acima do máximo e antes de os Círculos abrirem', () => {
    // Arrange
    const g = circlesGame(TOP.n);
    const locked = new Game(newGameState(3), { zoneLimit: 2 });
    locked.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });

    // Act
    const over = g.apply({ type: 'setFervor', circle: TOP.n, level: F.max + 1 });
    const early = locked.apply({ type: 'setFervor', circle: 1, level: 1 });

    // Assert
    expect(over).toEqual({ ok: false, err: 'err.badFervor' });
    expect(early.ok).toBe(false);
    expect(locked.currentContent().fervor).toBe(0);
  });

  it('deve recusar no protocolo um Fervor negativo ou quebrado', () => {
    // Act
    const neg = commandSchema.safeParse({ type: 'setFervor', circle: 1, level: -1 });
    const half = commandSchema.safeParse({ type: 'setFervor', circle: 1, level: 1.5 });
    const ok = commandSchema.safeParse({ type: 'setFervorAuto', on: true });

    // Assert
    expect(neg.success).toBe(false);
    expect(half.success).toBe(false);
    expect(ok.success).toBe(true);
  });

  it('deve multiplicar a XP por abate pelo bônus de XP por ponto dos dados', () => {
    // Arrange: hoje o bônus é 0 (a XP a mais vem dos abates a mais); o teste liga um bônus para ver a regra
    const before = F.perPoint.xp;
    F.perPoint.xp = 0.05;
    try {
      const cold = circlesGame(TOP.n);
      const hot = circlesGame(TOP.n);
      hot.apply({ type: 'setFervor', circle: TOP.n, level: F.max });

      // Act
      const a = xpOfOneKill(cold);
      const b = xpOfOneKill(hot);

      // Assert
      expect(b / a).toBeCloseTo(1 + F.max * 0.05, 5);
    } finally {
      F.perPoint.xp = before;
    }
  });

  it('deve guardar o recorde de Fervor vencido por Círculo', () => {
    // Arrange
    const g = circlesGame(TOP.n);
    strong(g);
    g.apply({ type: 'setAutoMode', mode: 'repeat' });
    g.apply({ type: 'setFervor', circle: TOP.n, level: 3 });

    // Act
    finishMap(g);
    g.apply({ type: 'setFervor', circle: TOP.n, level: 1 });
    finishMap(g);

    // Assert
    expect(g.char!.fervor.best[String(TOP.n)]).toBe(3);
  });

  it('deve mostrar no snapshot o Fervor, até onde a build aguenta, o recorde e o que cada ponto dá', () => {
    // Arrange
    const g = circlesGame(TOP.n);
    heroWithLife(g, lifeFor(4));
    g.apply({ type: 'setFervor', circle: TOP.n, level: 2 });

    // Act
    const f = buildState(g, []).maps!.fervor;

    // Assert
    expect(f).toMatchObject({ unlocked: true, auto: false, circle: TOP.n, level: 2, target: 4, autoCap: Math.max(0, 4 - B), below: B, max: F.max });
    expect(f.points).toHaveLength(F.max + 1);
    expect(f.points[4]!.ok).toBe(true);
    expect(f.points[5]!.ok).toBe(false);
    expect(f.byCircle.find((x) => x.n === TOP.n)).toMatchObject({ n: TOP.n, level: 2, best: 0 });
  });
});

describe('Game: Fervor automático', () => {
  it('deve parar 2 pontos abaixo do limite dos checks (decisão do usuário para o achado D2: quem sobe à mão ganha mais)', () => {
    // Arrange
    const g = circlesGame(TOP.n);
    heroWithLife(g, lifeFor(6));

    // Act
    const cap = g.fervorAutoCap(g.char!, TOP.n);

    // Assert
    expect(F.auto.below).toBe(2);
    expect(g.fervorTarget(g.char!, TOP.n)).toBe(6);
    expect(cap).toBe(4);
  });

  it('deve subir 1 ponto a cada auto.after mapas limpos até auto.below pontos abaixo do limite dos checks', () => {
    // Arrange
    const g = circlesGame(TOP.n);
    heroWithLife(g, lifeFor(B + 2));

    // Act
    for (let i = 0; i < 1 + F.auto.after * 4; i++) finishMap(g);

    // Assert
    expect(g.fervorOf(g.char!, TOP.n)).toBe(2);
    expect(g.toasts.filter((x) => x.key === 'toast.fervorUp')).toHaveLength(2);
  });

  it('não deve subir no modo repetir', () => {
    // Arrange
    const g = circlesGame(TOP.n);
    strong(g);
    g.apply({ type: 'setAutoMode', mode: 'repeat' });

    // Act
    for (let i = 0; i < 4; i++) finishMap(g);

    // Assert
    expect(g.fervorOf(g.char!, TOP.n)).toBe(0);
  });

  it('deve descer até o teto do automático antes do mapa quando o Fervor guardado passa dele', () => {
    // Arrange
    const g = circlesGame(TOP.n);
    g.apply({ type: 'setFervor', circle: TOP.n, level: F.max });
    g.apply({ type: 'setFervorAuto', on: true });
    heroWithLife(g, lifeFor(B + 3));

    // Act
    g.tick();

    // Assert
    expect(g.run!.plan.content.fervor).toBe(3);
    expect(g.toasts.map((x) => x.key)).toContain('toast.fervorDown');
  });

  it('deve descer 1 ponto do Fervor, e não de Círculo, depois de 2 mortes seguidas', () => {
    // Arrange
    const g = circlesGame(TOP.n);
    strong(g);
    g.apply({ type: 'setFervor', circle: TOP.n, level: 5 });

    // Act
    for (let i = 0; i < DATA.config.autoProgress.fallbackAfter; i++) dieOnce(g);

    // Assert
    expect(g.fervorOf(g.char!, TOP.n)).toBe(4);
    expect(g.char!.mapChoice.circle).toBe(TOP.n);
    expect(g.char!.fervor.wait).toBe(F.auto.afterFall);
  });

  it('nunca deve jogar acima do teto do automático, e nunca deve travar morrendo', async () => {
    await fc.assert(fc.property(
      fc.integer({ min: 0, max: F.max + 1 }),
      fc.array(fc.boolean(), { minLength: 1, maxLength: 12 }),
      (holds, events) => {
        // Arrange: a vida do herói passa nos checks até o Fervor `holds`; cada evento é um mapa vencido ou uma morte
        const g = circlesGame(TOP.n);
        heroWithLife(g, holds > F.max ? 1e6 : lifeFor(holds));
        let deathsInRow = 0;
        let before = 0;

        for (const dies of events) {
          // Act
          if (!dies) before = g.fervorOf(g.char!, TOP.n);
          const ran = dies ? dieOnce(g) : finishMap(g);
          deathsInRow = dies ? deathsInRow + 1 : 0;

          // Assert
          expect(ran.fervor).toBeLessThanOrEqual(g.fervorAutoCap(g.char!, ran.circle));
          expect(g.fervorAutoCap(g.char!, ran.circle)).toBeLessThanOrEqual(g.fervorTarget(g.char!, ran.circle));
          expect(g.fervorOf(g.char!, TOP.n)).toBeLessThanOrEqual(F.max);
        }
        // 2k mortes seguidas a partir do Fervor k levam ao Fervor 0 (o herói nunca fica preso morrendo no alto)
        if (deathsInRow >= 2 * (before + 1)) expect(g.fervorOf(g.char!, TOP.n)).toBe(0);
      },
    ), { numRuns: 12 });
  }, 120_000);
});

// Helpers

/** Herói com os Círculos abertos no Círculo `n` (sem próximo Círculo no último), modo avançar e Fervor automático. */
function circlesGame(n: number): Game {
  const g = new Game(newGameState(5), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const c = g.char!;
  c.progress.cleared.push('z1', 'z2');
  c.progress.circles = true;
  c.mapChoice = { zone: 'z1', circle: n };
  g.apply({ type: 'setSettings', settings: { autoEquip: false, autoAllocate: false, autoForge: false, autoShop: false, autoHeart: false } });
  g.toasts.length = 0;
  return g;
}

/** Herói que passa em qualquer check (nível alto e muito dano, vida e resistência). */
function strong(g: Game): void {
  heroWithLife(g, 1e6);
}

/** Herói de nível alto, com muito dano e resistência, e a vida dada (decide até que Fervor passa nos checks). */
function heroWithLife(g: Game, life: number): void {
  g.char!.level = 60;
  const st: HeroStats = { ...g.statsWithExtra({ physAdd: 50000, resAll: 90 }), life };
  g.stats = () => st;
}

/** Vida que passa nos checks do último Círculo até o Fervor `f`, e não no seguinte. */
function lifeFor(f: number): number {
  const need = (x: number) => contentFor('z1', TOP.n, 0, 1, DATA.zones.circleZones, x).checks.life!;
  return f >= F.max ? need(F.max) : need(f + 1) - 1;
}

/**
 * Joga até o fim do mapa atual, com os monstros caindo num golpe e sem dano (os buffs recalculam os stats sem a troca
 * de `g.stats`, então a vida grande do teste não protege); devolve o Círculo e o Fervor do mapa jogado.
 */
function finishMap(g: Game): { circle: number; fervor: number } {
  if (!g.run) g.tick();
  const played = { circle: g.run!.plan.content.circle, fervor: g.run!.plan.content.fervor };
  const maps = g.char!.stats.maps;
  let guard = 0;
  while (g.char!.stats.maps === maps && guard++ < 30000) {
    const m = g.run?.mon;
    if (m) for (let i = 0; i < m.n; i++) if (m.alive[i]) { m.hp[i] = Math.min(m.hp[i]!, 1); m.dmg[i] = 0; }
    if (g.run) g.run.hero.hp = g.run.stats.life;
    g.tick();
  }
  return played;
}

/** Deixa o herói morrer uma vez; devolve o Círculo e o Fervor do mapa em que morreu. */
function dieOnce(g: Game): { circle: number; fervor: number } {
  if (!g.run) g.tick();
  const played = { circle: g.run!.plan.content.circle, fervor: g.run!.plan.content.fervor };
  const deaths = g.char!.stats.deaths;
  let guard = 0;
  while (g.char!.stats.deaths === deaths && guard++ < 30000) {
    if (g.run) g.run.hero.hp = Math.min(g.run.hero.hp, 1);
    const m = g.run?.mon;
    if (m) for (let i = 0; i < m.n; i++) if (m.alive[i]) m.dmg[i] = 1e6;
    g.tick();
  }
  return played;
}

/** XP de um único abate de um esqueleto comum do nível do Círculo, perto da heroína. */
function xpOfOneKill(g: Game): number {
  strong(g);
  g.tick();
  const run = g.run!;
  run.mon.clear();
  const i = run.mon.spawn('skeleton', 'normal', run.plan.content.level, run.hero.x + 1, run.hero.y, 0, []);
  run.mon.hp[i] = 1;
  let guard = 0;
  while (run.xpGained === 0 && guard++ < 200) run.tick();
  return run.xpGained;
}
