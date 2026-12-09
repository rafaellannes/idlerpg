// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/preact';
import { setLang } from '../../src/i18n';
import { signal } from '@preact/signals';
import { Game, newGameState } from '../../src/sim/game';

import { BottomBlock, GuideBubble, HeroCard, RoomTrail, chronText, rateText } from '../../src/ui/frame';
import { buildFrame, buildState } from '../../src/sim/snapshot';
import { fireEvent } from '@testing-library/preact';
import type { Command } from '../../src/bridge/protocol';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';

afterEach(() => cleanup());

describe('chronText', () => {
  it('deve anunciar o chefe vencido sem supor o gênero do nome (a Castelã saía "foi derrotado")', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    const got = ['frost_lady', 'jailer'].map((kind) => chronText({ id: 1, at: 0, key: 'chron.boss', params: { kind }, tone: 'boss' }));

    // Assert
    expect(got).toEqual(['Chefe vencido: Castelã Gélida', 'Chefe vencido: Carcereiro Ossudo']);
  });
});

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

describe('HeroCard', () => {
  it('deve mostrar o nível por extenso no cartão (o jogador não achava o nível)', () => {
    // Arrange
    setLang('pt-BR');
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    const state = buildState(g, []);

    // Act
    render(<RuntimeProvider value={{ client: idleClient(), sfx: null }}><HeroCard state={state} /></RuntimeProvider>);

    // Assert
    expect(screen.getByText('Nível 1')).toBeTruthy();
  });
});

describe('GuideBubble', () => {
  it('deve dizer o que fazer, com a tecla da janela, e oferecer pular no primeiro passo', () => {
    // Arrange
    setLang('pt-BR');
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.char!.attrPoints = 5;
    const state = buildState(g, []);
    const sent: Command[] = [];
    render(<RuntimeProvider value={{ client: idleClient(sent), sfx: null }}><GuideBubble state={state} /></RuntimeProvider>);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /Já conheço ARPG/ }));

    // Assert
    expect(screen.getByText(/abra Personagem \(C\)/i)).toBeTruthy();
    expect(sent).toEqual([{ type: 'skipOnboarding' }]);
  });
});

// Helpers

function idleClient(sent: Command[] = []): GameClient {
  return {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null),
    lastRoom: null, send: (cmd) => { sent.push(cmd); return Promise.resolve({ ok: true }); }, onFrame: () => () => undefined, save: () => undefined,
    wipe: () => undefined, report: () => Promise.resolve(''),
  };
}

describe('BottomBlock', () => {
  it('o globo da direita deve mostrar a Fúria do Guerreiro, e a mana vira a barra fina', () => {
    // Arrange
    setLang('pt-BR');
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.tick();
    const state = buildState(g, []);
    const client = idleClient();
    client.hud.value = { ...buildFrame(g)!, hero: { ...buildFrame(g)!.hero, fury: 30, furyMax: 100, mana: 12, maxMana: 40 } };

    // Act
    render(<RuntimeProvider value={{ client, sfx: null }}><BottomBlock state={state} /></RuntimeProvider>);

    // Assert
    const fury = screen.getByRole('meter', { name: 'Fúria' });
    expect(fury.getAttribute('aria-valuenow')).toBe('30');
    expect(screen.getByRole('meter', { name: /Mana/ }).getAttribute('aria-valuenow')).toBe('12');
  });
});
