import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { SEMIS_PER_LINK, layerSounds, phaseSound } from '../../src/audio/layers';
import { BurstTracker } from '../../src/render/burst';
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

  it('deve tocar o som próprio do Mercador Errante quando ele aparece na sala, e não quando o herói chega até ele', () => {
    // Arrange
    const appear: FrameFx[] = [{ t: 'event', id: 'merchant', state: 'appear', x: 5, y: 5 }];
    const met: FrameFx[] = [{ t: 'event', id: 'merchant', state: 'met', x: 5, y: 5 }];

    // Act
    const a = layerSounds(appear).map((l) => l.name);
    const m = layerSounds(met).map((l) => l.name);

    // Assert
    expect(a).toEqual(['merchant']);
    expect(m).toEqual([]);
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
    expect(layers).toEqual([{ name: 'better', delay: 0.12, semis: 0 }]);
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

describe('layerSounds nos gatilhos e nas cadeias', () => {
  it('deve tocar um som por tipo de efeito de gatilho, no tom do elo mais fundo (2 semitons por elo)', () => {
    // Arrange
    const arc = (d: number): FrameFx => ({ t: 'trig', e: 'arc', x: 1, y: 1, r: 2.5, d, el: 'light' });
    const fx: FrameFx[] = [arc(1), arc(3), { t: 'trig', e: 'shockwave', x: 2, y: 2, r: 1.5, d: 1, el: 'phys' }];

    // Act
    const layers = layerSounds(fx);

    // Assert
    expect(layers).toEqual([{ name: 'zap', delay: 0, semis: 3 * SEMIS_PER_LINK }, { name: 'boom', delay: 0, semis: SEMIS_PER_LINK }]);
  });

  it('não deve tocar som no ganho de Fúria do bloqueio (grant), que é frequente', () => {
    // Act + Assert
    expect(layerSounds([{ t: 'trig', e: 'grant', x: 1, y: 1, r: 0, d: 0, el: 'phys' }])).toEqual([]);
  });

  it('deve tocar a fanfarra da maior cadeia do frame, mais aguda quanto mais elos', () => {
    // Arrange
    const chain = (n: number): FrameFx => ({ t: 'chain', x: 1, y: 1, n });

    // Act
    const three = layerSounds([chain(3)]);
    const five = layerSounds([chain(3), chain(5)]);

    // Assert
    expect(three.map((l) => l.name)).toEqual(['chain']);
    expect(five[0]!.semis).toBeGreaterThan(three[0]!.semis);
  });

  it('nunca deve subir mais de uma oitava, por mais fundo que seja o elo', async () => {
    await fc.assert(fc.property(fc.nat(), fc.integer({ min: 3 }), (d, n) => {
      // Act
      const layers = layerSounds([{ t: 'trig', e: 'explode', x: 0, y: 0, r: 1, d, el: 'fire' }, { t: 'chain', x: 0, y: 0, n }]);

      // Assert
      for (const l of layers) expect(l.semis).toBeLessThanOrEqual(12);
    }));
  });
});

describe('phaseSound', () => {
  it('deve tocar "sala limpa" quando a luta da sala acaba, e só aí', () => {
    // Act + Assert
    expect([phaseSound('fight', 'toExit'), phaseSound('fight', 'done'), phaseSound('toExit', 'toExit'), phaseSound(null, 'toExit'), phaseSound('fight', 'dead')])
      .toEqual(['clear', 'clear', null, null, null]);
  });
});

describe('layerSounds no estouro em massa e no Abrasado', () => {
  it('deve tocar o estouro grave no completo e nada a mais em mortes poucas', () => {
    // Arrange
    const deaths = (n: number): FrameFx[] => Array.from({ length: n }, () => ({ t: 'die', x: 1, y: 1, kind: 'skeleton', tier: 0 }));
    const bursts = new BurstTracker();

    // Act
    const few = layerSounds(deaths(3), bursts).map((l) => l.name);
    const many = layerSounds(deaths(12), bursts).map((l) => l.name);

    // Assert
    expect([few, many]).toEqual([[], ['mass']]);
  });

  it('deve tocar o som do Abrasado depois da luz juntando (0,9 s)', () => {
    // Act
    const layers = layerSounds([{ t: 'drop', x: 1, y: 1, r: 3, label: 'item', better: false }]);

    // Assert
    expect(layers).toEqual([{ name: 'drop3', delay: 0.9, semis: 0 }]);
  });
});
