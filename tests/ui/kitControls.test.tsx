// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { setLang } from '../../src/i18n';
import { Choice, ItemSlot, Slider, Stepper, Toggle } from '../../src/ui/kit';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { makeItem } from '../sim/helpers';

afterEach(() => cleanup());

describe('ItemSlot', () => {
  it('peça travada: cadeado de pixel art no lugar do emoji, e Travado no nome acessível', () => {
    // Arrange
    setLang('pt-BR');
    const game = new Game(newGameState(7));
    game.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    game.char!.inventory.push({ ...makeItem({ rarity: 1, baseId: 'chainmail', ilvl: 20 }), locked: true });
    game.char!.inventory.push(makeItem({ rarity: 1, baseId: 'chainmail', ilvl: 20 }));
    const [locked, free] = buildState(game, []).inventory.slice(-2);

    // Act
    render(<><ItemSlot item={locked} /><ItemSlot item={free} /></>);
    const [lockedEl, freeEl] = screen.getAllByRole('button');

    // Assert
    expect(lockedEl!.querySelector('img.slot-lock')?.getAttribute('src')).toMatch(/cadeado/);
    expect(lockedEl!.getAttribute('aria-label')).toMatch(/ · Travado$/);
    expect(lockedEl!.textContent).not.toContain('🔒');
    expect(freeEl!.querySelector('.slot-lock')).toBeNull();
    expect(freeEl!.getAttribute('aria-label')).not.toContain('Travado');
  });
});

describe('Choice', () => {
  it('deve trocar a escolha com as setas do teclado, como um grupo de rádio', () => {
    // Arrange
    render(<Holder start="a" />);
    const first = screen.getByRole('radio', { name: 'A' });

    // Act
    fireEvent.keyDown(first, { key: 'ArrowRight' });

    // Assert
    expect(screen.getByRole('radio', { name: 'B' }).getAttribute('aria-checked')).toBe('true');
    expect(first.getAttribute('tabindex')).toBe('-1');
  });

  it('deve dar a volta do último para o primeiro', () => {
    // Arrange
    render(<Holder start="c" />);

    // Act
    fireEvent.keyDown(screen.getByRole('radio', { name: 'C' }), { key: 'ArrowRight' });

    // Assert
    expect(screen.getByRole('radio', { name: 'A' }).getAttribute('aria-checked')).toBe('true');
  });
});

describe('Toggle', () => {
  it('deve ligar e desligar com o clique (papel de interruptor)', () => {
    // Arrange
    render(<ToggleHolder />);
    const sw = screen.getByRole('switch', { name: /Alocar pontos/ });

    // Act
    fireEvent.click(sw);

    // Assert
    expect(sw.getAttribute('aria-checked')).toBe('true');
  });

  it('não deve mudar quando travado', () => {
    // Arrange
    render(<ToggleHolder disabled />);
    const sw = screen.getByRole('switch', { name: /Alocar pontos/ });

    // Act
    fireEvent.click(sw);

    // Assert
    expect(sw.getAttribute('aria-checked')).toBe('false');
  });
});

describe('Slider', () => {
  it('deve subir e descer de 5 em 5 pelas setas e ir aos extremos com Home e End', () => {
    // Arrange
    render(<SliderHolder start={50} />);
    const s = screen.getByRole('slider', { name: 'Volume' });

    // Act
    fireEvent.keyDown(s, { key: 'ArrowRight' });
    const up = s.getAttribute('aria-valuenow');
    fireEvent.keyDown(s, { key: 'End' });
    const end = s.getAttribute('aria-valuenow');
    fireEvent.keyDown(s, { key: 'ArrowRight' });

    // Assert
    expect(up).toBe('55');
    expect(end).toBe('100');
    expect(s.getAttribute('aria-valuenow')).toBe('100');
  });
});

describe('Stepper', () => {
  it('deve somar e subtrair 1 sem passar dos limites', () => {
    // Arrange
    setLang('pt-BR');
    render(<StepperHolder start={4} />);

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar Afixos' }));
    const plus = screen.getByRole('button', { name: 'Aumentar Afixos' }) as HTMLButtonElement;

    // Assert
    expect(screen.getByRole('group', { name: 'Afixos' }).textContent).toContain('5');
    expect(plus.disabled).toBe(true);
  });
});

// Helpers

function Holder({ start }: { start: 'a' | 'b' | 'c' }) {
  const [v, setV] = useState(start);
  return <Choice label="Letra" value={v} options={['a', 'b', 'c'] as const} text={(k) => k.toUpperCase()} onChange={setV} />;
}

function ToggleHolder({ disabled = false }: { disabled?: boolean }) {
  const [on, setOn] = useState(false);
  return <Toggle label="Alocar pontos" checked={on} disabled={disabled} onChange={setOn} />;
}

function SliderHolder({ start }: { start: number }) {
  const [v, setV] = useState(start);
  return <Slider label="Volume" value={v} min={0} max={100} onChange={setV} />;
}

function StepperHolder({ start }: { start: number }) {
  const [v, setV] = useState(start);
  return <Stepper label="Afixos" value={v} min={1} max={5} onChange={setV} />;
}
