import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { HERO_CLIPS, HERO_FACINGS, facing8, heroFrame, type HeroClip, type HeroPose } from '../../src/render/heroAnim';
import atlas from '../../src/assets/sprites/heroi.json';

const COUNTS: Record<HeroClip, number> = { parada: 5, andar: 8, ataque: 9, dano: 5, morte: 9 };

describe('facing8', () => {
  it('deve olhar para o leste, sul e norte sem espelhar', () => {
    // Arrange
    const east = 0, south = Math.PI / 2, north = (3 * Math.PI) / 2;

    // Act
    const got = [facing8(east), facing8(south), facing8(north)];

    // Assert
    expect(got).toEqual([
      { dir: 'east', mirror: false },
      { dir: 'south', mirror: false },
      { dir: 'north', mirror: false },
    ]);
  });

  it('deve usar o leste, o sudeste e o nordeste espelhados para oeste, sudoeste e noroeste', () => {
    // Arrange
    const west = Math.PI, southWest = (3 * Math.PI) / 4, northWest = (5 * Math.PI) / 4;

    // Act
    const got = [facing8(west), facing8(southWest), facing8(northWest)];

    // Assert
    expect(got).toEqual([
      { dir: 'east', mirror: true },
      { dir: 'south-east', mirror: true },
      { dir: 'north-east', mirror: true },
    ]);
  });

  it('deve tratar ângulos negativos e acima de uma volta como o mesmo ângulo', () => {
    // Arrange
    const northEast = -Math.PI / 4;

    // Act
    const a = facing8(northEast);
    const b = facing8(northEast + 4 * Math.PI);

    // Assert
    expect(a).toEqual({ dir: 'north-east', mirror: false });
    expect(b).toEqual(a);
  });

  it('deve sempre devolver uma direção do atlas, espelhando só o lado oeste', async () => {
    await fc.assert(fc.property(fc.double({ noNaN: true, noDefaultInfinity: true, min: -1e6, max: 1e6 }), (angle) => {
      // Act
      const f = facing8(angle);

      // Assert
      expect(HERO_FACINGS).toContain(f.dir);
      if (f.mirror) expect(Math.cos(angle)).toBeLessThan(0.01);
    }));
  });
});

describe('heroFrame', () => {
  it('deve respirar parada quando não faz nada', () => {
    // Arrange
    const p = pose({});

    // Act
    const f = heroFrame(p, COUNTS);

    // Assert
    expect(f.clip).toBe('parada');
  });

  it('deve andar quando se move', () => {
    // Arrange
    const p = pose({ moving: true });

    // Act
    const f = heroFrame(p, COUNTS);

    // Assert
    expect(f.clip).toBe('andar');
  });

  it('deve seguir o progresso do golpe no ataque, do primeiro ao último quadro', () => {
    // Arrange
    const start = pose({ cast: 'slash', castFrac: 0.01 });
    const end = pose({ cast: 'slash', castFrac: 1 });

    // Act
    const a = heroFrame(start, COUNTS);
    const b = heroFrame(end, COUNTS);

    // Assert
    expect([a.clip, a.frame]).toEqual(['ataque', 0]);
    expect([b.clip, b.frame]).toEqual(['ataque', COUNTS.ataque - 1]);
  });

  it('deve manter o golpe quando apanha no meio dele', () => {
    // Arrange
    const p = pose({ cast: 'slash', castFrac: 0.5, hurtFor: 0.05, moving: true });

    // Act
    const f = heroFrame(p, COUNTS);

    // Assert
    expect(f.clip).toBe('ataque');
  });

  it('deve mostrar o dano quando apanha andando', () => {
    // Arrange
    const p = pose({ hurtFor: 0, moving: true });

    // Act
    const f = heroFrame(p, COUNTS);

    // Assert
    expect([f.clip, f.frame]).toEqual(['dano', 0]);
  });

  it('deve cair e ficar no último quadro da morte', () => {
    // Arrange
    const p = pose({ deadFor: 60, cast: 'slash', castFrac: 0.5 });

    // Act
    const f = heroFrame(p, COUNTS);

    // Assert
    expect([f.clip, f.frame]).toEqual(['morte', COUNTS.morte - 1]);
  });

  it('deve congelar os ciclos no quadro 0 no modo de teste', () => {
    // Arrange
    const p = pose({ moving: true, time: 3.7, frozen: true });

    // Act
    const f = heroFrame(p, COUNTS);

    // Assert
    expect(f.frame).toBe(0);
  });

  it('deve sempre escolher um quadro que existe no clipe', async () => {
    await fc.assert(fc.property(arbPose(), (p) => {
      // Act
      const f = heroFrame(p, COUNTS);

      // Assert
      expect(Number.isInteger(f.frame)).toBe(true);
      expect(f.frame).toBeGreaterThanOrEqual(0);
      expect(f.frame).toBeLessThan(COUNTS[f.clip]);
    }));
  });

  it('nunca deve repetir no ciclo de parada o último quadro, que é igual ao primeiro', async () => {
    await fc.assert(fc.property(fc.double({ noNaN: true, min: 0, max: 1e5 }), (time) => {
      // Arrange
      const p = pose({ time });

      // Act
      const f = heroFrame(p, COUNTS);

      // Assert
      expect(f.frame).toBeLessThan(COUNTS.parada - 1);
    }));
  });

  it('nunca deve voltar quadros enquanto o golpe avança', async () => {
    await fc.assert(fc.property(fc.double({ noNaN: true, min: 0, max: 1 }), fc.double({ noNaN: true, min: 0, max: 1 }), (a, b) => {
      // Arrange
      const [lo, hi] = a <= b ? [a, b] : [b, a];

      // Act
      const f1 = heroFrame(pose({ cast: 'slash', castFrac: lo }), COUNTS);
      const f2 = heroFrame(pose({ cast: 'slash', castFrac: hi }), COUNTS);

      // Assert
      if (f1.clip === 'ataque' && f2.clip === 'ataque') expect(f2.frame).toBeGreaterThanOrEqual(f1.frame);
    }));
  });
});

describe('atlas da heroína', () => {
  it('deve ter todos os clipes nas 5 direções, com o mesmo número de quadros em cada direção', () => {
    // Arrange
    const anims = atlas.animations as Record<string, string[]>;

    // Act
    const counts = HERO_CLIPS.map((c) => HERO_FACINGS.map((d) => anims[`${c}/${d}`]?.length ?? 0));

    // Assert
    for (const [i, c] of HERO_CLIPS.entries()) {
      expect(new Set(counts[i]).size, c).toBe(1);
      expect(counts[i]?.[0], c).toBe(COUNTS[c]);
    }
  });

  it('deve apontar só para quadros que existem, todos com âncora nos pés', () => {
    // Arrange
    const frames = atlas.frames as Record<string, { anchor: { x: number; y: number } }>;
    const used = Object.values(atlas.animations as Record<string, string[]>).flat();

    // Act
    const missing = used.filter((n) => !frames[n]);

    // Assert
    expect(missing).toEqual([]);
    // A arena usa uma âncora só (a do primeiro quadro): todos precisam ter a mesma, centrada e perto do pé.
    const first = Object.values(frames)[0]!.anchor;
    expect(first.x).toBe(0.5);
    expect(first.y).toBeGreaterThan(0.8);
    for (const f of Object.values(frames)) expect(f.anchor).toEqual(first);
  });
});

// Helpers

function pose(over: Partial<HeroPose>): HeroPose {
  return { face: Math.PI / 2, moving: false, cast: null, castFrac: 0, hurtFor: null, deadFor: null, time: 0, frozen: false, ...over };
}

function arbPose(): fc.Arbitrary<HeroPose> {
  return fc.record({
    face: fc.double({ noNaN: true, noDefaultInfinity: true }),
    moving: fc.boolean(),
    cast: fc.option(fc.constant('slash')),
    castFrac: fc.double({ noNaN: true, min: -1, max: 2 }),
    hurtFor: fc.option(fc.double({ noNaN: true, min: 0, max: 100 })),
    deadFor: fc.option(fc.double({ noNaN: true, min: 0, max: 1e4 })),
    time: fc.double({ noNaN: true, min: 0, max: 1e6 }),
    frozen: fc.boolean(),
  });
}
