import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { availableDir, deathSeconds, monsterFrame, MON_FPS, type MonCounts, type MonPose } from '../../src/render/monsterAnim';

const counts: MonCounts = {
  andar: { 'south': 8, 'south-east': 8, 'east': 8, 'north-east': 8, 'north': 8 },
  ataque: { 'south': 8, 'south-east': 8, 'east': 8, 'north-east': 7, 'north': 7 },
  morte: { south: 8, east: 8, north: 8 },
};

describe('availableDir', () => {
  it('deve usar a direção pedida quando o clipe tem', () => {
    // Act + Assert
    expect(availableDir('south-east', counts.andar)).toBe('south-east');
  });

  it('deve cair no perfil quando falta a diagonal', () => {
    // Act + Assert
    expect(availableDir('south-east', counts.morte)).toBe('east');
    expect(availableDir('north-east', counts.morte)).toBe('east');
  });

  it('deve devolver null quando o clipe não tem nenhuma direção', () => {
    // Act + Assert
    expect(availableDir('south', {})).toBeNull();
  });
});

describe('monsterFrame', () => {
  it('deve ficar no primeiro quadro do andar quando parado', () => {
    // Act
    const f = monsterFrame(pose({ moving: false, time: 3.3 }), counts);

    // Assert
    expect(f).toEqual({ clip: 'andar', dir: 'south', mirror: false, frame: 0 });
  });

  it('deve andar em ciclo quando se move', () => {
    // Act
    const f = monsterFrame(pose({ moving: true, time: 1 }), counts);

    // Assert
    expect(f.clip).toBe('andar');
    expect(f.frame).toBe(Math.floor(MON_FPS.andar) % 8);
  });

  it('deve espelhar o perfil quando olha para oeste', () => {
    // Act
    const f = monsterFrame(pose({ face: Math.PI }), counts);

    // Assert
    expect(f.dir).toBe('east');
    expect(f.mirror).toBe(true);
  });

  it('deve tocar o golpe e voltar ao andar quando ele acaba', () => {
    // Act
    const during = monsterFrame(pose({ attackFor: 0.2 }), counts);
    const after = monsterFrame(pose({ attackFor: 5 }), counts);

    // Assert
    expect(during.clip).toBe('ataque');
    expect(after.clip).toBe('andar');
  });

  it('deve parar no último quadro da morte', () => {
    // Act
    const f = monsterFrame(pose({ deadFor: 30, attackFor: 0.1 }), counts);

    // Assert
    expect(f).toMatchObject({ clip: 'morte', frame: 7 });
  });

  it('nunca deve pedir quadro que o clipe não tem', async () => {
    await fc.assert(fc.property(
      fc.double({ noNaN: true, noDefaultInfinity: true, min: -100, max: 100 }), fc.boolean(),
      fc.option(fc.double({ min: 0, max: 10, noNaN: true })), fc.option(fc.double({ min: 0, max: 10, noNaN: true })),
      fc.double({ min: 0, max: 1000, noNaN: true }),
      (face, moving, attackFor, deadFor, time) => {
        // Act
        const f = monsterFrame({ face, moving, attackFor, deadFor, time, frozen: false }, counts);

        // Assert
        const n = counts[f.clip][f.dir];
        expect(n).toBeDefined();
        expect(f.frame).toBeGreaterThanOrEqual(0);
        expect(f.frame).toBeLessThan(n!);
      },
    ));
  });
});

describe('deathSeconds', () => {
  it('deve durar o clipe de morte mais longo', () => {
    // Act + Assert
    expect(deathSeconds(counts)).toBeCloseTo(8 / MON_FPS.morte);
  });
});

// Helpers

function pose(p: Partial<MonPose>): MonPose {
  return { face: Math.PI / 2, moving: false, attackFor: null, deadFor: null, time: 0, frozen: false, ...p };
}
