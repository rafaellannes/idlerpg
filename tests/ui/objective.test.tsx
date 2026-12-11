// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';
import { openWindow } from '../../src/ui/nav';
import { itemTitle } from '../../src/ui/format';
import { merchantFocus } from '../../src/ui/panels/merchant';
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

  it('deve dizer para onde o herói vai, o que falta e o que fazer quando a próxima área o segura', () => {
    // Arrange
    const state = withObjective({
      key: 'obj.zoneHeld', params: { zone: 'z2' },
      missing: [{ key: 'dps', have: 18, need: 28 }, { key: 'life', have: 170, need: 260 }],
      hint: { key: 'hint.equip', params: { slot: 'weapon' } },
    });

    // Act
    render(<Objective state={state} />);

    // Assert
    expect(screen.getByText('Para ir ao Salão da Geada:')).toBeTruthy();
    expect(screen.getByText('Falta: DPS 18/28 · Vida 170/260 — equipe a peça melhor (Arma)')).toBeTruthy();
  });

  it('deve traduzir a resistência da dica', () => {
    // Arrange
    const state = withObjective({
      key: 'obj.circle', params: { n: 2 }, missing: [{ key: 'resLight', have: 2, need: 5 }],
      hint: { key: 'hint.res', params: { res: 'resLight' } },
    });

    // Act
    render(<Objective state={state} />);

    // Assert
    expect(screen.getByText('Falta: Res. raio 2%/5% — procure peça com resistência a raio')).toBeTruthy();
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

describe('caminhos da dica', () => {
  const bench = { tool: 'reforge' as const, itemId: 'i1', slot: 'weapon' as const, have: 2 };

  it('deve mostrar o caminho da Bancada com a ferramenta, a peça e quanto há', () => {
    renderWithRuntime({ bench, shop: null, best: 'bench' }, []);

    expect(screen.getByRole('button', { name: 'ou melhore na Bancada: Reforja de Arma (Martelos: 2)' })).toBeTruthy();
  });

  it('deve abrir a Bancada na peça sugerida ao tocar', async () => {
    const sent: Command[] = [];
    renderWithRuntime({ bench, shop: null, best: 'bench' }, sent);

    fireEvent.click(screen.getByRole('button'));

    expect(sent).toContainEqual({ type: 'benchSelect', itemId: 'i1' });
    expect(openWindow.value).toBe('bench');
  });

  it('deve mostrar a compra do Mercador e abri-lo na peça ao tocar', () => {
    const sent: Command[] = [];
    const item = itemOnSale();
    renderWithRuntime({ bench: null, best: 'shop', shop: { src: 'stock', area: 'z1', index: 2, price: 320, stat: 'life', gain: 40, item } }, sent);

    const button = screen.getByRole('button', { name: `ou compre no Mercador: ${itemTitle(item)} (+40 Vida, 320 de ouro)` });
    fireEvent.click(button);

    expect(sent).toContainEqual({ type: 'shopView', area: 'z1' });
    expect(merchantFocus.value).toEqual({ src: 'stock', index: 2 });
    expect(openWindow.value).toBe('merchant');
  });

  it('deve dizer de onde vêm os materiais, sem botão', () => {
    renderWithRuntime({ bench: { tool: null }, shop: null, best: 'bench' }, []);

    expect(screen.getByText('Martelos caem de monstros, mais dos raros e do chefe')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

// Helpers

function itemOnSale() {
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  return buildState(g, []).equipment.weapon!;
}

function renderWithRuntime(paths: NonNullable<StateSnapshot['objective']['paths']>, sent: Command[]) {
  openWindow.value = null;
  const client = { send: (cmd: Command): Promise<CommandResult> => { sent.push(cmd); return Promise.resolve({ ok: true }); } } as unknown as GameClient;
  const state = withObjective({ key: 'obj.zoneHeld', params: { zone: 'z2' }, missing: [{ key: 'life', have: 170, need: 260 }], paths });
  return render(<RuntimeProvider value={{ client, sfx: null }}><Objective state={state} /></RuntimeProvider>);
}

function withObjective(o: Partial<StateSnapshot['objective']> & Pick<StateSnapshot['objective'], 'key' | 'params'>): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  const state = buildState(g, []);
  return { ...state, objective: { missing: [], bar: null, short: false, hint: null, paths: null, ...o } };
}
