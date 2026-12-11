import { describe, expect, it } from 'vitest';
import { drop2Hold, layerSounds } from '../../src/audio/layers';
import { DROP_REVEAL } from '../../src/render/dropLook';
import type { FrameFx } from '../../src/sim/combat';

const drop = (r: number, better = false): FrameFx => ({ t: 'drop', x: 1, y: 1, r, label: 'item', better });

describe('som do drop por raridade', () => {
  it('deve dar ao Comum um som próprio, e não só o clique da interface', () => {
    // Arrange / Act / Assert
    expect(layerSounds([drop(0)])).toEqual([{ name: 'drop0', delay: 0, semis: 0 }]);
  });

  it('deve acompanhar a luz juntando do Abrasado e tocar o sino na revelação', () => {
    expect(layerSounds([drop(3)])).toEqual([{ name: 'charge', delay: 0, semis: 0 }, { name: 'drop3', delay: DROP_REVEAL[3], semis: 0 }]);
  });

  it('deve avisar o "melhor que o equipado" só depois de o item aparecer', () => {
    // Act
    const layers = layerSounds([drop(2, true)]);

    // Assert
    expect(layers).toEqual([{ name: 'better', delay: DROP_REVEAL[2]! + 0.12, semis: 0 }]);
  });

  it('deve segurar o arpejo do Primoroso até a revelação e calar o dele quando o drop é Abrasado', () => {
    expect([drop2Hold([drop(2)]), drop2Hold([drop(3)]), drop2Hold([drop(3), drop(2)]), drop2Hold([drop(1)])])
      .toEqual([DROP_REVEAL[2], null, DROP_REVEAL[2], 0]);
  });
});
