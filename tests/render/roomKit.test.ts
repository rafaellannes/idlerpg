import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import covil from '../../src/assets/rooms/covil.json';
import patio from '../../src/assets/rooms/patio.json';
import salao from '../../src/assets/rooms/salao.json';
import rooms from '../../src/data/rooms.json';
import { DATA } from '../../src/sim/data';
import { resolveVariants } from '../../src/sim/map';
import { Rng } from '../../src/sim/rng';
import {
  FACE, PISO, QUALQUER, TOPO, layoutPieces, matchPiece, mirrorable, pickWeighted, placeBlocks, rockBlock, terrainOf, type KitPiece,
} from '../../src/render/roomKit';

describe('terrainOf', () => {
  it('deve ler muralha, face e chão dos caracteres da sala', () => {
    // Act
    const T = terrainOf(['###', '#w#', '#.#', '###']);

    // Assert
    expect(T[0]).toEqual([TOPO, TOPO, TOPO]);
    expect(T[1]).toEqual([TOPO, FACE, TOPO]);
    expect(T[2]).toEqual([TOPO, PISO, TOPO]);
  });

  it('deve mostrar a face da parede lateral logo acima de uma passagem aberta', () => {
    // Arrange: passagem 'E' na parede da esquerda, nas linhas 2 e 3
    const tiles = ['####', '#ww#', 'E..#', 'E..#', '####'];

    // Act
    const T = terrainOf(tiles);

    // Assert
    expect(T[1]![0]).toBe(FACE);
    expect(T[2]![0]).toBe(PISO);
    expect(T[4]![0]).toBe(TOPO);
  });
});

describe('matchPiece', () => {
  it('deve preferir a peça mais específica entre as que servem', () => {
    // Arrange: duas peças com os mesmos cantos; a segunda também exige chão acima
    const pieces: KitPiece[] = [
      { pattern: pattern([QUALQUER, QUALQUER], [0, 1], [0, 1], [QUALQUER, QUALQUER]) },
      { pattern: pattern([0, 0], [0, 1], [0, 1], [QUALQUER, QUALQUER]) },
    ];
    const sample = pattern([0, 0], [0, 1], [0, 1], [0, 1]);

    // Act
    const k = matchPiece(sample, pieces);

    // Assert
    expect(k).toBe(1);
  });

  it('deve devolver -1 quando nenhuma peça serve', () => {
    // Act
    const k = matchPiece(pattern([0, 0], [1, 1], [1, 1], [0, 0]), [{ pattern: pattern([QUALQUER, QUALQUER], [0, 0], [0, 0], [QUALQUER, QUALQUER]) }]);

    // Assert
    expect(k).toBe(-1);
  });
});

describe('layoutPieces', () => {
  it.each([['Pátio', patio], ['Salão da Geada', salao], ['Covil da Ruptura', covil]])('deve achar peça do kit do %s para toda posição de toda sala pré-desenhada, com as peças variáveis sorteadas', (_kit, kit) => {
    for (const [name, raw] of Object.entries(rooms.prefabs)) for (let seed = 0; seed < 8; seed++) {
      // Act
      const tiles = resolveVariants(raw, new Rng(seed));
      const placed = layoutPieces(terrainOf(tiles), kit.walls);

      // Assert
      const missing = placed.filter((p) => p.piece < 0).map((p) => `${name} ${p.i},${p.j}`);
      expect(missing).toEqual([]);
      expect(placed).toHaveLength((tiles[0]!.length + 1) * (tiles.length + 1));
    }
  });

  it.each([['courtyard', patio], ['hall', salao], ['rupture', covil]] as const)('o kit da paleta %s deve ter peça para todo objeto e piso especial das salas do bioma', (palette, kit) => {
    // Arrange: salas e sala do chefe de todo bioma que usa a paleta; muralha, face, chão e passagens não são objetos
    const biomes = Object.values(rooms.biomes).filter((b) => b.palette === palette);
    const prefabs = biomes.flatMap((b) => [...b.rooms, b.boss]) as (keyof typeof rooms.prefabs)[];
    // As peças variáveis valem por tudo o que podem virar.
    const variants = DATA.rooms.variants;
    const used = new Set(prefabs.flatMap((n) => rooms.prefabs[n]).join('').split('').flatMap((c) => variants[c]?.pick.map(([to]) => to) ?? [c]));

    // Act
    const missing = [...used].filter((c) => !'#w.ED'.includes(c) && !(c in kit.chars));

    // Assert
    expect(missing).toEqual([]);
  });

  it('deve marcar como chão só as peças com os quatro cantos de chão', () => {
    // Act
    const placed = layoutPieces(terrainOf(rooms.prefabs.pillars), patio.walls);

    // Assert
    expect(placed.find((p) => p.i === 10 && p.j === 6)?.floor).toBe(true);
    expect(placed.find((p) => p.i === 0 && p.j === 0)?.floor).toBe(false);
  });
});

describe('mirrorable', () => {
  it('deve aceitar espelhar um trecho reto de muralha e recusar uma quina', () => {
    // Arrange
    const reto = pattern([QUALQUER, QUALQUER], [1, 1], [2, 2], [0, 0]);
    const quina = pattern([QUALQUER, QUALQUER], [1, 1], [1, 2], [QUALQUER, 0]);

    // Act + Assert
    expect(mirrorable(reto)).toBe(true);
    expect(mirrorable(quina)).toBe(false);
  });

  it('a peça espelhada deve servir nos mesmos lugares que a original', async () => {
    await fc.assert(fc.property(fc.constantFrom(...patio.walls.filter((p) => mirrorable(p.pattern))), fc.array(fc.constantFrom(0, 1, 2), { minLength: 16, maxLength: 16 }), (piece, sample) => {
      // Arrange: amostra espelhada
      const mirrored = [0, 1, 2, 3].flatMap((r) => [3, 2, 1, 0].map((c) => sample[r * 4 + c]!));

      // Act
      const fits = matchPiece(sample, [piece]) === 0;
      const fitsMirrored = matchPiece(mirrored, [piece]) === 0;

      // Assert
      expect(fitsMirrored).toBe(fits);
    }));
  });
});

describe('rockBlock', () => {
  it('deve achar peça de rocha para todo o bloco, com qualquer semente', async () => {
    await fc.assert(fc.property(fc.integer(), (seed) => {
      // Act
      const block = rockBlock(8, patio.rock, new Rng(seed));

      // Assert
      expect(block.flat().every((k) => k >= 0)).toBe(true);
    }));
  });
});

describe('pickWeighted', () => {
  it('deve sortear pelo peso', () => {
    // Arrange
    const items = [{ weight: 3 }, { weight: 1 }];

    // Act
    const picks = [0, 0.5, 0.74, 0.76, 0.99].map((r) => pickWeighted(items, r));

    // Assert
    expect(picks).toEqual([0, 0, 0, 1, 1]);
  });

  it('nunca deve sortear item de peso zero', async () => {
    await fc.assert(fc.property(fc.array(fc.nat(), { minLength: 1 }), fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true }), (weights, r) => {
      // Arrange
      const items = [...weights.map((weight) => ({ weight })), { weight: 1 }];

      // Act
      const k = pickWeighted(items, r);

      // Assert
      expect(items[k]!.weight).toBeGreaterThan(0);
    }));
  });
});

describe('placeBlocks', () => {
  it('nunca deve sobrepor blocos nem usar casa ocupada', async () => {
    await fc.assert(fc.property(fc.array(fc.array(fc.boolean(), { minLength: 6, maxLength: 6 }), { minLength: 6, maxLength: 6 }), fc.integer(), fc.nat({ max: 9 }), (grid, seed, count) => {
      // Arrange
      const free = grid.map((row) => [...row]);

      // Act
      const blocks = placeBlocks(free, count, new Rng(seed));

      // Assert
      const used = new Set<string>();
      for (const [i, j] of blocks) {
        for (const [di, dj] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
          const key = `${i + di},${j + dj}`;
          expect(used.has(key)).toBe(false);
          expect(grid[j + dj]![i + di]).toBe(true);
          used.add(key);
        }
      }
      expect(blocks.length).toBeLessThanOrEqual(count);
    }));
  });
});

// Helpers

/** Padrão 4×4 a partir de quatro linhas de 2 valores do meio (as pontas de cada linha ficam "qualquer"). */
function pattern(r0: number[], r1: number[], r2: number[], r3: number[]): number[] {
  return [r0, r1, r2, r3].flatMap((r) => [QUALQUER, r[0]!, r[1]!, QUALQUER]);
}

describe('peça marcante nos kits', () => {
  it('o Pátio e o Salão devem desenhar a peça marcante (poço e trono) com objeto próprio, e o carimbo do bioma deve tê-la', () => {
    // Arrange: bioma de cada kit (a paleta do kit é a do bioma)
    const kits = [
      { biome: 'courtyard', kit: patio, obj: 'poco' },
      { biome: 'hall', kit: salao, obj: 'trono' },
    ] as const;

    for (const { biome, kit, obj } of kits) {
      // Act
      const o = (kit.chars as Record<string, { obj?: string }>).o;
      const piece = (kit.objects as Record<string, { w: number; h: number }>)[obj];
      const stamp = DATA.rooms.biomes[biome]!.landmark!;

      // Assert
      expect(o?.obj, biome).toBe(obj);
      expect(piece, biome).toBeDefined();
      expect(piece!.w).toBeGreaterThan(64);
      expect(stamp.join('').split('o').length - 1, biome).toBe(1);
    }
  });

  it('o carimbo do Pátio e o do Salão devem ser simétricos, com a peça na coluna do meio', () => {
    for (const biome of ['courtyard', 'hall'] as const) {
      // Act
      const stamp = DATA.rooms.biomes[biome]!.landmark!;
      const row = stamp.find((r) => r.includes('o'))!;

      // Assert
      for (const r of stamp) expect(r, biome).toBe([...r].toReversed().join(''));
      expect(row.indexOf('o'), biome).toBe(Math.floor(row.length / 2));
    }
  });

  it('o trono do Salão deve ficar na linha de baixo do carimbo (logo acima da passagem, com o encosto para cima)', () => {
    // Act
    const stamp = DATA.rooms.biomes.hall!.landmark!;

    // Assert
    expect(stamp.at(-1)).toContain('o');
  });

  it('o carimbo do Pátio não deve ter runa encostada no poço (o brilho da runa esquentava a pedra fria)', () => {
    // Arrange
    const stamp = DATA.rooms.biomes.courtyard!.landmark!;
    const y = stamp.findIndex((r) => r.includes('o'));
    const x = stamp[y]!.indexOf('o');

    // Act: as 8 casas em volta do poço
    const vizinhas = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => stamp[y + dy]?.[x + dx] ?? '.'));

    // Assert
    expect(vizinhas.filter((c) => c === 'r')).toEqual([]);
  });

  it('o trono deve usar só cores que as outras peças do Salão já usam (o kit está no limite de 255 cores)', () => {
    // Arrange
    const img = PNG.sync.read(readFileSync('src/assets/rooms/salao.png'));
    const coresEm = (r: { x: number; y: number; w: number; h: number }) => {
      const s = new Set<number>();
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
        const i = (y * img.width + x) * 4;
        if (img.data[i + 3]! > 0) s.add((img.data[i]! << 16) | (img.data[i + 1]! << 8) | img.data[i + 2]!);
      }
      return s;
    };
    const { trono, ...outros } = salao.objects as Record<string, { x: number; y: number; w: number; h: number }>;
    const resto = [...salao.walls, ...salao.rock, ...salao.floor, ...salao.gate, ...Object.values(outros)];

    // Act
    const doResto = new Set(resto.flatMap((r) => [...coresEm(r)]));
    const soDoTrono = [...coresEm(trono!)].filter((c) => !doResto.has(c));

    // Assert
    expect(soDoTrono).toEqual([]);
  });
});
