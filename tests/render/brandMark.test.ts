// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { Texture } from 'pixi.js';
import type { RoomView } from '../../src/bridge/snapshots';
import { BrandMarks, FLASH_S, brandSpots, isLit, type BrandTextures } from '../../src/render/brandMark';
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

  it('ao limpar a sala, a saída acende com um clarão que some em ~0,4 s e fica acesa', () => {
    // Arrange
    const marks = new BrandMarks(textures(), Texture.WHITE, 4, () => false);
    marks.setRoom(view(DATA.rooms.prefabs.pillars!));
    marks.setPhase('fight');
    marks.update(0.016);
    const exitState = () => marks.states().find((s) => s.role === 'exit')!;
    const before = exitState();

    // Act
    marks.setPhase('toExit');
    marks.update(0.016);
    const igniting = exitState();
    marks.update(FLASH_S);
    const after = exitState();

    // Assert
    expect(before).toEqual({ role: 'exit', lit: false, flashing: false });
    expect(igniting).toEqual({ role: 'exit', lit: true, flashing: true });
    expect(after).toEqual({ role: 'exit', lit: true, flashing: false });
  });

  it('com "Reduzir tremidas e flashes", acende sem o clarão', () => {
    // Arrange
    const marks = new BrandMarks(textures(), Texture.WHITE, 4, () => true);
    marks.setRoom(view(DATA.rooms.prefabs.pillars!));
    marks.setPhase('fight');

    // Act
    marks.setPhase('toExit');
    marks.update(0.016);

    // Assert
    expect(marks.states().find((s) => s.role === 'exit')).toEqual({ role: 'exit', lit: true, flashing: false });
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

function textures(): BrandTextures {
  const t = { cold: Texture.WHITE, lit: Texture.WHITE, flash: Texture.WHITE };
  return { door: t, altar: t };
}

function view(tiles: string[]): RoomView {
  return { tiles } as unknown as RoomView;
}
