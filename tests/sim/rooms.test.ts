import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { buildMapPlan, contentFor, resolveVariants, stampLandmark } from '../../src/sim/map';
import { roomView } from '../../src/sim/snapshot';
import { Rng } from '../../src/sim/rng';

/**
 * Salas que não se repetem (proposta de salas, 3.1; `docs/proposta-salas.md`): peças que variam dentro de cada desenho,
 * como os moldes do Spelunky. O usuário: "ficam todas muito iguais, principalmente quando não tem nível para avançar".
 */
const V = DATA.rooms.variants;
const VARIANT_CHARS = Object.keys(V);
const PREFABS = Object.entries(DATA.rooms.prefabs);
const prefabArb = fc.constantFrom(...PREFABS);

describe('resolveVariants', () => {
  it('deve trocar toda peça variável por um caractere da legenda', async () => {
    await fc.assert(fc.property(prefabArb, fc.integer(), ([, rows], seed) => {
      // Act
      const out = resolveVariants(rows, new Rng(seed));

      // Assert
      for (const ch of out.join('')) expect(DATA.rooms.legend[ch], ch).toBeDefined();
    }));
  });

  it('deve sortear uma vez por sala as peças de grupo (a fileira de velas aparece ou some inteira)', async () => {
    await fc.assert(fc.property(prefabArb, fc.integer(), ([, rows], seed) => {
      // Act
      const out = resolveVariants(rows, new Rng(seed));

      // Assert
      for (const ch of VARIANT_CHARS.filter((c) => !V[c]!.each)) {
        const got = new Set<string>();
        rows.forEach((row, y) => [...row].forEach((c, x) => { if (c === ch) got.add(out[y]![x]!); }));
        expect(got.size, ch).toBeLessThanOrEqual(1);
      }
    }));
  });

  it('não deve mexer nas casas fixas do desenho (muralha, portas, pilares e enfeites)', async () => {
    await fc.assert(fc.property(prefabArb, fc.integer(), ([, rows], seed) => {
      // Act
      const out = resolveVariants(rows, new Rng(seed));

      // Assert
      rows.forEach((row, y) => [...row].forEach((c, x) => { if (!V[c]) expect(out[y]![x]).toBe(c); }));
    }));
  });

  it('nunca deve deixar um pilar sorteado encostado em outro pilar (a heroína ficava presa no canto)', async () => {
    await fc.assert(fc.property(prefabArb, fc.integer(), ([, rows], seed) => {
      // Act
      const out = resolveVariants(rows, new Rng(seed));

      // Assert
      rows.forEach((row, y) => [...row].forEach((c, x) => {
        if (!V[c] || out[y]![x] !== 'p') return;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (dx || dy) expect(out[y + dy]?.[x + dx], `${x},${y}`).not.toBe('p');
        }
      }));
    }));
  });

  it('deve dar a mesma sala para a mesma semente', async () => {
    await fc.assert(fc.property(prefabArb, fc.integer(), ([, rows], seed) => {
      // Act / Assert
      expect(resolveVariants(rows, new Rng(seed))).toEqual(resolveVariants(rows, new Rng(seed)));
    }));
  });

  it('deve tirar várias salas diferentes de cada desenho com peças variáveis', () => {
    // Arrange
    const withVariants = PREFABS.filter(([, rows]) => rows.some((r) => [...r].some((c) => V[c])));

    // Act
    const counts = withVariants.map(([name, rows]) => [name, new Set(Array.from({ length: 60 }, (_, s) => resolveVariants(rows, new Rng(s)).join(''))).size] as const);

    // Assert
    expect(withVariants.length).toBeGreaterThanOrEqual(9);
    for (const [name, n] of counts) expect(n, name).toBeGreaterThanOrEqual(10);
  });
});

describe('desenhos de rooms.json', () => {
  it('todo desenho comum do Pátio e do Salão deve ter peça que muda a silhueta (pilares, entulho grande ou piso)', () => {
    // Arrange
    const names = new Set(['courtyard', 'hall'].flatMap((b) => DATA.rooms.biomes[b]!.rooms));

    // Act
    const without = [...names].filter((n) => !DATA.rooms.prefabs[n]!.some((r) => /[567]/.test(r)));

    // Assert
    expect(without).toEqual([]);
  });

  it('a busca de caminho deve ver que uma coluna inteira de pilares fecha a sala', () => {
    // Arrange
    const closed = DATA.rooms.prefabs.pillars!.map((r, y) => (y > 0 && y < 11 ? `${r.slice(0, 10)}p${r.slice(11)}` : r));

    // Act / Assert
    expect(reachesExit(closed)).toBe(false);
  });

  it('sempre deve haver caminho da entrada à saída, com qualquer sorteio de peças', async () => {
    await fc.assert(fc.property(prefabArb, fc.integer(), ([name, rows], seed) => {
      // Arrange
      const out = resolveVariants(rows, new Rng(seed));

      // Act / Assert
      expect(reachesExit(out), name).toBe(true);
    }));
  });


  it('não devem ter dois pilares fixos encostados nem peça variável na frente das portas', () => {
    for (const [name, rows] of PREFABS) {
      rows.forEach((row, y) => [...row].forEach((c, x) => {
        if (c === 'p') {
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            if (dx || dy) expect(rows[y + dy]?.[x + dx], `${name} ${x},${y}`).not.toBe('p');
          }
        }
        if (V[c] && (row[0] === 'E' || row[row.length - 1] === 'D')) expect(x > 2 && x < row.length - 3, `${name} ${x},${y}`).toBe(true);
      }));
    }
  });
});

describe('buildMapPlan com peças variáveis', () => {
  it('deve montar salas sem nenhuma peça variável por resolver', async () => {
    await fc.assert(fc.property(fc.integer(), fc.constantFrom('z1', 'z2'), (seed, zone) => {
      // Act
      const plan = buildMapPlan(contentFor(zone, 0, 0, 1), seed);

      // Assert
      for (const r of plan.rooms) for (const ch of r.tiles.join('')) expect(VARIANT_CHARS).not.toContain(ch);
    }));
  });
});

describe('stampLandmark', () => {
  it('deve pôr o carimbo perto do meio, fora das linhas das portas, sem cobrir pilar, vela nem muralha', async () => {
    await fc.assert(fc.property(prefabArb, fc.integer(), fc.constantFrom('courtyard', 'hall'), ([, rows], seed, biome) => {
      // Arrange
      const before = resolveVariants(rows, new Rng(seed));
      const stamp = DATA.rooms.biomes[biome]!.landmark!;

      // Act
      const after = stampLandmark(before, stamp);

      // Assert
      after.forEach((row, y) => [...row].forEach((c, x) => {
        const was = before[y]![x]!;
        if (c === was) return;
        expect(['.', 'x', 'g', 'c', 'r'], `${x},${y} era ${was}`).toContain(was);
        expect(row[0] === 'E' || row[row.length - 1] === 'D', `linha de porta ${y}`).toBe(false);
      }));
    }));
  });

  it('deve deixar a sala como está quando não há janela livre', () => {
    // Arrange
    const full = Array.from({ length: 12 }, () => '#pppppppppppppppppp#');

    // Act
    const out = stampLandmark(full, ['o']);

    // Assert
    expect(out).toEqual(full);
  });
});

describe('buildMapPlan: peça marcante', () => {
  it('deve pôr a peça marcante da zona em no máximo uma sala comum por mapa, nunca na do chefe', async () => {
    await fc.assert(fc.property(fc.integer(), fc.constantFrom('z1', 'z2'), fc.integer({ min: 0, max: 10 }), (seed, zone, circle) => {
      // Act
      const plan = buildMapPlan(contentFor(zone, circle, 0, 1), seed);

      // Assert
      const marked = plan.rooms.filter((r) => r.tiles.join('').includes('o'));
      expect(marked.length).toBeLessThanOrEqual(1);
      for (const r of marked) expect(r.boss).toBe(false);
    }));
  });

  it('deve pôr a peça marcante em quase todo mapa do Pátio e do Salão (a sala sem espaço passa para a próxima)', () => {
    // Act
    const maps = Array.from({ length: 200 }, (_, s) => buildMapPlan(contentFor(s % 2 ? 'z1' : 'z2', 0, 0, 1), s * 7919));

    // Assert
    const withMark = maps.filter((p) => p.rooms.some((r) => r.tiles.join('').includes('o'))).length;
    expect(withMark / maps.length).toBeGreaterThanOrEqual(0.95);
  });
});

describe('roomView: tom do Círculo', () => {
  it('deve dar a cada Círculo o seu tom de cinza por cima do bioma, e a campanha fica com o do bioma', () => {
    // Arrange
    const tint = (circle: number) => {
      const g = new Game(newGameState(4), { zoneLimit: 2 });
      g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
      g.char!.progress.cleared.push('z1', 'z2');
      g.char!.progress.circles = true;
      g.char!.mapChoice = { zone: 'z1', circle };
      g.tick();
      return roomView(g)!.atmosphere;
    };

    // Act
    const campaign = tint(0);
    const tints = DATA.zones.circles.map((c) => tint(c.n).ashTint);

    // Assert
    expect(campaign).toEqual(DATA.rooms.biomes.courtyard!.atmosphere);
    expect(new Set(tints).size).toBe(DATA.zones.circles.length);
  });
});

describe('Game com peças variáveis', () => {
  it('nunca deve deixar a heroína presa: os mapas do Pátio e do Salão terminam em qualquer semente', async () => {
    await fc.assert(fc.property(fc.integer({ min: 0, max: 1_000_000 }), fc.constantFrom('z1', 'z2'), (seed, zone) => {
      // Arrange
      const g = new Game(newGameState(seed), { zoneLimit: 2 });
      g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
      g.apply({ type: 'skipOnboarding' });
      g.apply({ type: 'setAutoMode', mode: 'repeat' });
      g.char!.mapChoice = { zone, circle: 0 };

      // Act
      const done = finishMaps(g, 3);

      // Assert
      expect(done).toBe(3);
    }), { numRuns: 15 });
  }, 60_000);
});

// Helpers

/** Joga `n` mapas com os monstros caindo num golpe e sem dano; devolve quantos terminaram antes do limite de passos. */
function finishMaps(g: Game, n: number): number {
  const start = g.char!.stats.maps;
  let guard = 0;
  while (g.char!.stats.maps - start < n && guard++ < n * 6000) {
    const m = g.run?.mon;
    if (m) for (let i = 0; i < m.n; i++) if (m.alive[i]) { m.hp[i] = Math.min(m.hp[i]!, 1); m.dmg[i] = 0; }
    if (g.run) g.run.hero.hp = g.run.stats.life;
    g.tick();
  }
  return g.char!.stats.maps - start;
}

/** Busca em largura da entrada (E) à saída (D) andando pelas casas; pilar, muralha e parede bloqueiam. */
function reachesExit(rows: readonly string[]): boolean {
  const blocked = new Set(['#', 'w', 't', 'b', 'p']);
  const start: [number, number][] = [];
  rows.forEach((r, y) => { if (r[0] === 'E') start.push([0, y]); });
  const seen = new Set(start.map(([x, y]) => `${x},${y}`));
  const queue = [...start];
  while (queue.length) {
    const [x, y] = queue.shift()!;
    if (rows[y]![x] === 'D') return true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx;
      const ny = y + dy;
      const ch = rows[ny]?.[nx];
      if (ch === undefined || blocked.has(ch) || seen.has(`${nx},${ny}`)) continue;
      seen.add(`${nx},${ny}`);
      queue.push([nx, ny]);
    }
  }
  return !rows.some((r) => r.includes('D')); // a sala do chefe não tem saída
}

