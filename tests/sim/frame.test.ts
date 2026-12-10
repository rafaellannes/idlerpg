import { describe, expect, it } from 'vitest';
import { Game, newGameState } from '../../src/sim/game';
import { DATA } from '../../src/sim/data';
import { buildFrame, roomView } from '../../src/sim/snapshot';
import { loadoutSkills } from '../../src/sim/skills';

describe('buildFrame map.foes', () => {
  it('deve contar os inimigos vivos e o total da sala atual, para a trilha dizer quantos faltam', () => {
    // Arrange
    const g = new Game(newGameState(5));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.tick();
    const start = buildFrame(g)!.map!.foes;

    // Act: luta até alguém morrer na mesma sala
    let now = start;
    for (let i = 0; i < 600 && now.left === start.left && buildFrame(g)!.map!.room === 0; i++) { g.tick(); now = buildFrame(g)!.map!.foes; }

    // Assert
    expect(start.total).toBeGreaterThan(0);
    expect(start.left).toBe(start.total);
    expect(now.left).toBeLessThan(start.left);
    expect(now.total).toBe(start.total);
  });
});

describe('buildFrame cooldown das skills', () => {
  it('deve mandar os segundos que faltam e por que a skill não pode ser usada agora', () => {
    // Arrange: Redemoinho aprendido e na vaga de área
    const g = new Game(newGameState(5));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    const c = g.char!;
    c.tree.whirlwind = 1;
    c.loadout = ['cleave', 'whirlwind', null, null];
    g.tick();
    const run = g.run!;
    run.setStats(g.stats(), loadoutSkills(c), c.ai);

    // Act
    run.hero.cds[1] = 2.5;
    const cooling = buildFrame(g)!;
    run.hero.cds[1] = 0;
    run.hero.mana = 0;
    const noMana = buildFrame(g)!;

    // Assert
    expect(cooling.cdSec[1]).toBeCloseTo(2.5, 1);
    expect(cooling.block[1]).toBe('cd');
    expect(noMana.block[1]).toBe('mana');
    expect(noMana.block[0]).toBeNull();
  });
});

describe('buildFrame raro em destaque', () => {
  it('deve mandar o raro vivo da sala com os afixos dele, para a barra no alto', () => {
    // Arrange
    const g = new Game(newGameState(5));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.tick();
    const run = g.run!;
    run.mon.clear();
    run.mon.spawn('skeleton', 'rare', 5, 8, 6, 0, ['swift', 'burning']);

    // Act
    const rare = buildFrame(g)!.map!.rare;

    // Assert
    expect(rare).toEqual({ kind: 'skeleton', mods: ['swift', 'burning'], frac: 1 });
  });
});

describe('efeito do golpe por rank', () => {
  it('o golpe manda a faixa de rank (0 até o 4, 1 do 5 ao 9, 2 no 10) para a arena crescer o efeito', () => {
    // Arrange
    const g = new Game(newGameState(5));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    const c = g.char!;
    c.tree.cleave = 10;
    g.tick();
    const run = g.run!;
    run.setStats(g.stats(), loadoutSkills(c), c.ai);
    run.mon.clear();
    const i = run.mon.spawn('skeleton', 'normal', 5, run.hero.x + 1, run.hero.y, 0, []);

    // Act
    run.cast(0, run.skills[0]!, i);

    // Assert
    expect(run.fx.find((e) => e.t === 'cast')).toMatchObject({ rk: 2 });
  });
});

describe('buildFrame aura ligada', () => {
  it('deve mandar a aura equipada para a arena desenhar o aro nos pés da heroína', () => {
    // Arrange
    const g = new Game(newGameState(5));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    const c = g.char!;
    c.tree.ironskin = 1;
    c.loadout[2] = 'ironskin';
    g.tick();
    g.run!.setStats(g.stats(), loadoutSkills(c), c.ai);

    // Act
    const hero = buildFrame(g)!.hero;

    // Assert
    expect(hero.aura).toBe('ironskin');
  });

  it('sem aura equipada, manda null', () => {
    // Arrange
    const g = new Game(newGameState(5));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.tick();

    // Act
    const hero = buildFrame(g)!.hero;

    // Assert
    expect(hero.aura).toBeNull();
  });
});

describe('buildFrame map.plan', () => {
  it('deve dizer o que há em cada sala (chefe, raros e eventos), para a rota do mapa mostrar o que vem', () => {
    // Arrange
    const g = new Game(newGameState(5));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.tick();
    const run = g.run!;
    const second = run.plan.rooms[1]!;
    second.packs[0]!.tier = 'rare';
    const rares = second.packs.filter((p) => p.tier === 'rare').length + second.waves.flat().filter((p) => p.tier === 'rare').length;

    // Act
    const plan = buildFrame(g)!.map!.plan;

    // Assert
    expect(plan).toHaveLength(run.plan.rooms.length);
    expect(plan[1]!.rares).toBe(rares);
    expect(plan.map((r) => r.boss)).toEqual(run.plan.rooms.map((r) => r.boss));
    for (const e of run.events) expect(plan[e.room]!.events).toContain(e.id);
  });
});

describe('roomView atmosfera', () => {
  it('deve mandar o ar da Era e a luz do bioma da sala, ou o padrão quando o bioma não tem o seu', () => {
    // Arrange
    const g = new Game(newGameState(5));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.tick();
    const biome = g.run!.plan.biome;

    // Act
    const view = roomView(g)!;

    // Assert
    expect(view.atmosphere).toEqual(DATA.rooms.biomes[biome]?.atmosphere ?? DATA.rooms.atmosphereDefault);
    expect(view.atmosphere.ash).toBeGreaterThan(0);
  });
});

describe('buildFrame poção', () => {
  it('deve mandar o máximo de cargas do herói (com o cinto), não o da configuração', () => {
    // Arrange: herói com +1 carga de poção vinda de item
    const g = new Game(newGameState(5));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.tick();
    const run = g.run!;
    run.setStats({ ...run.stats, potionCharges: run.stats.potionCharges + 1 }, run.skills, g.char!.ai);

    // Act
    const f = buildFrame(g)!;

    // Assert
    expect(f.hero.potionsMax).toBe(run.stats.potionCharges);
  });
});
