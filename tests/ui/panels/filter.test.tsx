// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../../src/bridge/protocol';
import type { StateSnapshot } from '../../../src/bridge/snapshots';
import { has, setLang } from '../../../src/i18n';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState } from '../../../src/sim/snapshot';
import { FilterPanel, FilterPresets } from '../../../src/ui/panels/filter';
import { RuntimeProvider, type GameClient } from '../../../src/ui/runtime';
import { makeItem } from '../../sim/helpers';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

/** Tela do Filtro (F10c): portões de regra, os últimos itens nos três destinos e quem decidiu, tudo do worker. */
describe('FilterPanel: regras como portões', () => {
  it('mostra as regras do filtro em uso, sem controle nativo do navegador', () => {
    // Arrange
    const state = hero((g) => g.apply({ type: 'setFilter', preset: 'balanced' }));

    // Act
    const { container } = renderPanel(state, fakeClient().client);

    // Assert
    expect(container.querySelectorAll('.fl-portoes > li')).toHaveLength(state.filter.active.rules.length);
    expect(container.querySelectorAll('select, input').length).toBe(0);
  });

  it('mexer numa regra de um filtro pronto manda o Personalizado com a regra mudada', () => {
    // Arrange
    const state = hero((g) => g.apply({ type: 'setFilter', preset: 'beginner' }));
    const { client, sent } = fakeClient();
    renderPanel(state, client);

    // Act: a regra 1 do Iniciante guarda Encantado ou melhor; liga o Comum nela
    fireEvent.click(screen.getByRole('button', { name: 'Comum (regra 1)' }));

    // Assert
    expect(sent).toEqual([{ type: 'setFilter', preset: 'custom', custom: { rules: [{ action: 'keep' }], fallback: 'disenchant' } }]);
  });

  it('o tier começa em T3; a ação da regra é uma escolha em três ícones', () => {
    // Arrange
    const state = hero((g) => g.apply({ type: 'setFilter', preset: 'custom', custom: { rules: [{ minRarity: 1, action: 'keep' }], fallback: 'sell' } }));
    const { client, sent } = fakeClient();
    renderPanel(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /pedir afixo de tier alto/ }));
    fireEvent.click(screen.getByRole('radiogroup', { name: 'Ação da regra 1' }).querySelector<HTMLElement>('[aria-label="Desmanchar"]')!);

    // Assert
    expect(sent[0]).toEqual({ type: 'setFilter', preset: 'custom', custom: { rules: [{ minRarity: 1, tierAtMost: 3, tierCount: 1, action: 'keep' }], fallback: 'sell' } });
    expect(sent[1]).toEqual({ type: 'setFilter', preset: 'custom', custom: { rules: [{ minRarity: 1, action: 'disenchant' }], fallback: 'sell' } });
  });

  it('subir, tirar e acrescentar regras mandam a lista nova', () => {
    // Arrange
    const rules = [{ minRarity: 2, action: 'keep' as const }, { maxRarity: 0, action: 'sell' as const }];
    const state = hero((g) => g.apply({ type: 'setFilter', preset: 'custom', custom: { rules, fallback: 'disenchant' } }));
    const { client, sent } = fakeClient();
    renderPanel(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Subir a regra 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tirar a regra 1' }));
    fireEvent.click(screen.getByRole('button', { name: '+ regra' }));

    // Assert
    expect(sent.map((c) => (c.type === 'setFilter' ? c.custom?.rules : null))).toEqual([
      [rules[1], rules[0]], [rules[1]], [...rules, { minRarity: 1, action: 'keep' }],
    ]);
  });
  it('toda ficha de raridade ligada muda a regra ao ser desligada, inclusive a do meio (a faixa continua contínua)', () => {
    // Arrange: todas as faixas contínuas de Comum a Primoroso
    const ranges: [number, number][] = [[0, 0], [0, 1], [0, 2], [1, 1], [1, 2], [2, 2]];
    const names = ['Comum', 'Encantado', 'Primoroso'];
    for (const [lo, hi] of ranges) {
      for (let x = lo; x <= hi; x++) {
        if (lo === hi) continue; // a única ligada não se desliga
        const rule = { ...(lo > 0 ? { minRarity: lo } : {}), ...(hi < 2 ? { maxRarity: hi } : {}), action: 'keep' as const };
        const state = hero((g) => g.apply({ type: 'setFilter', preset: 'custom', custom: { rules: [rule], fallback: 'sell' } }));
        const { client, sent } = fakeClient();
        renderPanel(state, client);

        // Act
        fireEvent.click(screen.getByRole('button', { name: `${names[x]} (regra 1)` }));

        // Assert: a raridade clicada sai da faixa e a faixa nova não é vazia
        const got = sent[0]?.type === 'setFilter' ? sent[0].custom?.rules[0] : undefined;
        const gotLo = got?.minRarity ?? 0;
        const gotHi = got?.maxRarity ?? 2;
        expect({ lo, hi, x, out: x < gotLo || x > gotHi, ok: gotLo <= gotHi }).toEqual({ lo, hi, x, out: true, ok: true });
        cleanup();
      }
    }
  });
});

describe('FilterPanel: regra em palavras e condições mortas', () => {
  it('cada regra tem a frase curta; "1 afixo" e "qualquer tier" dizem o estado em texto e em aria', () => {
    // Arrange
    const state = hero((g) => g.apply({ type: 'setFilter', preset: 'balanced' }));

    // Act
    const { container } = renderPanel(state, fakeClient().client);

    // Assert
    expect([...container.querySelectorAll('.fl-frase > span:first-child')].map((e) => e.textContent)).toEqual([
      'Primoroso de qualquer tier → Guardar',
      'Encantado com pelo menos 1 afixo T2 ou melhor → Guardar',
      'Encantado de qualquer tier → Desmanchar',
    ]);
    expect(screen.getByRole('button', { name: /Regra 2: 1 afixo\(s\) nesse tier/ }).textContent).toBe('1 afixo');
    expect(screen.getByRole('button', { name: /Regra 1: qualquer tier/ }).getAttribute('aria-pressed')).toBe('false');
  });

  it('a condição que o worker marca morta fica apagada e diz o motivo; a regra toda morta também', () => {
    // Arrange: a regra 2 tem o Primoroso morto (a 1 já pega) e a 3 só tem "melhor" (a regra fixa guarda antes)
    const rules = [{ minRarity: 2, action: 'keep' as const }, { minRarity: 1, action: 'disenchant' as const }, { better: true, action: 'keep' as const }];
    const state = hero((g) => g.apply({ type: 'setFilter', preset: 'custom', custom: { rules, fallback: 'sell' } }));

    // Act
    const { container } = renderPanel(state, fakeClient().client);

    // Assert
    const star = screen.getByRole('button', { name: 'Primoroso (regra 2)' });
    expect(star.classList.contains('morta')).toBe(true);
    expect(star.getAttribute('aria-description')).toBe('a regra 1 já pega estes');
    expect(screen.getByRole('button', { name: 'Encantado (regra 2)' }).classList.contains('morta')).toBe(false);
    const gates = container.querySelectorAll('.fl-portoes > li');
    expect(gates[1]!.textContent).toContain('★ não muda nada: a regra 1 já pega estes');
    expect([...gates].map((g) => g.classList.contains('morta'))).toEqual([false, false, true]);
    expect(gates[2]!.textContent).toContain('Esta regra nunca decide');
    expect(gates[2]!.querySelector('.fl-frase > span')!.textContent).toBe('Comum de qualquer tier melhor que o equipado → Guardar');
  });

  it('a frase cita só as raridades que ficam valendo (as mortas saem dela)', () => {
    // Arrange: a regra 2 tem as três ligadas, mas ◆ e ★ já são pegos pela regra 1
    const state = hero((g) => g.apply({ type: 'setFilter', preset: 'custom', custom: { rules: [{ minRarity: 1, action: 'keep' }, { action: 'disenchant' }], fallback: 'sell' } }));

    // Act
    const { container } = renderPanel(state, fakeClient().client);

    // Assert
    expect(container.querySelectorAll('.fl-frase > span:first-child')[1]!.textContent).toBe('Comum de qualquer tier → Desmanchar');
  });
});

describe('FilterPanel: prévia dos últimos itens', () => {
  it('cada item cai no destino que o worker decidiu e diz qual regra decidiu', () => {
    // Arrange
    const state = hero((g) => {
      g.apply({ type: 'setFilter', preset: 'custom', custom: { rules: [{ minRarity: 1, action: 'keep' }], fallback: 'disenchant' } });
      g.receiveItem(null, makeItem({ rarity: 1 }), 0, 0);
      g.receiveItem(null, makeItem({ rarity: 0 }), 0, 0);
    });

    // Act
    const { container } = renderPanel(state, fakeClient().client);

    // Assert
    expect(container.querySelectorAll('.d-keep .fl-it')).toHaveLength(1);
    expect(container.querySelectorAll('.d-disenchant .fl-it')).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Regra 1 decidiu: Guardar/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Nenhuma regra casou: Desmanchar/ })).toBeTruthy();
  });

  it('o item que mudou de destino mantém a queda pelo tempo da animação, mesmo com snapshots novos no meio', () => {
    // Arrange: um Encantado guardado; o filtro novo desmancha tudo
    setLang('pt-BR');
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.apply({ type: 'skipOnboarding' });
    vi.spyOn(g as unknown as { isBetter: () => boolean }, 'isBetter').mockReturnValue(false);
    g.apply({ type: 'setFilter', preset: 'custom', custom: { rules: [{ minRarity: 1, action: 'keep' }], fallback: 'disenchant' } });
    g.receiveItem(null, makeItem({ rarity: 1 }), 0, 0);
    const before = buildState(g, []);
    g.apply({ type: 'setFilter', preset: 'custom', custom: { rules: [], fallback: 'disenchant' } });
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const { client } = fakeClient();
    const { container, rerender } = renderPanel(before, client);
    const view = (s: StateSnapshot) => <RuntimeProvider value={{ client, sfx: null }}><FilterPanel state={s} /></RuntimeProvider>;

    // Act: o snapshot com o destino novo e, 250 ms depois, outro snapshot igual
    rerender(view(buildState(g, [])));
    const caiu = container.querySelectorAll('.d-disenchant .fl-it.chegou').length;
    now += 250;
    rerender(view(buildState(g, [])));
    const aindaCaindo = container.querySelectorAll('.d-disenchant .fl-it.chegou').length;
    now += 300;
    rerender(view(buildState(g, [])));
    const parou = container.querySelectorAll('.fl-it.chegou').length;

    // Assert
    expect({ caiu, aindaCaindo, parou }).toEqual({ caiu: 1, aindaCaindo: 1, parou: 0 });
  });

  it('os três números são o rendimento por hora que o worker mandou', () => {
    // Arrange
    const state = hero();
    state.filter.perHour = { keep: 12, gold: 3400, ash: 90, minutes: 8 };

    // Act
    const { container } = renderPanel(state, fakeClient().client);

    // Assert
    const shown = [...container.querySelectorAll('.numero b .num')].map((b) => b.textContent);
    expect(shown).toHaveLength(3);
    expect(shown[0]).toBe('12');
    expect(shown[2]).toBe('90');
  });
});

describe('FilterPresets', () => {
  it('escolher um filtro pronto manda a escolha ao worker', () => {
    // Arrange
    const state = hero();
    const { client, sent } = fakeClient();
    render(<RuntimeProvider value={{ client, sfx: null }}><FilterPresets state={state} /></RuntimeProvider>);

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /^Estrito/ }));

    // Assert
    expect(sent).toEqual([{ type: 'setFilter', preset: 'strict' }]);
  });

  it('toda chave de texto montada em tempo de execução existe', () => {
    setLang('pt-BR');
    const keys = [...['beginner', 'balanced', 'strict', 'custom'].flatMap((p) => [`filter.preset.${p}`, `filter.presetDesc.${p}`]),
      ...['keep', 'sell', 'disenchant'].map((a) => `filter.action.${a}`), ...[0, 1, 2, 3].map((r) => `rarity.${r}`)];
    expect(keys.filter((k) => !has(k))).toEqual([]);
  });
});

function hero(setup: (g: Game) => void = () => undefined): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  vi.spyOn(g as unknown as { isBetter: () => boolean }, 'isBetter').mockReturnValue(false);
  setup(g);
  return buildState(g, []);
}

function fakeClient(): { client: GameClient; sent: Command[] } {
  const sent: Command[] = [];
  const client: GameClient = {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (cmd: Command): Promise<CommandResult> => { sent.push(cmd); return Promise.resolve({ ok: true }); },
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
  return { client, sent };
}

function renderPanel(state: StateSnapshot, client: GameClient) {
  return render(<RuntimeProvider value={{ client, sfx: null }}><FilterPanel state={state} /></RuntimeProvider>);
}
