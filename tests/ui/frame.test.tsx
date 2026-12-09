// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/preact';
import { setLang } from '../../src/i18n';
import { RoomTrail, rateText } from '../../src/ui/frame';

afterEach(() => cleanup());

describe('rateText', () => {
  it('deve mostrar o XP por hora já formatado ao lado da barra', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    const got = rateText(3, 1200, 'hud.rate.xp');

    // Assert
    expect(got).toMatch(/XP\/h$/);
  });

  it('deve ficar vazio enquanto o worker ainda não tem amostras', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    const got = rateText(0, 999, 'hud.rate.gold');

    // Assert
    expect(got).toBeNull();
  });
});

describe('RoomTrail', () => {
  it('deve levar o tempo no mapa e os abates, que antes ficavam num painel à parte', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    render(<RoomTrail room={1} rooms={4} seconds={83} kills={24} />);

    // Assert
    expect(screen.getByText('1:23 no mapa')).toBeTruthy();
    expect(screen.getByText('24 abates')).toBeTruthy();
  });
});
