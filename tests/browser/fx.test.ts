import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { Arena, MAX_CORPSES, MAX_EFFECTS } from '../../src/render/arena';
import { HERO_CLIPS, SKILL_CLIP } from '../../src/render/heroAnim';
import type { FrameFx, MapRun } from '../../src/sim/combat';
import { DATA } from '../../src/sim/data';
import { CofferEvent } from '../../src/sim/events/coffer';
import { MerchantEvent } from '../../src/sim/events/merchant';
import { Game, newGameState } from '../../src/sim/game';
import type { MonsterTier } from '../../src/sim/map';
import { EV_NONE } from '../../src/sim/monsters';
import { loadoutSkills, resolveSkill } from '../../src/sim/skills';
import { buildFrame, roomView } from '../../src/sim/snapshot';
import { skillDef } from '../../src/sim/stats';
import { resolveTriggers } from '../../src/sim/triggers';
import { RoomSender } from '../../src/worker/roomSender';

/**
 * Vitrine de efeitos: a simulação de verdade roda no Chromium e alimenta a arena PixiJS, cena por cena (golpes da
 * heroína por rank, golpes e projéteis dos monstros, avisos no chão, doenças, raros, baú). Cada cena grava capturas
 * quadro a quadro em art/raw/fx-vitrine (fora do git) para revisão visual; o teste falha se a arena der erro.
 *   npm run test:browser -- fx
 */

const OUT = '../../art/raw/fx-vitrine';
const errors: string[] = [];
let arena: Arena;
let host: HTMLDivElement;
const originalError = console.error.bind(console);
const onError = (e: ErrorEvent) => errors.push(e.message);
const onRejection = (e: PromiseRejectionEvent) => errors.push(String(e.reason));

beforeAll(async () => {
  await page.viewport(960, 560);
  host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:0;top:0;width:960px;height:540px;background:#000';
  document.body.append(host);
  console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); originalError(...a); };
  addEventListener('error', onError);
  addEventListener('unhandledrejection', onRejection);
  arena = await Arena.create(host, { reduceFx: () => false, damageNumbers: () => 'all', testMode: false });
});

// Cada cena começa sem erros anotados: uma falha aponta a cena que quebrou, sem derrubar as seguintes.
beforeEach(() => { errors.length = 0; });

afterAll(() => {
  arena.destroy();
  console.error = originalError;
  removeEventListener('error', onError);
  removeEventListener('unhandledrejection', onRejection);
  host.remove();
});

describe('vitrine de efeitos da heroína', () => {
  it.each([
    { skill: 'cleave', rank: 3 }, { skill: 'cleave', rank: 5 }, { skill: 'cleave', rank: 10 },
    { skill: 'whirlwind', rank: 3 }, { skill: 'whirlwind', rank: 10 },
    { skill: 'heavy', rank: 10 }, { skill: 'seismic', rank: 10 }, { skill: 'warcry', rank: 10 },
    { skill: 'unleash', rank: 10 }, { skill: 'blades', rank: 10 },
  ])('$skill no rank $rank desenha sem erro, com o golpe próprio da skill', async ({ skill, rank }) => {
    // Arrange
    const s = await stage('z2');
    const target = foe(s.run, 'skeleton', 'normal', 1.3, 0);
    foe(s.run, 'skeleton', 'normal', 1.0, 1.1);
    foe(s.run, 'skeleton', 'normal', -0.6, -1.2);
    const resolved = resolveSkill(skillDef(skill), rank, [], {});
    // A skill no próprio espaço, como no jogo: o canal do Redemoinho lê a skill do espaço a cada pulso.
    s.run.skills[0] = resolved;
    const clips = new Set<string>();

    // Act
    await play(s, `heroi-${skill}-r${rank}`, 8, [0, 1, 2, 4], (t) => {
      if (t === 0) s.run.cast(0, resolved, target);
      else if (s.run.hero.castSkill === skill) clips.add(HERO_CLIPS[arena.debugInfo().heroClip ?? -1] ?? '?');
    });

    // Assert
    expect(errors).toEqual([]);
    // Enquanto a skill está em curso, a heroína toca só o golpe dela (ou o ataque, nas que não têm golpe próprio).
    expect([...clips]).toEqual([SKILL_CLIP[skill] ?? 'ataque']);
  });
});

describe('vitrine dos avisos no chão em cada piso (legibilidade)', () => {
  // Todos os tipos de aviso ao mesmo tempo, com a heroína e os chefes presos: pancada física, coroa de gelo, corrente,
  // chuva de raios e poças de fogo. Quadros a ~40% e ~85% do aviso e logo depois do impacto.
  it.each([
    { lugar: 'patio', zone: 'z1', circle: 0 },
    { lugar: 'salao', zone: 'z2', circle: 0 },
    { lugar: 'circulo', zone: 'z2', circle: 4 },
  ])('avisos no $lugar', async ({ lugar, zone, circle }) => {
    // Arrange
    const s = await stage(zone, circle);
    const lady = foe(s.run, 'frost_lady', 'boss', 4.5, -1.5);
    const jailer = foe(s.run, 'jailer', 'boss', -4.5, -2);
    const garg = foe(s.run, 'elder_gargoyle', 'boss', -4.5, 2.5);
    const forge = foe(s.run, 'forge_master', 'boss', 5, 2.5);
    const ids = [lady, jailer, garg, forge];
    for (const i of ids) { s.run.mon.ab0[i] = 99; s.run.mon.ab1[i] = 99; s.run.mon.ab2[i] = 99; s.run.mon.atkCd[i] = 99; }
    const own = (id: string, type: string) => DATA.monsterById.get(id)!.abilities!.find((a) => a.type === type)!;

    // Act
    await play(s, `aviso-${lugar}`, 16, [4, 9, 13, 15], (t) => {
      pin(s, ids);
      if (t === 0) {
        s.run.useBossAbility(jailer, { ...own('jailer', 'slam'), delay: 1.3 });
        s.run.useBossAbility(lady, { ...own('frost_lady', 'ring'), delay: 1.3 });
        s.run.useBossAbility(jailer, { ...own('jailer', 'line'), delay: 1.1 });
        s.run.useBossAbility(garg, { ...own('elder_gargoyle', 'rain'), delay: 1.2, stagger: 0 });
        s.run.useBossAbility(forge, { ...own('forge_master', 'pools'), delay: 1.2, stagger: 0 });
      }
    });

    // Assert
    expect(errors).toEqual([]);
  });
});

describe('vitrine dos golpes de chefe e das poças (F4 parte C)', () => {
  it('coroa de gelo em anel, corrente em linha e poças de fogo: avisos no chão e brasa', async () => {
    // Arrange: a Castelã à direita e o Carcereiro à esquerda, presos no lugar com a heroína
    const s = await stage('z2');
    const lady = foe(s.run, 'frost_lady', 'boss', 3, 0);
    const jailer = foe(s.run, 'jailer', 'boss', -3.5, -1.5);
    const own = (id: string, type: string) => DATA.monsterById.get(id)!.abilities!.find((a) => a.type === type)!;

    // Act
    await play(s, 'chefe-golpes', 24, [2, 8, 12, 16, 22], (t) => {
      pin(s, [lady, jailer]);
      if (t === 0) s.run.useBossAbility(lady, own('frost_lady', 'ring'));
      if (t === 6) s.run.useBossAbility(jailer, own('jailer', 'line'));
      if (t === 11) s.run.useBossAbility(lady, { type: 'pools', cooldown: 99, count: 3, dist: 2, radius: 1.1, delay: 0.6, stagger: 0.2, duration: 4, mult: 0.1 });
    });

    // Assert
    expect(errors).toEqual([]);
  });
});

describe('vitrine das skills novas (revide, salto, febre, marca)', () => {
  it('Revide: escudada arma a guarda e o golpe recebido vira revide', async () => {
    // Arrange
    const s = await stage('z2');
    const target = foe(s.run, 'skeleton', 'normal', 1.1, 0);
    foe(s.run, 'skeleton', 'normal', -0.9, 0.8);
    const rip = resolveSkill(skillDef('riposte'), 10, [], {});
    s.run.skills[0] = rip;

    // Act
    await play(s, 'heroi-riposte-r10', 10, [0, 1, 3, 4, 6], (t) => {
      if (t === 0) s.run.cast(0, rip, target);
      if (t === 3) s.run.heroHit(5, 'phys', 'skeleton', 'normal', true, target);
    });

    // Assert
    expect(errors).toEqual([]);
  });

  it('Salto Brutal: sobe em arco, a sombra fica no chão e a queda abre a onda', async () => {
    // Arrange
    const s = await stage('z2');
    s.run.hero.x = 4;
    const target = foe(s.run, 'skeleton', 'normal', 5, 0);
    foe(s.run, 'skeleton', 'normal', 5.6, 0.8);
    foe(s.run, 'skeleton', 'normal', 5.4, -0.9);
    const leap = resolveSkill(skillDef('leap'), 10, [], {});
    s.run.skills[1] = leap;

    const clips = new Set<string>();

    // Act
    await play(s, 'heroi-leap-r10', 12, [0, 1, 2, 3, 4, 5, 7, 9], (t) => {
      if (t === 0) s.run.cast(1, leap, target);
      else if (s.run.hero.leap) clips.add(HERO_CLIPS[arena.debugInfo().heroClip ?? -1] ?? '?');
    });

    // Assert
    expect(errors).toEqual([]);
    // No ar a heroína toca só o golpe de salto (depois de cair ela volta a atacar normalmente).
    expect([...clips]).toEqual(['salto']);
  });

  it('Febre de Sangue: ondas rubras, rubor na heroína e estouro de sangue no abate', async () => {
    // Arrange
    const s = await stage('z2');
    const target = foe(s.run, 'skeleton', 'normal', 1.3, 0);
    const weak = [0, 1, 2].map((k) => s.run.mon.spawn('skeleton', 'normal', s.run.level, s.run.hero.x + 2.5, s.run.hero.y - 1 + k, 90 + k, []));
    foe(s.run, 'skeleton', 'normal', 3.1, 0.5);
    const fev = resolveSkill(skillDef('bloodfever'), 10, [], {});
    s.run.skills[2] = fev;
    const clips = new Set<string>();

    // Act
    await play(s, 'heroi-bloodfever-r10', 14, [0, 1, 3, 5, 6, 9, 13], (t) => {
      if (t === 0) s.run.cast(2, fev, target);
      else if (s.run.hero.castSkill === 'bloodfever') clips.add(HERO_CLIPS[arena.debugInfo().heroClip ?? -1] ?? '?');
      if (t === 5) for (const i of weak) s.run.kill(i);
    });

    // Assert
    expect(errors).toEqual([]);
    // A Febre de Sangue ruge (golpe do grito), não corta.
    expect([...clips]).toEqual(['grito']);
  });

  it('Marca Desperta: coluna de brasa, heroína acesa e explosão no fim', async () => {
    // Arrange
    const s = await stage('z2');
    const target = foe(s.run, 'skeleton', 'normal', 1.3, 0);
    foe(s.run, 'skeleton', 'normal', -1.4, 1);
    const awk = resolveSkill(skillDef('awaken'), 10, [], {});
    s.run.skills[3] = awk;
    const clips = new Set<string>();

    // Act
    await play(s, 'heroi-awaken-r10', 22, [0, 1, 3, 6, 10, 15, 16, 18], (t) => {
      if (t === 0) s.run.cast(3, awk, target);
      else if (s.run.hero.castSkill === 'awaken') clips.add(HERO_CLIPS[arena.debugInfo().heroClip ?? -1] ?? '?');
      const b = s.run.hero.buffs.find((x) => x.id === 'awaken');
      if (t === 14 && b) b.t = 0.15; // encurta: a explosão do fim cai na captura
    });

    // Assert
    expect(errors).toEqual([]);
    // A Marca ruge (golpe do grito), não corta.
    expect([...clips]).toEqual(['grito']);
  });
});

describe('vitrine de efeitos dos monstros', () => {
  it.each([
    { kind: 'skeleton', zone: 'z1' }, { kind: 'imp', zone: 'z3' }, { kind: 'knight', zone: 'z2' },
    { kind: 'wraith', zone: 'z2' }, { kind: 'gargoyle', zone: 'z4' }, { kind: 'coffer_guard', zone: 'z1' }, { kind: 'rupture_spawn', zone: 'z1' },
  ])('golpe especial de $kind (aviso e impacto) desenha sem erro', async ({ kind, zone }) => {
    // Arrange
    const s = await stage(zone);
    const i = foe(s.run, kind, 'elite', 3.5, 0.5);
    const move = DATA.monsterById.get(kind)!.moves![0]!;

    // Act
    await play(s, `monstro-${kind}-golpe`, 16, [1, 3, 5, 7, 9, 12, 15], (t) => { if (t === 0) s.run.useMove(i, move); });

    // Assert
    expect(errors).toEqual([]);
  });

  it.each([{ kind: 'imp', zone: 'z3' }, { kind: 'wraith', zone: 'z2' }])('projéteis de $kind desenham sem erro', async ({ kind, zone }) => {
    // Arrange
    const s = await stage(zone);
    foe(s.run, kind, 'normal', 4.5, -1);
    foe(s.run, kind, 'normal', 4.5, 1.5);

    // Act
    await play(s, `monstro-${kind}-tiro`, 30, [6, 10, 14, 18, 22, 26]);

    // Assert
    expect(errors).toEqual([]);
  });

  it.each([{ kind: 'skeleton', zone: 'z1' }, { kind: 'knight', zone: 'z2' }])('golpe comum de $kind (garra ou corte) desenha sem erro', async ({ kind, zone }) => {
    // Arrange
    const s = await stage(zone);
    foe(s.run, kind, 'normal', 0.9, 0);
    foe(s.run, kind, 'normal', -0.9, 0.4);

    // Act
    await play(s, `monstro-${kind}-golpe-comum`, 30, [8, 12, 16, 20, 24, 28]);

    // Assert
    expect(errors).toEqual([]);
  });

  it.each([{ boss: 'jailer', zone: 'z1' }, { boss: 'frost_lady', zone: 'z2' }, { boss: 'ember_lord', zone: 'z5' }])('pancada do chefe $boss desenha sem erro', async ({ boss, zone }) => {
    // Arrange
    const s = await stage(zone);
    const i = foe(s.run, boss, 'boss', 2.5, 0);
    s.run.mon.ab0[i] = 0.3; // a pancada vem logo (a cena não espera a recarga inteira)

    // Act
    await play(s, `chefe-${boss}`, 30, [2, 5, 8, 11, 13, 15, 18, 22]);

    // Assert
    expect(errors).toEqual([]);
  });
});

describe('vitrine do Arauto da Ruptura no Covil', () => {
  it('anda até a heroína, golpeia com a corrente e morre com o atlas HD (não o desenho por código)', async () => {
    // Arrange
    const s = await stage(DATA.zones.ruptureBoss.id);
    const i = foe(s.run, 'rupture_herald', 'boss', 4.5, -2);
    let seen = { monsters: 0, hd: 0 };

    // Act
    await play(s, 'covil-arauto', 44, [1, 4, 8, 12, 16, 20, 24, 28, 31, 34, 38, 43], (t) => {
      if (t === 10) seen = { monsters: arena.debugInfo().monsters ?? 0, hd: arena.debugInfo().monstersHd ?? 0 };
      if (t === 28) s.run.kill(i);
    });

    // Assert
    expect(seen.monsters).toBeGreaterThan(0);
    expect(seen.hd).toBe(seen.monsters);
    expect(errors).toEqual([]);
  });
});

describe('vitrine de peso e legibilidade (crítico, mortes por tipo, nível, drops, pico)', () => {
  it('crítico: número maior com "!", estrela maior e tremida', async () => {
    // Arrange
    const s = await stage('z2');
    const target = foe(s.run, 'skeleton', 'normal', 1.2, 0);
    foe(s.run, 'skeleton', 'normal', 1.1, 0.9);
    const cleave = resolveSkill(skillDef('cleave'), 5, [], {});
    s.run.stats.critChance = 100;

    const before = kicked();

    // Act
    await play(s, 'peso-critico', 8, [0, 1, 2, 4], (t) => { if (t === 0 || t === 4) s.run.cast(0, cleave, target); });

    // Assert: o crítico soma trauma à câmera (tremida), além de desenhar sem erro.
    expect(errors).toEqual([]);
    expect(kicked()).toBeGreaterThan(before);
  });

  it('mortes de comum, elite, raro e chefe desenham camadas diferentes', async () => {
    // Arrange
    const s = await stage('z2');
    const ids = [['skeleton', 'normal'], ['skeleton', 'elite'], ['skeleton', 'rare'], ['frost_lady', 'boss']].map(([kind, tier], k) =>
      foe(s.run, kind!, tier as MonsterTier, 2 + k * 2.2, 0));
    s.run.stats.critChance = 0; // só as mortes tremem a câmera nesta cena
    const trauma: number[] = [];

    // Act
    await play(s, 'peso-mortes', 17, [1, 2, 5, 6, 9, 10, 13, 14, 16], (t) => {
      trauma.push(kicked());
      pin(s, ids);
      const k = [1, 5, 9, 13].indexOf(t);
      if (k >= 0) s.run.kill(ids[k]!);
    });

    // Assert: cada morte treme a câmera mais que a anterior (elite < raro < chefe).
    expect(errors).toEqual([]);
    const shook = (from: number, to: number) => trauma[to]! - trauma[from]!;
    expect(shook(5, 9)).toBeGreaterThan(0);
    expect(shook(9, 13)).toBeGreaterThan(shook(5, 9));
    expect(shook(13, 16)).toBeGreaterThan(shook(9, 13));
  });

  it('auras de elite, raro, chefe e Conjurador, e as estrelas do atordoado girando acima da cabeça', async () => {
    // Arrange
    const s = await stage('z2');
    const ids = [['skeleton', 'elite'], ['skeleton', 'rare'], ['conjurer', 'elite'], ['frost_lady', 'boss']].map(([kind, tier], k) =>
      foe(s.run, kind!, tier as MonsterTier, -3 + k * 2.4, 1.4));
    const hold = (): void => { for (const i of ids) s.run.mon.stun[i] = 50; };

    // Act: todos atordoados e presos; capturas em pontos diferentes da volta das estrelas
    await play(s, 'aura-atordoado', 9, [2, 4, 8], () => { pin(s, ids); hold(); });

    // Assert
    expect(errors).toEqual([]);
  });

  it('subida de nível: coluna de luz e brilho na heroína', async () => {
    // Arrange
    const s = await stage('z2');

    // Act
    await play(s, 'peso-nivel', 8, [1, 2, 3, 5], (t) => { if (t === 1) s.run.pushFx({ t: 'level', level: 31 }); });

    // Assert
    expect(errors).toEqual([]);
  });

  it('subida de nível: "+1" sobre a cabeça, e "+2" quando sobem dois de uma vez', async () => {
    // Arrange
    const s = await stage('z2');
    const said = vi.spyOn(arena as unknown as { number: (text: string) => unknown }, 'number');
    const levelUp = (n: number) => { s.g.char!.level += n; s.run.pushFx({ t: 'level', level: s.g.char!.level }); };

    // Act
    await play(s, 'peso-nivel-mais', 6, [], (t) => { if (t === 1) levelUp(1); if (t === 4) levelUp(2); });

    // Assert
    expect(said.mock.calls.map((c) => c[0]).filter((t) => /^(\+\d$|NV)/.test(String(t)))).toEqual(['+1', '+2']);
  });

  it('drops por raridade, com "melhor que o equipado"', async () => {
    // Arrange
    const s = await stage('z2');
    const at = (dx: number) => ({ x: s.run.hero.x + dx, y: s.run.hero.y + 0.6 });

    // Act
    await play(s, 'peso-drops', 12, [1, 3, 5, 6, 8], (t) => {
      if (t === 0) s.run.pushFx({ t: 'drop', ...at(-2), r: 0, label: 'item', better: false });
      if (t === 2) s.run.pushFx({ t: 'drop', ...at(1.5), r: 1, label: 'item', better: true });
      if (t === 4) s.run.pushFx({ t: 'drop', ...at(3.5), r: 2, label: 'item', better: true });
    });

    // Assert
    expect(errors).toEqual([]);
  });

  it('pico: Redemoinho no rank 10 numa horda que morre, com BLQ, ESQ e críticos (a heroína continua achável)', async () => {
    // Arrange
    const s = await stage('z2');
    const whirl = resolveSkill(skillDef('whirlwind'), 10, [], {});
    s.run.stats.critChance = 30;
    const refill = () => {
      let alive = 0;
      for (let i = 0; i < s.run.mon.n; i++) if (s.run.mon.alive[i]) alive++;
      for (let k = alive; k < 28; k++) {
        const a = (k / 28) * Math.PI * 2 + alive;
        const r = 0.8 + (k % 4) * 0.7;
        const i = s.run.mon.spawn(['skeleton', 'knight', 'wraith'][k % 3]!, k % 9 === 0 ? 'elite' : 'normal', s.run.level,
          s.run.hero.x + Math.cos(a) * r, s.run.hero.y + Math.sin(a) * r * 0.7, 300 + k, []);
        if (i >= 0) { s.run.mon.maxHp[i] = 40; s.run.mon.hp[i] = 40; }
      }
    };

    // Act
    await play(s, 'pico', 14, [3, 6, 9, 12], (t) => {
      s.run.hero.x = 7; s.run.hero.y = 6.5;
      refill();
      const target = s.run.mon.alive.findIndex((a) => a === 1);
      if (t % 6 === 0) s.run.cast(1, whirl, target);
      const h = s.run.hero;
      s.run.pushFx({ t: 'miss', x: h.x, y: h.y, kind: t % 2 ? 'block' : 'evade' });
      s.run.pushFx({ t: 'miss', x: h.x + 0.1, y: h.y, kind: 'block' });
    });

    // Assert
    expect(errors).toEqual([]);
  });
});

describe('vitrine das reações em cadeia (gatilhos da frente de combate)', () => {
  it('gatilhos de verdade (onda do Redemoinho, estilhaços, brasas), raio, lâmina errante e fim de cadeia desenham sem erro e com teto', async () => {
    // Arrange: Golpe Cortante com as Insígnias de estilhaço no crítico e brasas no abate; Redemoinho no rank 10 (onda por abate).
    const s = await stage('z2');
    const c = s.g.char!;
    c.tree.cleave = 10;
    c.tree.whirlwind = 10;
    const cleave = resolveSkill(skillDef('cleave'), 10, ['shatter', 'embers'], {});
    const whirl = resolveSkill(skillDef('whirlwind'), 10, [], {});
    s.run.skills[0] = cleave;
    s.run.skills[1] = whirl;
    s.run.trig.setTriggers(resolveTriggers(c, [cleave, whirl]));
    s.run.stats.critChance = 60;
    const refill = () => {
      let alive = 0;
      for (let i = 0; i < s.run.mon.n; i++) if (s.run.mon.alive[i]) alive++;
      for (let k = alive; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2 + alive;
        const i = s.run.mon.spawn('skeleton', 'normal', s.run.level, s.run.hero.x + Math.cos(a) * (1 + (k % 3) * 0.8),
          s.run.hero.y + Math.sin(a) * (0.8 + (k % 3) * 0.6), 400 + k, []);
        if (i >= 0) { s.run.mon.maxHp[i] = 25; s.run.mon.hp[i] = 25; }
      }
    };
    let drawnMax = 0;
    let labels = 0;

    // Act
    await play(s, 'cadeia', 14, [2, 4, 6, 7, 9, 12], (t) => {
      s.run.hero.x = 7; s.run.hero.y = 6.5;
      refill();
      const target = s.run.mon.alive.findIndex((a) => a === 1);
      if (t % 5 === 0) s.run.cast(1, whirl, target);
      else s.run.cast(0, cleave, target);
      if (t === 3) s.run.summons.push({ x: 5, y: 5.5, kind: 0, t: 6, max: 6, cd: 0, trig: 'vitrine', def: DATA.triggers.summons[0]!,
        org: { depth: 1, coef: 0.5, chain: 0, rootSkill: 'cleave', addAilment: undefined, by: 'u:vitrine' } });
      if (t === 6) {
        const pts = [s.run.hero.x + 1, s.run.hero.y, s.run.hero.x + 2.5, s.run.hero.y - 1.2, s.run.hero.x + 3.8, s.run.hero.y + 0.4];
        s.run.pushFx({ t: 'trig', e: 'arc', x: pts[0]!, y: pts[1]!, r: 2.5, d: 2, el: 'light', pts });
        s.run.pushFx({ t: 'chain', x: s.run.hero.x + 3.8, y: s.run.hero.y + 0.4, n: 5 });
        // 40 ondas no mesmo frame: as coladas viram uma (agrupadas) e a arena desenha no máximo 24; o resto só soma número.
        // Espalhadas pela horda (posições fixas, profundidades 0 a 3), como num pico de verdade.
        for (let k = 0; k < 40; k++) {
          const a = k * 2.399;
          const r = 1.2 + (k % 7) * 0.55;
          s.run.pushFx({ t: 'trig', e: k % 3 ? 'shockwave' : 'explode', x: s.run.hero.x + Math.cos(a) * r * 1.4, y: s.run.hero.y + Math.sin(a) * r * 0.8, r: 1.1, d: k % 4, el: 'phys' });
        }
      }
      const info = arena.debugInfo();
      drawnMax = Math.max(drawnMax, info.trigDrawn ?? 0);
      labels = Math.max(labels, info.chainLabels ?? 0);
    });

    // Assert
    expect(errors).toEqual([]);
    expect(drawnMax).toBeLessThanOrEqual(24);
    expect(drawnMax).toBeGreaterThanOrEqual(12);
    expect(labels).toBeGreaterThan(0);
  });
});

describe('vitrine do estouro em massa (pilar: a build explode a tela)', () => {
  it('estouros de 6, 14 e 40 mortes no mesmo tick: leve, médio ou completo pela própria build, com "×N" e onda', async () => {
    // Arrange: grupos de monstros frágeis em volta da heroína, mortos de uma vez em ticks diferentes.
    const s = await stage('z2');
    s.run.stats.critChance = 0;
    const group = (n: number) => Array.from({ length: n }, (_, k) => {
      const a = (k / n) * Math.PI * 2;
      const r = 1.4 + (k % 3) * 0.9;
      return foe(s.run, 'skeleton', 'normal', Math.cos(a) * r * 1.3, Math.sin(a) * r * 0.8);
    });
    const before = arena.debugInfo();
    const waves = [group(6)];

    // Act
    await play(s, 'estouro', 16, [1, 2, 6, 7, 12, 13], (t) => {
      s.run.hero.x = 7; s.run.hero.y = 6.5;
      if (t === 5) waves.push(group(14));
      if (t === 10) waves.push(group(40));
      const k = [1, 6, 12].indexOf(t);
      if (k >= 0) for (const i of waves[k] ?? []) s.run.kill(i);
    });

    // Assert: o estouro de 40 recebe o tratamento completo (com o histórico da vitrine, é o maior que ela viu).
    expect(errors).toEqual([]);
    expect(arena.debugInfo().burstFull ?? 0).toBeGreaterThan(before.burstFull ?? 0);
  });

  it('aba escondida: efeitos e corpos ficam no teto e as mortes guardadas estouram uma vez na volta', async () => {
    // Arrange
    const s = await stage('z2');
    const hidden = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden');
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    const fullBefore = arena.debugInfo().burstFull ?? 0;
    let peakFx = 0;
    let peakCorpses = 0;

    // Act: 40 frames com 25 mortes cada, sem o navegador desenhar entre eles (como com a aba escondida).
    try {
      for (let t = 0; t < 40; t++) {
        for (let k = 0; k < 25; k++) {
          const i = foe(s.run, 'skeleton', 'normal', ((k % 5) - 2) * 1.2, (Math.floor(k / 5) - 2) * 0.9);
          s.run.kill(i);
        }
        s.g.tick();
        feed(s.g);
        const info = arena.debugInfo();
        peakFx = Math.max(peakFx, info.effects ?? 0);
        peakCorpses = Math.max(peakCorpses, info.corpses ?? 0);
      }
    } finally {
      if (hidden) Object.defineProperty(document, 'hidden', hidden);
      else delete (document as { hidden?: boolean }).hidden;
    }
    s.g.tick();
    feed(s.g);
    await wait(150);
    await page.screenshot({ path: `${OUT}/estouro-volta.png`, element: host });

    // Assert
    expect(errors).toEqual([]);
    expect(peakFx).toBeLessThanOrEqual(MAX_EFFECTS);
    expect(peakCorpses).toBeLessThanOrEqual(MAX_CORPSES);
    expect(arena.debugInfo().burstFull ?? 0).toBe(fullBefore + 1);
  });

  it('Abrasado: luz em espiral, explosão de brasa e facho acima do Primoroso', async () => {
    // Arrange
    const s = await stage('z2');
    const at = (dx: number) => ({ x: s.run.hero.x + dx, y: s.run.hero.y + 0.6 });

    // Act
    await play(s, 'abrasado', 16, [1, 4, 7, 9, 12], (t) => {
      if (t === 0) s.run.pushFx({ t: 'drop', ...at(-2.5), r: 2, label: 'item', better: false });
      if (t === 3) s.run.pushFx({ t: 'drop', ...at(2.5), r: 3, label: 'item', better: true });
    });

    // Assert
    expect(errors).toEqual([]);
  });

  it('doenças na heroína (queimando, sangrando, gelada, congelada, chocada) desenham sem erro', async () => {
    // Arrange
    const s = await stage('z2');
    foe(s.run, 'skeleton', 'normal', 1.3, 0);

    // Act
    await play(s, 'doencas-heroina', 15, [1, 4, 7, 10, 13], (t) => {
      const id = ['ail_ignite', 'ail_bleed', 'ail_chill', 'ail_freeze', 'ail_shock'][Math.floor(t / 3)];
      if (t % 3 === 0 && id) s.run.addBuff(id, {}, 0.3);
    });

    // Assert
    expect(errors).toEqual([]);
  });
});

describe('vitrine dos números sobre o chão', () => {
  it.each([{ zone: 'z1' }, { zone: 'z2' }, { zone: 'z4' }])('números de cada tipo, crítico, dano recebido e cadeia legíveis no chão de $zone', async ({ zone }) => {
    // Arrange: uma fileira de números de cada tipo, na luz e no escuro da sala.
    const s = await stage(zone);
    const kinds = ['phys', 'fire', 'cold', 'light'] as const;
    const row = (y: number, t: number) => {
      kinds.forEach((dt, k) => s.run.pushFx({ t: 'hit', x: 2 + k * 2.2, y, v: 123 + t, crit: false, dt, who: 'm' }));
      s.run.pushFx({ t: 'hit', x: 11, y, v: 456, crit: true, dt: 'phys', who: 'm' });
      s.run.pushFx({ t: 'hit', x: 13.5, y, v: 78, crit: false, dt: 'phys', who: 'h' });
      for (const depth of [1, 2, 3]) s.run.pushFx({ t: 'hit', x: 13.5 + depth * 1.6, y, v: 90 + depth, crit: false, dt: 'phys', who: 'm', d: depth } as FrameFx);
    };

    // Act
    await play(s, `numeros-${zone}`, 4, [1], (t) => { if (t === 0) { row(3, t); row(6.5, t); row(10, t); } });

    // Assert
    expect(errors).toEqual([]);
  });
});

describe('vitrine de estados', () => {
  it('doenças (sangramento, queimadura, frio, choque, congelado) desenham sem erro', async () => {
    // Arrange
    const s = await stage('z2');
    const m = s.run.mon;
    const ids = [-2, -1, 0, 1, 2].map((dy) => foe(s.run, 'skeleton', 'normal', 3, dy * 1.3));
    const keep = () => {
      pin(s, ids);
      const [bleed, burn, chill, shock, freeze] = ids as [number, number, number, number, number];
      m.bleedT[bleed] = 3; m.bleedStacks[bleed] = 3;
      m.burnT[burn] = 3; m.burnDps[burn] = 1;
      m.chillStacks[chill] = 3;
      m.shockStacks[shock] = 3; m.shockT[shock] = 3;
      m.freezeT[freeze] = 3;
    };

    // Act
    await play(s, 'estado-doencas', 14, [4, 8, 12], keep);

    // Assert
    expect(errors).toEqual([]);
  });

  it('aura ligada (Pele de Ferro) desenha o aro nos pés da heroína sem erro', async () => {
    // Arrange
    const s = await stage('z2');
    const c = s.g.char!;
    c.tree.ironskin = 10;
    c.loadout[2] = 'ironskin';
    s.run.setStats(s.g.stats(), loadoutSkills(c), c.ai);
    const ids = [foe(s.run, 'skeleton', 'normal', 1.2, 0)];

    // Act
    await play(s, 'estado-aura', 30, [2, 10, 20, 29], () => pin(s, ids));

    // Assert
    expect(errors).toEqual([]);
  });

  it('raros com cada afixo desenham sem erro', async () => {
    // Arrange
    const s = await stage('z2');
    const ids = DATA.monsters.rareMods.map((r, k) => {
      const i = s.run.mon.spawn('skeleton', 'rare', s.run.level, s.run.hero.x + 3.5, s.run.hero.y - 2.4 + k * 1.6, 90 + k, [r.id]);
      tough(s.run, i);
      return i;
    });

    // Act
    await play(s, 'estado-raros', 14, [3, 7, 11], () => pin(s, ids));

    // Assert
    expect(errors).toEqual([]);
  });

  it('baú selado: guardas, abrir e moedas desenham sem erro', async () => {
    // Arrange
    const s = await stage('z1');
    const coffer = new CofferEvent(7, 2);
    s.run.events.push(coffer);
    const spot = coffer.attractPoint(s.run)!;
    s.run.hero.x = spot.x - 0.5; s.run.hero.y = spot.y;
    const killGuards = (t: number) => {
      if (t !== 6) return;
      for (let i = 0; i < s.run.mon.n; i++) if (s.run.mon.event[i] !== EV_NONE) s.run.mon.alive[i] = 0;
    };

    // Act
    await play(s, 'estado-bau', 16, [2, 7, 8, 9, 11, 14], killGuards);

    // Assert
    expect(errors).toEqual([]);
  });

  it('Mercador Errante: luz dourada e moedas ao aparecer, a figura dele com a lanterna, e o aceno quando o herói chega', async () => {
    // Arrange: o Errante na sala atual; o herói longe, depois ao lado dele
    const s = await stage('z1');
    const m = new MerchantEvent(13, s.run.plan.rooms.length, s.g.s.era.id, s.run.roomIndex);
    m.onMapStart(s.run);
    s.run.events.push(m);
    const spot = m.attractPoint(s.run)!;
    const walk = (t: number) => {
      if (t === 0) m.onRoomStart(s.run, s.run.roomIndex);
      // Ao lado dele, dentro da distância de encontro (1,8 casa), como no jogo: o herói para antes de chegar à figura.
      if (t === 8) { s.run.hero.x = spot.x + 1.5; s.run.hero.y = spot.y; }
    };

    // Act
    await play(s, 'mercador-errante', 14, [0, 1, 3, 6, 9, 12], walk);

    // Assert
    expect(errors).toEqual([]);
    expect(m.met).toBe(true);
  });
});

// Helpers

const rooms = new RoomSender();

interface Stage { g: Game; run: MapRun }

/** Jogo novo na zona pedida (num Círculo, se `circle` > 0), já na primeira sala, sem monstros (a cena cria os dela). */
async function stage(zone: string, circle = 0): Promise<Stage> {
  const g = new Game(newGameState(5));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const c = g.char!;
  c.level = 30;
  c.progress.cleared = ['z1', 'z2', 'z3', 'z4'];
  if (circle > 0) c.progress.circles = true;
  c.mapChoice = { zone, circle };
  // O Covil da Ruptura não é escolhido no mapa: entra pelo Coração (pendingLair), como no jogo.
  if (zone === DATA.zones.ruptureBoss.id) g.s.pendingLair = true;
  g.tick();
  const run = g.run!;
  run.mon.clear();
  pinned.clear();
  run.hero.x = 7; run.hero.y = 6.5;
  feed(g);
  await wait(1800); // arte da zona e transição da sala
  return { g, run };
}

/** Monstro da cena, perto da heroína, com vida de sobra para não morrer no meio. */
function foe(run: MapRun, kind: string, tier: MonsterTier, dx: number, dy: number): number {
  const i = run.mon.spawn(kind, tier, run.level, run.hero.x + dx, run.hero.y + dy, 50 + run.mon.n, []);
  tough(run, i);
  return i;
}

/** Prende a heroína e os monstros no lugar (cenas de estado: dá para ver cada um, sem embolar). */
const pinned = new Map<number, [number, number]>();
function pin(s: Stage, ids: number[]): void {
  s.run.hero.x = 7; s.run.hero.y = 6.5;
  for (const i of ids) {
    const at = pinned.get(i) ?? [s.run.mon.x[i]!, s.run.mon.y[i]!];
    pinned.set(i, at);
    s.run.mon.x[i] = at[0]; s.run.mon.y[i] = at[1];
  }
}

function tough(run: MapRun, i: number): void {
  run.mon.maxHp[i] = 1e9;
  run.mon.hp[i] = 1e9;
}

/** Roda a cena: um tick por quadro (100 ms reais, como no jogo) e captura nos quadros pedidos. */
async function play(s: Stage, name: string, ticks: number, shots: number[], each?: (t: number) => void): Promise<void> {
  for (let t = 0; t < ticks; t++) {
    each?.(t);
    s.run.hero.hp = s.run.stats.life; // a heroína não morre na vitrine
    s.g.tick();
    feed(s.g);
    await wait(100);
    if (shots.includes(t)) await page.screenshot({ path: `${OUT}/${name}-${String(t).padStart(2, '0')}.png`, element: host });
  }
}

function feed(g: Game): void {
  const f = buildFrame(g);
  if (!f) return;
  // A chave da sala é "semente:sala" e o jogo novo de cada cena tem a mesma semente: sem a zona na chave, a arena
  // achava que era a mesma sala e não trocava o chão ao mudar de zona.
  f.roomKey = `${f.roomKey}:${f.map.zone}`;
  rooms.attach(f, () => roomView(g));
  arena.onFrame(f);
}

/** Trauma somado pela arena desde o começo (cresce a cada tremida). */
function kicked(): number {
  return arena.debugInfo().kicked ?? 0;
}

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
