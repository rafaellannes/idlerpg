import { describe, expect, it } from 'vitest';
import { layerSounds } from '../../src/audio/layers';
import type { FrameFx } from '../../src/sim/combat';

describe('layerSounds', () => {
  it('deve dar som próprio à morte de elite e de raro, e nenhum a mais ao comum e ao chefe', () => {
    // Arrange
    const fx: FrameFx[] = [0, 1, 2, 3].map((tier) => ({ t: 'die', x: 1, y: 1, kind: 'skeleton', tier }));

    // Act
    const names = layerSounds(fx).map((l) => l.name);

    // Assert
    expect(names).toEqual(['elite', 'rare']);
  });

  it('deve tocar "melhor que o equipado" uma vez, logo depois do som do drop', () => {
    // Arrange
    const fx: FrameFx[] = [
      { t: 'drop', x: 1, y: 1, r: 1, label: 'item', better: true },
      { t: 'drop', x: 2, y: 1, r: 0, label: 'item', better: true },
      { t: 'drop', x: 3, y: 1, r: 2, label: 'item', better: false },
    ];

    // Act
    const layers = layerSounds(fx);

    // Assert
    expect(layers).toEqual([{ name: 'better', delay: 0.12 }]);
  });

  it('deve estourar com som o Estouro de Sangue (a reação em cadeia), um por frame', () => {
    // Arrange
    const burst: FrameFx = { t: 'cast', skill: 'fever_burst', x: 1, y: 1, a: 0, r: 1.6, len: 0, w: 0 };

    // Act
    const names = layerSounds([burst, burst]).map((l) => l.name);

    // Assert
    expect(names).toEqual(['burst']);
  });
});
