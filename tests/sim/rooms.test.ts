import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { buildMapPlan, clearSpot, contentFor, pushOutOf, resolveVariants, stampLandmark, steerAround } from '../../src/sim/map';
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

  it('a peça marcante deve ser obstáculo do tamanho do bioma (a heroína andava por cima e atrás do trono e do poço)', async () => {
    await fc.assert(fc.property(fc.integer(), fc.constantFrom(['z1', 'courtyard'], ['z2', 'hall']), (seed, [zone, biome]) => {
      // Arrange
      const block = DATA.rooms.biomes[biome]!.landmarkBlock!;

      // Act
      const plan = buildMapPlan(contentFor(zone, 0, 0, 1), seed);

      // Assert: cada sala com a peça tem um obstáculo nela, com o raio e o deslocamento do bioma
      for (const r of plan.rooms) {
        const oy = r.tiles.findIndex((row) => row.includes('o'));
        if (oy < 0) continue;
        const ox = r.tiles[oy]!.indexOf('o');
        expect(r.obstacles).toContainEqual({ x: ox + 0.5, y: oy + 0.5 + block.dy, r: block.r });
      }
    }));
  });

  it('o trono do Salão deve ficar sempre acima da passagem (de costas para a muralha do fundo, nunca para a câmera)', async () => {
    await fc.assert(fc.property(fc.integer(), (seed) => {
      // Act
      const plan = buildMapPlan(contentFor('z2', 0, 0, 1), seed);

      // Assert
      for (const r of plan.rooms) {
        const oy = r.tiles.findIndex((row) => row.includes('o'));
        if (oy < 0) continue;
        const firstDoor = r.tiles.findIndex((row) => row[0] === 'E' || row[row.length - 1] === 'D');
        expect(oy).toBeLessThan(firstDoor);
      }
    }));
  });

  it('a peça marcante não deve encostar na passagem entre as portas', async () => {
    await fc.assert(fc.property(fc.integer(), fc.constantFrom(['z1', 'courtyard'], ['z2', 'hall']), (seed, [zone, biome]) => {
      // Arrange
      const block = DATA.rooms.biomes[biome]!.landmarkBlock!;
      const plan = buildMapPlan(contentFor(zone, 0, 0, 1), seed);

      for (const r of plan.rooms) {
        const oy = r.tiles.findIndex((row) => row.includes('o'));
        if (oy < 0) continue;
        // Act: a linha do meio da passagem (entre as duas linhas de porta)
        const doors = r.tiles.flatMap((row, y) => (row[0] === 'E' || row[row.length - 1] === 'D' ? [y] : []));
        const path = (Math.min(...doors) + Math.max(...doors) + 1) / 2;

        // Assert: a heroína anda pela linha do meio sem ser empurrada pela peça
        const gap = Math.abs(oy + 0.5 + block.dy - path) - block.r - DATA.config.heroRadius;
        expect(gap, `${biome} 'o' na linha ${oy}`).toBeGreaterThan(0);
      }
    }));
  });
});

describe('clearSpot', () => {
  it('o ponto de um evento deve ficar fora da peça marcante e dos pilares, com folga para a heroína, e dentro da sala', async () => {
    const num = (a: number, b: number) => fc.double({ min: a, max: b, noNaN: true });
    await fc.assert(fc.property(fc.integer(), fc.constantFrom('z1', 'z2'), num(5, 16), num(3.5, 9.5), (seed, zone, x, y) => {
      // Arrange: a sala da peça marcante (se o mapa tiver uma)
      const plan = buildMapPlan(contentFor(zone, 0, 0, 1), seed);
      const room = plan.rooms.findIndex((r) => r.tiles.join('').includes('o'));
      if (room < 0) return;

      // Act
      const p = clearSpot(plan, room, x, y);

      // Assert
      const gap = DATA.config.heroRadius * 2;
      for (const o of plan.rooms[room]!.obstacles) expect(Math.hypot(p.x - o.x, p.y - o.y)).toBeGreaterThanOrEqual((o.r ?? 0.55) + gap - 1e-9);
      expect(p.x).toBeGreaterThanOrEqual(1.5);
      expect(p.x).toBeLessThanOrEqual(18.5);
      expect(p.y).toBeGreaterThanOrEqual(2.6);
      expect(p.y).toBeLessThanOrEqual(10.4);
    }));
  });

  it('não deve mexer no ponto que já está livre', () => {
    // Arrange: mapa qualquer, ponto no meio da passagem (nunca há obstáculo nela)
    const plan = buildMapPlan(contentFor('z2', 0, 0, 1), 7);

    // Act
    const p = clearSpot(plan, 0, 10, 6);

    // Assert
    expect(p).toEqual({ x: 10, y: 6 });
  });
});

describe('steerAround', () => {
  /** O passo de moveHero (velocidade 3 por 0,1 s): anda até o ponto de desvio, sai dos obstáculos e fica no miolo da sala. */
  function walk(from: { x: number; y: number }, to: { x: number; y: number }, obs: { x: number; y: number; r?: number }[], ticks: number) {
    const p = { ...from };
    for (let t = 0; t < ticks; t++) {
      const w = steerAround(p, to, obs, 0.4);
      const d = Math.hypot(w.x - p.x, w.y - p.y);
      if (d < 0.05) break;
      const step = Math.min(d, 0.3);
      p.x += ((w.x - p.x) / d) * step;
      p.y += ((w.y - p.y) / d) * step;
      pushOutOf(p, obs, 0.4);
      p.x = Math.min(18.7, Math.max(1.3, p.x));
      p.y = Math.min(10.6, Math.max(2.4, p.y));
    }
    return p;
  }

  it('deve sair da quina entre o trono e o limite de cima da sala (o caso medido: parada 11 min indo a um monstro embaixo)', () => {
    // Arrange: o trono do Salão na linha 4 (centro 0,95 acima do meio da casa), heroína na quina de cima à esquerda e o
    // alvo embaixo à direita: a linha reta aponta quase para o centro do trono, e o empurrão a devolvia ao mesmo ponto
    const throne = { x: 10.5, y: 4.5 - 0.95, r: 1.3 };
    const from = { x: 9.3, y: 2.4 };
    const to = { x: 17.9, y: 7.8 };

    // Act
    const end = walk(from, to, [throne], 400);

    // Assert
    expect(Math.hypot(end.x - to.x, end.y - to.y)).toBeLessThan(0.5);
  });

  it('deve chegar ao alvo em volta de um obstáculo qualquer da sala, sem atravessá-lo', () => {
    const num = (a: number, b: number) => fc.double({ min: a, max: b, noNaN: true });
    fc.assert(fc.property(num(4, 16), num(3.5, 9.5), num(0.5, 1.3), num(0, Math.PI * 2), num(0, Math.PI * 2), (cx, cy, r, a1, a2) => {
      // Arrange: partida e alvo fora do obstáculo (com a folga da heroína), dentro do miolo da sala
      const o = { x: cx, y: cy, r };
      const R = r + 0.4 + 0.3;
      const inner = (a: number) => ({ x: Math.min(18.5, Math.max(1.5, cx + Math.cos(a) * (R + 1))), y: Math.min(10.4, Math.max(2.6, cy + Math.sin(a) * (R + 1))) });
      const from = inner(a1);
      const to = inner(a2);
      if (Math.hypot(from.x - cx, from.y - cy) < R || Math.hypot(to.x - cx, to.y - cy) < R) return;

      // Act
      const end = walk(from, to, [o], 600);

      // Assert
      expect(Math.hypot(end.x - to.x, end.y - to.y)).toBeLessThan(0.5);
    }));
  });

  it('não deve contornar pelo lado fechado por outro obstáculo (poço e pilar a duas casas: a semente 2024 parava na saída)', () => {
    // Arrange: o caso da semente 2024, sala 0 do Pátio, indo para a saída
    const obs = [{ x: 13.5, y: 3.5, r: 0.85 }, { x: 13.5, y: 5.5 }];
    const from = { x: 11, y: 5.2 };
    const to = { x: 18.6, y: 6 };

    // Act
    const end = walk(from, to, obs, 400);

    // Assert
    expect(Math.hypot(end.x - to.x, end.y - to.y)).toBeLessThan(0.5);
  });

  it('deve contornar até um monstro encostado no trono do outro lado (semente 218: parada na quina de cima)', () => {
    // Arrange: o caso medido, com o alvo dentro da folga do trono
    const throne = { x: 5.5, y: 3.55, r: 1.3 };
    const from = { x: 4.32, y: 2.4 };
    const to = { x: 6.85, y: 4.27 };

    // Act
    const end = walk(from, to, [throne], 400);

    // Assert: chega ao ponto alcançável mais perto do monstro (encostada no trono, do lado dele)
    expect(Math.hypot(end.x - to.x, end.y - to.y)).toBeLessThan(0.5);
  });

  it('não deve mudar o alvo quando a linha reta está livre', () => {
    // Act
    const w = steerAround({ x: 2, y: 6 }, { x: 18, y: 6 }, [{ x: 10, y: 3 }], 0.4);

    // Assert
    expect(w).toEqual({ x: 18, y: 6 });
  });
});

describe('pushOutOf', () => {
  it('deve deixar o ponto fora de cada obstáculo, pelo raio dele (pilar sem raio: 0,55)', () => {
    const num = (a: number, b: number) => fc.double({ min: a, max: b, noNaN: true });
    fc.assert(fc.property(num(0, 20), num(0, 12), num(0, 20), num(0, 12), fc.option(num(0.3, 1.6), { nil: undefined }), num(0.2, 0.6),
      (px, py, ox, oy, r, radius) => {
        // Arrange
        const p = { x: px, y: py };
        const o = r === undefined ? { x: ox, y: oy } : { x: ox, y: oy, r };

        // Act
        pushOutOf(p, [o], radius);

        // Assert (o ponto exatamente no centro fica onde está: não há direção para empurrar)
        const d = Math.hypot(p.x - ox, p.y - oy);
        if (Math.hypot(px - ox, py - oy) > 1e-4) expect(d).toBeGreaterThanOrEqual((r ?? 0.55) + radius - 1e-9);
      }));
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

