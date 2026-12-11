import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { Arena } from '../../src/render/arena';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { resolveVariants } from '../../src/sim/map';
import { Rng } from '../../src/sim/rng';
import { buildFrame, roomView } from '../../src/sim/snapshot';
import { RoomSender } from '../../src/worker/roomSender';

/**
 * Vitrine das salas (proposta de salas, F6): antes e depois, uma captura por tipo de sala, para a coordenação revisar.
 * Antes: os desenhos fixos de antes das peças variáveis. Depois: peças sorteadas, peça marcante, cofre na câmara, nicho
 * do altar, emboscada (portas fechadas e baú), elite marcado, tesouro do chefe e o tom de dois Círculos.
 * Capturas em art/raw/salas-vitrine (fora do git); o teste falha se a arena der erro.
 *   npm run test:browser -- salas
 */

const OUT = '../../art/raw/salas-vitrine';
const errors: string[] = [];
let arena: Arena;
let host: HTMLDivElement;
const rooms = new RoomSender();
const originalError = console.error.bind(console);
const onError = (e: ErrorEvent) => errors.push(e.message);
const SP = DATA.events.special;
const saved = { coffer: DATA.events.coffer.chance, shrine: DATA.events.shrine.chance, ambush: SP.ambush.chance, treasure: SP.treasure.chance, swarm: SP.swarm.chance };

/** Desenhos de antes das peças variáveis (rooms.json no master de 2026-12-10, antes da parte 1 das salas). */
const BEFORE: Record<string, string[]> = {
  ring: [
    '####################', '#wwtwwwwbwwbwwwwtww#', '#..................#', '#.......p..p.......#', '#.....p......p.....#',
    'E.......r..r.......D', 'E.......r..r.......D', '#.....p......p.....#', '#.......p..p.......#', '#..k............k..#',
    '#..................#', '####################',
  ],
  hall_carpet: [
    '####################', '#wwtwwwbwwwwbwwwtww#', '#..................#', '#..p....cccc....p..#', '#.......cccc.......#',
    'E.......cccc.......D', 'E.......cccc.......D', '#.......cccc.......#', '#..p....cccc....p..#', '#..................#',
    '#.k..............k.#', '####################',
  ],
};

beforeAll(async () => {
  await page.viewport(960, 560);
  host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:0;top:0;width:960px;height:540px;background:#000';
  document.body.append(host);
  console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); originalError(...a); };
  addEventListener('error', onError);
  arena = await Arena.create(host, { reduceFx: () => false, damageNumbers: () => 'all', testMode: false });
});

beforeEach(() => { errors.length = 0; });

afterAll(() => {
  DATA.events.coffer.chance = saved.coffer;
  DATA.events.shrine.chance = saved.shrine;
  SP.ambush.chance = saved.ambush;
  SP.treasure.chance = saved.treasure;
  SP.swarm.chance = saved.swarm;
  arena.destroy();
  console.error = originalError;
  removeEventListener('error', onError);
  host.remove();
});

describe('vitrine das salas: antes e depois', () => {
  it.each([['z1', 'ring'], ['z2', 'hall_carpet']] as const)('%s, desenho %s: antes e com três sorteios de peças', async (zone, prefab) => {
    // Arrange
    const g = game(zone, 0, 7);

    // Act: o desenho de antes e o mesmo desenho com peças sorteadas
    await shot(g, `antes-${zone}-${prefab}`, BEFORE[prefab]!);
    for (const seed of [1, 2, 3]) await shot(g, `depois-${zone}-${prefab}-sorteio${seed}`, resolveVariants(DATA.rooms.prefabs[prefab]!, new Rng(seed)));

    // Assert
    expect(errors).toEqual([]);
  });

  it('peça marcante e tom dos Círculos III e IX', async () => {
    // Arrange / Act: a sala da peça marcante do mapa, e a 1ª sala de dois Círculos
    for (const [zone, circle] of [['z1', 0], ['z2', 0], ['z1', 3], ['z2', 9]] as const) {
      const g = game(zone, circle, 11);
      const mark = g.run!.plan.rooms.findIndex((r) => r.tiles.join('').includes('o'));
      const tiles = g.run!.plan.rooms[Math.max(0, mark)]!.tiles;
      await shot(g, `depois-marcante-${zone}-circulo${circle}`, tiles);
    }

    // Assert
    expect(errors).toEqual([]);
  });

  it('mapa do Salão com todas as salas especiais: cofre, nicho, emboscada, elite marcado e tesouro do chefe', async () => {
    // Arrange: todas as chances em 1 e a heroína presa (o objetivo do mapa traz o elite marcado)
    DATA.events.coffer.chance = 1;
    DATA.events.shrine.chance = 1;
    SP.ambush.chance = 1;
    SP.treasure.chance = 1;
    SP.swarm.chance = 0;
    const g = new Game(newGameState(23), { zoneLimit: 2 });
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.apply({ type: 'skipOnboarding' });
    g.apply({ type: 'setAutoMode', mode: 'repeat' });
    const c = g.char!;
    c.level = 30;
    c.progress.cleared.push('z1');
    c.progress.zoneMaps.z2 = 10;
    c.mapChoice = { zone: 'z2', circle: 0 };
    c.goals.stuck = DATA.events.goals.afterMaps;

    // Act: joga o mapa com os monstros caindo rápido e captura cada sala ao entrar e os momentos de cada evento
    g.tick();
    const seen = new Set<string>();
    for (let t = 0; t < 6000 && g.run; t++) {
      const run = g.run;
      const m = run.mon;
      for (let i = 0; i < m.n; i++) if (m.alive[i]) { m.dmg[i] = 0; if (t % 3 === 0) m.hp[i] = Math.min(m.hp[i]!, 1); }
      run.hero.hp = run.stats.life;
      g.tick();
      const f = feed(g);
      if (!f || !g.run) break;
      const room = g.run.plan.rooms[g.run.roomIndex]!;
      const states = f.events.map((e) => `${e.id}-${e.state}`);
      for (const key of [`sala${g.run.roomIndex}-${room.prefab}`, ...states.map((s) => `sala${g.run!.roomIndex}-${s}`)]) {
        if (seen.has(key)) continue;
        seen.add(key);
        // As mortes juntas da vitrine deixam a animação de morte na tela por quase 1 s: espera para a captura ler a sala.
        await wait(1100);
        await page.screenshot({ path: `${OUT}/depois-mapa-${key}.png`, element: host });
      }
    }

    // Assert
    expect(errors).toEqual([]);
    expect([...seen].some((k) => k.includes('ambush-sealed'))).toBe(true);
    expect([...seen].some((k) => k.includes('treasure-chest'))).toBe(true);
  });

  it.each([[1440, 810], [360, 420]])('sala de enxame em %i px: conjuração, crias nascendo e estouro em massa', async (w, h) => {
    // Arrange: só o enxame e a heroína imortal
    DATA.events.coffer.chance = 0;
    DATA.events.shrine.chance = 0;
    SP.ambush.chance = 0;
    SP.treasure.chance = 0;
    SP.swarm.chance = 1;
    await page.viewport(w, h + 20);
    host.style.width = `${w}px`;
    host.style.height = `${h}px`;
    const g = new Game(newGameState(31), { zoneLimit: 2 });
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.apply({ type: 'skipOnboarding' });
    g.apply({ type: 'setAutoMode', mode: 'repeat' });
    const c = g.char!;
    c.level = 30;
    c.progress.cleared.push('z1');
    c.progress.zoneMaps.z2 = 10;
    c.mapChoice = { zone: 'z2', circle: 0 };
    g.tick();
    const shot = (name: string) => page.screenshot({ path: `${OUT}/enxame-${w}-${name}.png`, element: host });

    // Act: joga até a sala do enxame; lá as crias não caem até o 3º momento, em que ficam com 1 de vida e o próximo
    // golpe em área derruba todas as que alcançar
    let step: 'conjura' | 'crias' | 'estouro' | 'fim' = 'conjura';
    let burstSize = 0;
    let since = 0;
    for (let t = 0; t < 8000 && g.run && step !== 'fim'; t++) {
      const run = g.run;
      const inside = run.events.some((e) => e.id === 'swarm' && e.room === run.roomIndex);
      const m = run.mon;
      for (let i = 0; i < m.n; i++) {
        if (!m.alive[i]) continue;
        m.dmg[i] = 0;
        if (!inside) m.hp[i] = 0.1;
        else if (step !== 'estouro' || m.tier[i] === 1) m.hp[i] = m.maxHp[i]!;
        else m.hp[i] = Math.min(m.hp[i]!, 1);
      }
      run.hero.hp = run.stats.life;
      g.tick();
      const f = feed(g);
      if (!f) break;
      if (!inside) continue;
      since++;
      await new Promise(requestAnimationFrame);
      if (step === 'conjura' && f.fx.some((e) => e.t === 'conjure')) {
        await wait(250);
        await shot('1-conjura');
        step = 'crias';
      } else if (step === 'crias' && f.fx.some((e) => e.t === 'brood')) {
        await wait(150);
        await shot('2-crias');
        step = 'estouro';
        since = 0;
      } else if (step === 'estouro') {
        const dead = f.fx.filter((e) => e.t === 'die').length;
        if (dead >= 8 || since > 900) {
          burstSize = dead;
          await wait(180);
          await shot('3-estouro');
          step = 'fim';
        }
      }
    }
    await page.viewport(960, 560);
    host.style.width = '960px';
    host.style.height = '540px';

    // Assert
    expect(errors).toEqual([]);
    expect(step).toBe('fim');
    expect(burstSize).toBeGreaterThanOrEqual(8);
  });
});

// Helpers

function game(zone: string, circle: number, seed: number): Game {
  const g = new Game(newGameState(seed), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const c = g.char!;
  c.level = 30;
  c.progress.cleared.push('z1', 'z2');
  c.progress.circles = circle > 0;
  c.mapChoice = { zone, circle };
  g.tick();
  g.run!.mon.clear();
  return g;
}

let scene = 0;
/** Mostra a sala com os desenhos dados (troca os da sala atual) e captura. */
async function shot(g: Game, name: string, tiles: string[]): Promise<void> {
  const run = g.run!;
  run.plan.rooms[run.roomIndex]!.tiles = tiles;
  run.mon.clear();
  run.hero.x = 3; run.hero.y = 6;
  scene++;
  feed(g, `cena${scene}`);
  await wait(900);
  await page.screenshot({ path: `${OUT}/${name}.png`, element: host });
}

function feed(g: Game, key?: string): ReturnType<typeof buildFrame> {
  const f = buildFrame(g);
  if (!f) return null;
  f.roomKey = key ?? `${f.roomKey}:${f.map.zone}:${f.map.circle}`;
  rooms.attach(f, () => roomView(g));
  arena.onFrame(f);
  return f;
}

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
