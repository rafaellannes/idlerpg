// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/preact';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { setLang } from '../../src/i18n';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { Objective } from '../../src/ui/hud';

afterEach(() => cleanup());

describe('Objective', () => {
  it('deve mostrar o que falta nos checks com quanto o herói tem e quanto precisa', () => {
    // Arrange
    const state = withObjective({ key: 'obj.circle', params: { n: 2 }, missing: [{ key: 'dps', have: 58, need: 100 }, { key: 'resFire', have: 4, need: 10 }] });

    // Act
    render(<Objective state={state} />);

    // Assert
    expect(screen.getByText('Próximo: Círculo Infernal II')).toBeTruthy();
    expect(screen.getByText('Falta: DPS 58/100 · Res. fogo 4%/10%')).toBeTruthy();
  });

  it('deve marcar a meta curta com outro rótulo e traduzir o espaço do item', () => {
    // Arrange
    const state = withObjective({ key: 'obj.short.forge', params: { slot: 'weapon' }, short: true });

    // Act
    render(<Objective state={state} />);

    // Assert
    expect(screen.getByText('Enquanto isso:')).toBeTruthy();
    expect(screen.getByText(/forjar Arma agora/)).toBeTruthy();
  });

  it('deve mostrar a barra quando o objetivo tem progresso numérico', () => {
    // Arrange
    const state = withObjective({ key: 'obj.circleReady', params: { n: 3, maps: 5 }, bar: { have: 3, need: 8 } });

    // Act
    const { container } = render(<Objective state={state} />);

    // Assert
    expect(screen.getByText(/Avança em 5 mapa/)).toBeTruthy();
    expect(container.querySelector('[role="progressbar"], .bar, .barra')).toBeTruthy();
  });
});

// Helpers

function withObjective(o: Partial<StateSnapshot['objective']> & Pick<StateSnapshot['objective'], 'key' | 'params'>): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  const state = buildState(g, []);
  return { ...state, objective: { missing: [], bar: null, short: false, ...o } };
}
