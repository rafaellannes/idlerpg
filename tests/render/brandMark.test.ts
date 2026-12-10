// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { Texture } from 'pixi.js';
import type { RoomView } from '../../src/bridge/snapshots';
import { BrandMarks, FRAME_S, IGNITE_FRAMES, IGNITE_S, brandSpots, isLit, type BrandTextures } from '../../src/render/brandMark';
import { TILE } from '../../src/render/room';
import { DATA } from '../../src/sim/data';

const prefabs = Object.entries(DATA.rooms.prefabs);
const bossRooms = new Set(Object.values(DATA.rooms.biomes).map((b) => b.boss));

describe('onde fica a marca em brasa', () => {
  it.each(prefabs.filter(([name]) => !bossRooms.has(name)))('%s: uma marca na entrada e uma na saída, no chão da sala', (_name, tiles) => {
    // Act
    const spots = brandSpots(tiles);

    // Assert
    expect(spots.map((s) => s.role).toSorted()).toEqual(['entrance', 'exit']);
    for (const s of spots) {
      const cell = tiles[Math.floor(s.y / TILE)]![Math.floor(s.x / TILE)]!;
      expect(cell).not.toMatch(/[#w]/);
      expect(s.big).toBe(false);
    }
    const [entrance, exit] = [spots.find((s) => s.role === 'entrance')!, spots.find((s) => s.role === 'exit')!];
    expect(entrance.x).toBeLessThan(exit.x);
  });

  it.each([...bossRooms])('%s (sala do chefe, sem saída): a entrada e o altar grande no alto, no meio da sala', (name) => {
    // Arrange
    const tiles = DATA.rooms.prefabs[name]!;

    // Act
    const spots = brandSpots(tiles);
    const altar = spots.find((s) => s.role === 'altar');

    // Assert
    expect(spots.map((s) => s.role).toSorted()).toEqual(['altar', 'entrance']);
    expect(altar?.big).toBe(true);
    expect(Math.abs(altar!.x - (tiles[0]!.length / 2) * TILE)).toBeLessThan(TILE);
    expect(tiles[Math.floor(altar!.y / TILE)]![Math.floor(altar!.x / TILE)]).not.toMatch(/[#w]/);
  });
});

describe('quando a marca acende', () => {
  it('a entrada já vem acesa (é a saída da sala anterior); saída e altar só com a sala limpa', () => {
    // Assert
    expect(isLit('entrance', 'fight')).toBe(true);
    expect(isLit('exit', 'fight')).toBe(false);
    expect(isLit('altar', 'fight')).toBe(false);
    for (const phase of ['toExit', 'transition', 'done'] as const) {
      expect(isLit('exit', phase)).toBe(true);
      expect(isLit('altar', phase)).toBe(true);
    }
  });

  it('ao limpar a sala, as rachaduras da saída acendem quadro a quadro (do anel para fora) e ficam no aceso', () => {
    // Arrange
    const marks = new BrandMarks(textures(), Texture.WHITE, 4, () => false);
    marks.setRoom(view(DATA.rooms.prefabs.pillars!));
    marks.setPhase('fight');
    marks.update(0.016);
    const exitState = () => marks.states().find((s) => s.role === 'exit')!;
    const before = exitState();

    // Act
    marks.setPhase('toExit');
    const seen: number[] = [];
    for (let t = 0; t < IGNITE_S + 0.2; t += FRAME_S / 2) { marks.update(FRAME_S / 2); seen.push(exitState().frame); }
    const after = exitState();

    // Assert
    expect(before).toEqual({ role: 'exit', lit: false, flashing: false, frame: -1 });
    expect(seen.slice(0, -1).every((f, i) => seen[i + 1]! >= f)).toBe(true); // só avança
    expect(new Set(seen.filter((f) => f < IGNITE_FRAMES)).size).toBeGreaterThanOrEqual(IGNITE_FRAMES - 1);
    expect(after).toEqual({ role: 'exit', lit: true, flashing: false, frame: IGNITE_FRAMES });
  });

  it('com "Reduzir tremidas e flashes", acende de uma vez no aceso, sem os quadros do acender', () => {
    // Arrange
    const marks = new BrandMarks(textures(), Texture.WHITE, 4, () => true);
    marks.setRoom(view(DATA.rooms.prefabs.pillars!));
    marks.setPhase('fight');

    // Act
    marks.setPhase('toExit');
    marks.update(0.016);

    // Assert
    expect(marks.states().find((s) => s.role === 'exit')).toEqual({ role: 'exit', lit: true, flashing: false, frame: IGNITE_FRAMES });
  });

  it('a sala nova começa com a saída apagada de novo, mesmo vindo de uma sala acesa', () => {
    // Arrange
    const marks = new BrandMarks(textures(), Texture.WHITE, 4, () => false);
    marks.setRoom(view(DATA.rooms.prefabs.pillars!));
    marks.setPhase('toExit');
    marks.update(1);

    // Act
    marks.setRoom(view(DATA.rooms.prefabs.debris!));
    marks.setPhase('fight');
    marks.update(0.016);

    // Assert
    expect(marks.states().find((s) => s.role === 'exit')?.lit).toBe(false);
  });
});

/** Quadros diferentes (instâncias distintas) para o teste saber qual está na tela. */
function textures(): BrandTextures {
  const frames = [...Array(IGNITE_FRAMES + 1)].map(() => new Texture({ source: Texture.WHITE.source }));
  const t = { cold: Texture.WHITE, frames };
  return { door: t, altar: t };
}

function view(tiles: string[]): RoomView {
  return { tiles } as unknown as RoomView;
}

describe('arte da marca (src/assets/marca)', () => {
  it.each([128, 192])('%i px: folha com os quadros do acender e o aceso, quadrados, e só cores da brasa (nada azulado)', async (S) => {
    // Arrange
    const { PNG } = await import('pngjs');
    const { readFileSync } = await import('node:fs');
    const sheet = PNG.sync.read(readFileSync(`src/assets/marca/marca-acende-${S}.png`));
    const sulco = PNG.sync.read(readFileSync(`src/assets/marca/marca-sulco-${S}.png`));

    // Act
    let cold = 0;
    for (let i = 0; i < sheet.data.length; i += 4) if (sheet.data[i + 3]! > 0 && sheet.data[i + 2]! > sheet.data[i]!) cold++;

    // Assert
    expect([sheet.width, sheet.height]).toEqual([S * (IGNITE_FRAMES + 1), S]);
    expect([sulco.width, sulco.height]).toEqual([S, S]);
    expect(cold).toBe(0);
  });
});
