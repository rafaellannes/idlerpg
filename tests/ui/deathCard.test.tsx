// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import type { CommandResult } from '../../src/bridge/protocol';
import { setLang } from '../../src/i18n';
import ptBR from '../../src/i18n/pt-BR.json';
import { Game, deathTips, newGameState, type DeathSummary } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { DeathCard } from '../../src/ui/hud';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';

afterEach(() => cleanup());

describe('DeathCard', () => {
  it('com o frasco vazio, deve dizer "sem poção" e o que fazer', () => {
    // Arrange
    const state = withDeath({ potions: 0, potionsMax: 3, tips: deathTips(0) });

    // Act
    renderCard(state);

    // Assert
    expect(screen.getByText(/Sem poção/)).toBeTruthy();
    expect(screen.getByText(/cargas ou cura de poção/)).toBeTruthy();
    expect(screen.getByText(/Regeneração ou Guarda/)).toBeTruthy();
  });

  it('com carga sobrando, deve mostrar quantas sobraram e não dizer "sem poção"', () => {
    // Arrange
    const state = withDeath({ potions: 2, potionsMax: 4, tips: deathTips(2) });

    // Act
    renderCard(state);

    // Assert
    expect(screen.queryByText(/Sem poção/)).toBeNull();
    expect(screen.getByText(/2 de 4/)).toBeTruthy();
  });

  it('toda dica que o worker pode mandar deve ter texto em pt-BR', () => {
    // Arrange
    const keys = new Set([...deathTips(0), ...deathTips(1), ...deathTips(0, 'ignite')]);

    // Act
    const missing = [...keys].filter((k) => !(k in ptBR));

    // Assert
    expect(missing).toEqual([]);
  });
});

// Helpers

function withDeath(potion: Pick<DeathSummary, 'potions' | 'potionsMax' | 'tips'>): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  const state = buildState(g, []);
  return { ...state, death: { killer: 'skeleton', tier: 'elite', dmgType: 'phys', amount: 42, content: 'z1', failed: [], ...potion } };
}

function renderCard(state: StateSnapshot) {
  const client: GameClient = {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (): Promise<CommandResult> => Promise.resolve({ ok: true }),
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
  return render(<RuntimeProvider value={{ client, sfx: null }}><DeathCard state={state} /></RuntimeProvider>);
}
