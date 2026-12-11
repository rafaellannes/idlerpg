// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/preact';
import type { GoalView } from '../../src/bridge/snapshots';
import { setLang } from '../../src/i18n';
import { GoalLine } from '../../src/ui/frame';

afterEach(() => cleanup());

/** Objetivo pequeno na rota das salas (proposta de salas, 3.4): o que fazer e as três recompensas com a chance à vista. */
describe('GoalLine', () => {
  it('deve dizer o objetivo e as três recompensas possíveis com a chance de cada uma', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    render(<GoalLine goal={goal({ done: false })} />);

    // Assert
    const line = screen.getByText(/Objetivo: mate o elite marcado/).closest('p')!;
    expect(line.textContent).toContain('material 40%');
    expect(line.textContent).toContain('barra 35% (2/5 para Pedra de Ascensão)');
    expect(line.textContent).toContain('baú com 2 itens 25%');
    expect(line.title).toContain('Óleo de Polimento');
  });

  it('deve dizer que o objetivo foi cumprido', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    render(<GoalLine goal={goal({ done: true })} />);

    // Assert
    expect(screen.getByText('Objetivo cumprido.')).toBeTruthy();
  });
});

// Helpers

function goal(p: { done: boolean }): GoalView {
  return {
    kind: 'marked', room: 1, done: p.done,
    rewards: [{ kind: 'material', chance: 0.4 }, { kind: 'bar', chance: 0.35 }, { kind: 'chest', chance: 0.25 }],
    materials: [{ kind: 'polish', amount: 1, chance: 1 }],
    bar: { have: 2, need: 5, kind: 'ascension', amount: 1 }, chestItems: 2,
  };
}
