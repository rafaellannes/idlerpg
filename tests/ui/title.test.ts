import { afterEach, describe, expect, it } from 'vitest';
import { signal } from '@preact/signals';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { openTitleOnFirstState, titleOnLoad, titleOpen } from '../../src/ui/title';

afterEach(() => { titleOpen.value = false; });

describe('titleOnLoad', () => {
  it('deve abrir na abertura só com dois heróis ou mais ("Entrar direto")', () => {
    // Act
    const byHeroes = [0, 1, 2, 3, 5].map((n) => titleOnLoad(n, false));

    // Assert
    expect(byHeroes).toEqual([false, false, true, true, true]);
  });

  it('no modo de teste nunca abre na abertura', () => {
    // Act + Assert
    expect([0, 1, 2, 5].map((n) => titleOnLoad(n, true))).toEqual([false, false, false, false]);
  });
});

describe('openTitleOnFirstState', () => {
  it('deve abrir a abertura quando o primeiro estado chega com dois heróis', () => {
    // Arrange
    const state = signal<StateSnapshot | null>(null);
    openTitleOnFirstState(state, false);

    // Act
    state.value = stateWith(2);

    // Assert
    expect(titleOpen.value).toBe(true);
  });

  it('deve decidir só no primeiro estado: o segundo herói criado no meio do jogo não abre a abertura sozinho', async () => {
    // Arrange
    const state = signal<StateSnapshot | null>(null);
    openTitleOnFirstState(state, false);
    state.value = stateWith(1);

    // Act
    await Promise.resolve();
    state.value = stateWith(2);

    // Assert
    expect(titleOpen.value).toBe(false);
  });
});

// Helpers

function stateWith(n: number): StateSnapshot {
  const g = new Game(newGameState(3));
  for (let i = 0; i < n; i++) g.apply({ type: 'createChar', name: `H${i}`, skipCampaign: false });
  return buildState(g, []);
}
