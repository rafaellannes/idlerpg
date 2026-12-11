import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { EXECUTE_BELOW, INS_STAR_MAX, brutalStar, insFamilyTint, leechPath } from '../../src/render/insigniaFx';
import insignias from '../../src/data/insignias.json';
import { chainEndDiameter } from '../../src/render/swarm';

describe('efeitos de Insígnia', () => {
  it('deve marcar a execução no mesmo limite de vida dos dados do Carrasco', () => {
    // Arrange
    const list = (Array.isArray(insignias) ? insignias : (insignias as { insignias: unknown[] }).insignias) as { id: string; executeBelow?: number }[];

    // Act
    const below = list.find((x) => x.id === 'execute')?.executeBelow;

    // Assert
    expect(EXECUTE_BELOW).toBe(below);
  });

  it('deve deixar a estrela da Brutalidade maior que a do golpe comum e menor que o fim de cadeia (comum < Insígnia < cadeia)', () => {
    // Act
    const s = brutalStar(14);

    // Assert
    expect(s.size).toBeGreaterThan(14);
    expect(s.size).toBeLessThanOrEqual(INS_STAR_MAX);
    expect(INS_STAR_MAX).toBeLessThan(chainEndDiameter(3) * 16);
  });

  it('deve levar a partícula do Vampiro do alvo até a heroína, por cima (arco), sem sair do caminho', () => {
    fc.assert(
      fc.property(fc.integer({ min: -200, max: 200 }), fc.integer({ min: -200, max: 200 }), fc.integer({ min: -200, max: 200 }), fc.integer({ min: -200, max: 200 }),
        (ax, ay, bx, by) => {
          // Act
          const start = leechPath(0, ax, ay, bx, by);
          const end = leechPath(1, ax, ay, bx, by);
          const mid = leechPath(0.5, ax, ay, bx, by);

          // Assert
          expect(start.x).toBeCloseTo(ax, 6);
          expect(start.y).toBeCloseTo(ay, 6);
          expect(end.x).toBeCloseTo(bx, 6);
          expect(end.y).toBeCloseTo(by, 6);
          expect(mid.y).toBeLessThanOrEqual((ay + by) / 2);
        }),
    );
  });

  it('deve dar a cor da família às Insígnias de gatilho (brasa) e deixar as outras na cor do elemento', () => {
    // Act + Assert
    expect(insFamilyTint('ins_fuse')).toBe(insFamilyTint('ins_spark'));
    expect(insFamilyTint('node_corpse_burst')).toBeNull();
    expect(insFamilyTint(undefined)).toBeNull();
  });
});
