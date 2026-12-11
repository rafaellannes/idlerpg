import { afterEach, describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { buildMapPlan, contentFor } from '../../src/sim/map';
import { rollEvents } from '../../src/sim/events';
import { AmbushEvent } from '../../src/sim/events/ambush';
import { CofferEvent } from '../../src/sim/events/coffer';
import { ShrineEvent } from '../../src/sim/events/shrine';

/**
 * Salas especiais anunciadas (proposta de salas, 3.2; decisão do usuário: entram na Fase 1, emboscada com portas que
 * fecham e o recuo normal por mortes): cofre na câmara com grade, altar no nicho, emboscada e tesouro do chefe.
 */
const SP = DATA.events.special;
const saved = { ambush: SP.ambush.chance, treasure: SP.treasure.chance };
afterEach(() => {
  SP.ambush.chance = saved.ambush;
  SP.treasure.chance = saved.treasure;
});

describe('CofferEvent com o plano do mapa', () => {
  it('deve pôr o cofre no ponto da câmara do desenho do cofre, guardada por elites', async () => {
    await fc.assert(fc.property(fc.integer(), (seed) => {
      // Arrange
      const plan = buildMapPlan(contentFor('z2', 0, 0, 1), seed);

      // Act
      const ev = new CofferEvent(seed, plan.rooms.length, plan);

      // Assert
      const room = plan.rooms[ev.room]!;
      if (room.boss) return;
      expect(room.prefab).toBe(SP.vaultPrefab);
      const v = view(ev, ev.room);
      expect(room.tiles[Math.floor(v.y)]?.[Math.floor(v.x)] ?? room.tiles[Math.floor(v.y - 0.4)]![Math.floor(v.x)]).toMatch(/[v.]/);
      expect(room.packs.some((p) => p.tier === 'elite' && p.count === SP.vaultKeepers)).toBe(true);
    }));
  });

  it('não deve pôr guardiões elite nos mapas de aprendizado', () => {
    // Arrange
    const plan = buildMapPlan(contentFor('z1', 0, 0, 1), 5, true, true);

    // Act
    const ev = new CofferEvent(5, plan.rooms.length, plan);

    // Assert
    expect(plan.rooms[ev.room]!.packs.some((p) => p.tier === 'elite')).toBe(false);
  });
});

describe('CofferEvent na câmara: guardiões no lugar dos guardas', () => {
  it('deve abrir o cofre sem chamar guardas quando a câmara já tem guardiões', () => {
    // Arrange
    const plan = buildMapPlan(contentFor('z2', 0, 0, 1), 12);
    const ev = new CofferEvent(12, plan.rooms.length, plan);
    const spawned: string[] = [];
    const run = {
      roomIndex: ev.room, hero: { x: 0, y: 0 }, mon: { n: 0, alive: [], event: [] },
      spawnMonster: (kind: string) => { spawned.push(kind); return 0; },
      pushFx: () => undefined, dropFromEvent: () => undefined,
    };
    const v = view(ev, ev.room);
    run.hero.x = v.x;
    run.hero.y = v.y;

    // Act
    ev.onTick(run as never);
    ev.onTick(run as never);

    // Assert
    expect(spawned).toEqual([]);
    expect(ev.goalDone()).toBe(true);
  });
});

describe('ShrineEvent com o plano do mapa', () => {
  it('deve pôr o santuário no nicho, junto da muralha do fundo', () => {
    // Arrange
    const plan = buildMapPlan(contentFor('z2', 0, 0, 1), 9);

    // Act
    const ev = new ShrineEvent(9, plan.rooms.length, plan);

    // Assert
    expect(plan.rooms[ev.room]!.prefab).toBe(SP.nichePrefab);
    expect(view(ev, ev.room).y).toBeLessThan(4);
  });
});

describe('AmbushEvent', () => {
  it('deve montar as ondas da emboscada, cada uma com um elite, numa sala comum livre', async () => {
    await fc.assert(fc.property(fc.integer(), (seed) => {
      // Arrange
      const plan = buildMapPlan(contentFor('z2', 3, 0, 1), seed);

      // Act
      const ev = AmbushEvent.create(seed, plan, new Set([0]))!;

      // Assert
      const room = plan.rooms[ev.room]!;
      expect(ev.room).not.toBe(0);
      expect(room.boss).toBe(false);
      expect(room.prefab).toBe(SP.ambush.prefab);
      expect(room.waves).toHaveLength(SP.ambush.waves);
      for (const w of room.waves) expect(w.filter((p) => p.tier === 'elite')).toHaveLength(1);
    }));
  });

  it('não deve achar sala quando todas as salas comuns já têm evento', () => {
    // Arrange
    const plan = buildMapPlan(contentFor('z2', 0, 0, 1), 3);
    const all = new Set(plan.rooms.map((_, i) => i));

    // Act
    const ev = AmbushEvent.create(3, plan, all);

    // Assert
    expect(ev).toBeNull();
  });
});

describe('rollEvents: salas especiais', () => {
  it('nunca deve sortear emboscada nem tesouro nos mapas de aprendizado, nem emboscada abaixo do nível de área mínimo', async () => {
    SP.ambush.chance = 1;
    SP.treasure.chance = 1;
    await fc.assert(fc.property(fc.integer(), (seed) => {
      // Arrange
      const gentle = buildMapPlan(contentFor('z1', 0, 0, 1), seed, true, true);
      const patio = buildMapPlan(contentFor('z1', 0, 0, 1), seed, true, false);

      // Act
      const a = rollEvents(gentle, () => 'enter', true, true).map((e) => e.id);
      const b = rollEvents(patio, () => 'enter', true, true).map((e) => e.id);

      // Assert
      expect(a).not.toContain('ambush');
      expect(a).not.toContain('treasure');
      expect(b).not.toContain('ambush');
    }));
  });

  it('deve pôr o tesouro na sala do chefe e a emboscada numa sala comum sem outro evento', async () => {
    SP.ambush.chance = 1;
    SP.treasure.chance = 1;
    await fc.assert(fc.property(fc.integer(), (seed) => {
      // Arrange
      const plan = buildMapPlan(contentFor('z2', 2, 0, 1), seed);

      // Act
      const evs = rollEvents(plan, () => 'enter', true, true);

      // Assert
      const boss = plan.rooms.findIndex((r) => r.boss);
      expect(evs.find((e) => e.id === 'treasure')?.room).toBe(boss);
      const ambush = evs.find((e) => e.id === 'ambush');
      if (!ambush) return;
      expect(ambush.room).not.toBe(boss);
      const others = evs.filter((e) => e.id !== 'ambush' && e.id !== 'treasure').map((e) => e.room);
      expect(others).not.toContain(ambush.room);
    }));
  });
});

describe('Game: salas especiais jogadas', () => {
  it('deve vencer a emboscada e o tesouro do chefe e contar os dois no resumo do mapa', () => {
    // Arrange: toda chance em 1 para os dois aparecerem
    SP.ambush.chance = 1;
    SP.treasure.chance = 1;
    const g = new Game(newGameState(21), { zoneLimit: 2 });
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.apply({ type: 'skipOnboarding' });
    g.apply({ type: 'setAutoMode', mode: 'repeat' });
    g.char!.progress.cleared.push('z1', 'z2');
    g.char!.progress.circles = true;
    g.char!.mapChoice = { zone: 'z2', circle: 1 };

    // Act
    const keys = new Set<string>();
    for (let m = 0; m < 3; m++) {
      finishMap(g);
      for (const r of g.lastReport?.rewards ?? []) keys.add(r.key);
    }

    // Assert
    expect(keys).toContain('event.ambush');
    expect(keys).toContain('event.treasure');
    expect(g.toasts.filter((x) => x.key === 'toast.ambush').length).toBeGreaterThanOrEqual(1);
  });
});

// Helpers

function view(ev: { view: (run: never) => { x: number; y: number } | null }, room: number): { x: number; y: number } {
  const v = ev.view({ roomIndex: room } as never);
  if (!v) throw new Error('sem vista');
  return v;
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
