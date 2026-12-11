// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { signal } from '@preact/signals';
import fc from 'fast-check';
import type { Command, CommandResult } from '../../../src/bridge/protocol';
import type { StateSnapshot } from '../../../src/bridge/snapshots';
import { setLang, t } from '../../../src/i18n';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState } from '../../../src/sim/snapshot';
import { BenchPanel, REVEAL_MS, resetBenchTool } from '../../../src/ui/panels/bench';
import type { Sfx } from '../../../src/audio/sfx';
import { setPrefs } from '../../../src/ui/prefs';
import { addPiece, makeBase, removePiece, toggleKeep, type CrucibleSel } from '../../../src/ui/panels/crucible';
import { RuntimeProvider, confirmRequest, type GameClient } from '../../../src/ui/runtime';
import { makeItem } from '../../sim/helpers';

afterEach(() => {
  cleanup();
  resetBenchTool();
  confirmRequest.value = null;
});

const EMPTY: CrucibleSel = { baseId: null, donorIds: [], keep: [] };

describe('Crisol: montar a seleção (só a lista de ids; quem valida é o worker)', () => {
  it('a primeira peça vira a base, as duas seguintes as doadoras, e a quarta não cabe', () => {
    // Arrange
    let sel: CrucibleSel | null = EMPTY;

    // Act
    for (const id of ['a', 'b', 'c']) sel = addPiece(sel!, id);
    const full = addPiece(sel!, 'd');

    // Assert
    expect(sel).toEqual({ baseId: 'a', donorIds: ['b', 'c'], keep: [] });
    expect(full).toBeNull();
  });

  it('tirar a base passa a coroa para a primeira doadora e leva as marcas da peça tirada', () => {
    // Arrange
    const sel: CrucibleSel = { baseId: 'a', donorIds: ['b', 'c'], keep: [{ itemId: 'a', affixId: 'x' }, { itemId: 'b', affixId: 'y' }] };

    // Act
    const out = removePiece(sel, 'a');

    // Assert
    expect(out).toEqual({ baseId: 'b', donorIds: ['c'], keep: [{ itemId: 'b', affixId: 'y' }] });
  });

  it('propriedade: qualquer sequência de cliques mantém no máximo 2 doadoras, sem repetir peça, e só marcas de peças no Crisol', () => {
    const ids = ['a', 'b', 'c', 'd'];
    const step = fc.oneof(
      fc.record({ k: fc.constant('add' as const), id: fc.constantFrom(...ids) }),
      fc.record({ k: fc.constant('remove' as const), id: fc.constantFrom(...ids) }),
      fc.record({ k: fc.constant('base' as const), id: fc.constantFrom(...ids) }),
      fc.record({ k: fc.constant('keep' as const), id: fc.constantFrom(...ids), affix: fc.constantFrom('x', 'y') }),
    );
    fc.assert(fc.property(fc.array(step, { maxLength: 30 }), (steps) => {
      let sel = EMPTY;
      for (const s of steps) {
        const inCr = sel.baseId === s.id || sel.donorIds.includes(s.id);
        if (s.k === 'add') sel = addPiece(sel, s.id) ?? sel;
        else if (s.k === 'remove') sel = removePiece(sel, s.id);
        else if (s.k === 'base') sel = makeBase(sel, s.id);
        else if (inCr) sel = toggleKeep(sel, s.id, s.affix);
      }
      const all = [sel.baseId, ...sel.donorIds].filter(Boolean);
      expect(sel.donorIds.length).toBeLessThanOrEqual(2);
      expect(new Set(all).size).toBe(all.length);
      if (!sel.baseId) expect(sel.donorIds).toEqual([]);
      for (const k of sel.keep) expect(all).toContain(k.itemId);
    }));
  });
});

describe('Crisol na Bancada (esqueleto aprovado, docs/auditoria/2026-12-10-ui/prototipo-crisol)', () => {
  it('pegar o Crisol e clicar numa espada da bolsa a põe como doadora (crucibleSet)', () => {
    // Arrange: a espada equipada já é a base
    const { g, state } = crucible((g, w) => g.apply({ type: 'crucibleSet', baseId: w, donorIds: [], keep: [] }));
    const donor = g.char!.inventory[0]!.id;
    const { client, sent } = fakeClient();
    renderBench(state, client);

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /^Crisol/ }));
    fireEvent.click(document.querySelector<HTMLElement>(`.bc-pecas [data-item="${donor}"]`)!);

    // Assert
    expect(sent).toContainEqual({ type: 'crucibleSet', baseId: state.crucible.sel.baseId, donorIds: [donor], keep: [] });
  });

  it('a peça que não entra fica apagada com o motivo do worker e o clique não manda nada', () => {
    // Arrange: um elmo não entra num Crisol de espada
    const { g, state } = crucible((g, w) => g.apply({ type: 'crucibleSet', baseId: w, donorIds: [], keep: [] }));
    const helm = g.char!.inventory.find((x) => x.baseId === 'iron_helm')!.id;
    const { client, sent } = fakeClient();
    renderBench(state, client);
    fireEvent.click(screen.getByRole('radio', { name: /^Crisol/ }));

    // Act
    const tile = document.querySelector<HTMLElement>(`.bc-pecas [data-item="${helm}"]`)!;
    fireEvent.click(tile);

    // Assert
    expect(tile.classList.contains('fora')).toBe(true);
    expect(tile.getAttribute('aria-label')).toContain(t('crucible.err.slot'));
    expect(sent.filter((c) => c.type === 'crucibleSet')).toEqual([]);
  });

  it('peça travada: o cadeado e "Travado" na lista da Bancada; no Crisol, como doadora (ela some), fica apagada com o motivo e o clique não manda nada', () => {
    // Arrange: a espada da bolsa travada, a equipada como base
    let donor = '';
    const { state } = crucible((g, w, d) => { donor = d; g.apply({ type: 'lock', itemId: d, locked: true }); g.apply({ type: 'crucibleSet', baseId: w, donorIds: [], keep: [] }); });
    const { client, sent } = fakeClient();
    renderBench(state, client);
    const onBench = document.querySelector<HTMLElement>(`.bc-pecas [data-item="${donor}"]`)!;
    const benchLabel = onBench.getAttribute('aria-label');
    const benchLock = onBench.querySelector('img.cadeado')?.getAttribute('src');

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /^Crisol/ }));
    const tile = document.querySelector<HTMLElement>(`.bc-pecas [data-item="${donor}"]`)!;
    fireEvent.click(tile);

    // Assert
    expect(benchLock).toMatch(/cadeado/);
    expect(benchLabel).toMatch(/ · Travado$/);
    expect(tile.querySelector('img.cadeado')).toBeTruthy();
    expect(tile.classList.contains('fora')).toBe(true);
    expect(tile.getAttribute('aria-label')).toContain(`Travado. ${t('crucible.err.locked')}`);
    expect(sent.filter((c) => c.type === 'crucibleSet')).toEqual([]);
  });

  it('peça travada como base entra no Crisol (a base não some), com o cadeado à vista', () => {
    // Arrange: Crisol vazio, a espada da bolsa travada
    let donor = '';
    const { state } = crucible((g, _w, d) => { donor = d; g.apply({ type: 'lock', itemId: d, locked: true }); g.apply({ type: 'crucibleSet', baseId: null, donorIds: [], keep: [] }); });
    const { client, sent } = fakeClient();
    renderBench(state, client);
    fireEvent.click(screen.getByRole('radio', { name: /^Crisol/ }));
    const tile = document.querySelector<HTMLElement>(`.bc-pecas [data-item="${donor}"]`)!;

    // Act
    fireEvent.click(tile);

    // Assert
    expect(tile.classList.contains('fora')).toBe(false);
    expect(tile.querySelector('img.cadeado')).toBeTruthy();
    expect(sent).toContainEqual({ type: 'crucibleSet', baseId: donor, donorIds: [], keep: [] });
  });

  it('marcar um afixo manda a seleção com ele; a chance de cada marcado e a de todos vêm do worker', () => {
    // Arrange
    const { state } = crucible((g, w, d) => g.apply({ type: 'crucibleSet', baseId: w, donorIds: [d], keep: [] }));
    const first = state.crucible.affixes[0]!;
    const { client, sent } = fakeClient();
    renderBench(state, client);
    fireEvent.click(screen.getByRole('radio', { name: /^Crisol/ }));

    // Act
    fireEvent.click(document.querySelector<HTMLElement>('button.cr-afixo')!);

    // Assert
    expect(sent).toContainEqual({ type: 'crucibleSet', baseId: state.crucible.sel.baseId, donorIds: state.crucible.sel.donorIds, keep: [{ itemId: first.itemId, affixId: first.affixId }] });
  });

  it('a prévia mostra a chance, de onde vem o resto por família, quem some e o custo; Fundir manda o recombine', () => {
    // Arrange: um afixo da base marcado; a doadora é Primorosa (pede confirmação)
    const { state } = crucible((g, w, d) => {
      const base = g.char!.equipment.weapon!;
      g.apply({ type: 'crucibleSet', baseId: w, donorIds: [d], keep: [{ itemId: w, affixId: base.affixes[0]!.id }] });
    });
    const p = state.crucible.preview!;
    const { client, sent } = fakeClient();
    renderBench(state, client);

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /^Crisol/ }));
    const prev = document.querySelector<HTMLElement>('.cr-previa')!;
    fireEvent.click(prev.querySelector<HTMLElement>('.acao-btn')!);

    // Assert
    expect(prev.textContent).toContain(t('bench.cr.prev.each', { p: `${Math.round(p.perAffix * 100)}%` }));
    expect(prev.querySelector('.cr-familias')?.textContent).toContain(`${t(`family.${p.families[0]!.family}`)} ${Math.round(p.families[0]!.chance * 100)}%`);
    expect(prev.querySelector('.cr-somem')?.textContent).toContain(t('bench.cr.prev.confirm'));
    expect(prev.textContent).toContain(String(p.costs[0]!.amount));
    expect(sent).toContainEqual({ type: 'recombine', baseId: state.crucible.sel.baseId, donorIds: state.crucible.sel.donorIds, keep: state.crucible.sel.keep });
  });

  it('doadora Primorosa: o worker pede confirmação, o jogo pergunta e o "sim" reenvia o recombine com confirm', async () => {
    // Arrange
    const { state } = crucible((g, w, d) => g.apply({ type: 'crucibleSet', baseId: w, donorIds: [d], keep: [] }));
    const { client, sent } = fakeClient({ ok: false, err: 'confirm.crucible', needsConfirm: true });
    renderBench(state, client);
    fireEvent.click(screen.getByRole('radio', { name: /^Crisol/ }));

    // Act
    fireEvent.click(document.querySelector<HTMLElement>('.cr-previa .acao-btn')!);
    await Promise.resolve(); await Promise.resolve();
    const ask = confirmRequest.value;
    ask?.onYes();

    // Assert
    expect(ask?.message).toBe(t('confirm.crucible'));
    expect(sent.at(-1)).toEqual({ type: 'recombine', baseId: state.crucible.sel.baseId, donorIds: state.crucible.sel.donorIds, keep: [], confirm: true });
  });

  it('só com a base, Fundir fica apagado e a prévia diz o que falta', () => {
    // Arrange
    const { state } = crucible((g, w) => g.apply({ type: 'crucibleSet', baseId: w, donorIds: [], keep: [] }));
    renderBench(state, fakeClient().client);

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /^Crisol/ }));

    // Assert
    const btn = document.querySelector<HTMLButtonElement>('.cr-previa .acao-btn')!;
    expect(btn.disabled).toBe(true);
    expect(document.querySelector('.cr-previa .bc-erro')?.textContent).toBe(t('crucible.err.noDonor'));
  });

  it('clicar na doadora a faz base; o × tira a peça do Crisol', () => {
    // Arrange
    const { state } = crucible((g, w, d) => g.apply({ type: 'crucibleSet', baseId: w, donorIds: [d], keep: [] }));
    const [w, d] = [state.crucible.sel.baseId!, state.crucible.sel.donorIds[0]!];
    const { client, sent } = fakeClient();
    renderBench(state, client);
    fireEvent.click(screen.getByRole('radio', { name: /^Crisol/ }));

    // Act
    fireEvent.click(document.querySelector<HTMLElement>('.cr-vaga.v1 .cr-vaga-peca')!);
    fireEvent.click(document.querySelector<HTMLElement>('.cr-vaga.v1 .cr-tirar')!);

    // Assert
    expect(sent).toContainEqual({ type: 'crucibleSet', baseId: d, donorIds: [w], keep: [] });
    expect(sent).toContainEqual({ type: 'crucibleSet', baseId: w, donorIds: [], keep: [] });
  });

  it('depois de fundir, a carta mostra o que veio, o que é novo e, riscado, o que não veio; "Fundir outra vez" volta à prévia', () => {
    // Arrange: marca um afixo da doadora (que pode não vir) e funde de verdade no jogo
    let base = '';
    let donor = '';
    const { g, state } = crucible((g, w, d) => {
      base = w; donor = d;
      const da = g.char!.inventory.find((x) => x.id === d)!;
      const wa = g.char!.equipment.weapon!;
      const free = da.affixes.find((a) => !wa.affixes.some((b) => b.id === a.id)) ?? da.affixes[0]!;
      g.apply({ type: 'crucibleSet', baseId: w, donorIds: [d], keep: [{ itemId: d, affixId: free.id }] });
    });
    const { client } = fakeClient();
    const view = renderBench(state, client);
    fireEvent.click(screen.getByRole('radio', { name: /^Crisol/ }));

    // Act
    expect(g.apply({ type: 'recombine', baseId: base, donorIds: [donor], keep: state.crucible.sel.keep, confirm: true }).ok).toBe(true);
    const after = buildState(g, []);
    view.rerender(<RuntimeProvider value={{ client, sfx: null }}><BenchPanel state={after} /></RuntimeProvider>);

    // Assert
    const last = after.crucible.last!;
    const card = document.querySelector<HTMLElement>('.cr-feito')!;
    expect(card).toBeTruthy();
    expect(card.querySelectorAll('.cr-afixo.veio').length).toBe(last.fate.filter((f) => f.outcome === 'kept').length);
    expect(card.querySelectorAll('.cr-afixo.novo').length).toBe(last.fate.filter((f) => f.outcome === 'new').length);
    expect(card.querySelectorAll('.cr-afixo.caiu s').length).toBe(last.fate.filter((f) => f.outcome === 'lost').length);
    expect(card.querySelectorAll('.cr-afixo').length).toBe(last.fate.length);
    fireEvent.click(screen.getByRole('button', { name: t('bench.cr.again') }));
    expect(document.querySelector('.cr-feito')).toBeNull();
  });
});

describe('Crisol: o som da fusão é o da forja (tabela "Forge" da F3), não o do drop', () => {
  afterEach(() => { vi.useRealTimers(); setPrefs({ reduceFx: false }); });

  it('o worker diz que a fusão deu T1 só quando entra um T1 que a base não tinha', () => {
    // Arrange
    const { g, after } = fused();
    const w = g.char!.equipment.weapon!;

    // Act
    const plain = after.crucible.last!.top;
    w.affixes[0]!.tier = 1;
    const withT1 = buildState(g, []).crucible.last!.top;

    // Assert
    // peças de nível 20 não sorteiam T1: a fusão sozinha não dá; um afixo que vira T1 depois dela dá
    expect(after.crucible.last!.item.affixes.some((a) => a.tier === 1)).toBe(false);
    expect(plain).toBe(false);
    expect(withT1).toBe(true);
  });

  it.each([
    { calm: false, top: false, now: ['forge'], later: [] },
    { calm: false, top: true, now: ['forge'], later: ['forgeT1'] },
    { calm: true, top: false, now: ['forge'], later: [] },
    { calm: true, top: true, now: ['forgeT1'], later: [] },
  ])('movimento reduzido $calm, T1 $top: toca $now e depois $later', ({ calm, top, now, later }) => {
    // Arrange
    vi.useFakeTimers();
    setPrefs({ reduceFx: calm });
    const { before, after, client } = fused();
    after.crucible.last!.top = top;
    const calls: string[] = [];
    const sfx = { play: (name: string) => { calls.push(name); } } as unknown as Sfx;
    const view = render(<RuntimeProvider value={{ client, sfx }}><BenchPanel state={before} /></RuntimeProvider>);
    fireEvent.click(screen.getByRole('radio', { name: /^Crisol/ }));
    calls.length = 0;

    // Act
    view.rerender(<RuntimeProvider value={{ client, sfx }}><BenchPanel state={after} /></RuntimeProvider>);
    const first = [...calls];
    vi.advanceTimersByTime(REVEAL_MS * 2);

    // Assert
    expect(first).toEqual(now);
    expect(calls.slice(first.length)).toEqual(later);
    expect(calls).not.toContain('drop2');
  });
});

/** Uma fusão feita: o estado antes (Crisol montado) e depois, com o jogo e o cliente falso. */
function fused(): { g: Game; before: StateSnapshot; after: StateSnapshot; client: GameClient } {
  let base = '';
  let donor = '';
  const { g, state } = crucible((g, w, d) => {
    base = w; donor = d;
    const da = g.char!.inventory.find((x) => x.id === d)!;
    const wa = g.char!.equipment.weapon!;
    const free = da.affixes.find((a) => !wa.affixes.some((b) => b.id === a.id)) ?? da.affixes[0]!;
    g.apply({ type: 'crucibleSet', baseId: w, donorIds: [d], keep: [{ itemId: d, affixId: free.id }] });
  });
  if (!g.apply({ type: 'recombine', baseId: base, donorIds: [donor], keep: state.crucible.sel.keep, confirm: true }).ok) throw new Error('fusão recusada');
  return { g, before: state, after: buildState(g, []), client: fakeClient().client };
}

/** Bancada com a espada Primorosa equipada, outra espada Primorosa e uma Encantada na bolsa, um elmo e Cinza de sobra. */
function crucible(setup: (g: Game, weapon: string, donor: string) => void): { g: Game; state: StateSnapshot } {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const w = makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 20 });
  g.char!.equipment.weapon = w;
  const d = makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 20 });
  g.char!.inventory.push(d, makeItem({ rarity: 1, baseId: 'short_sword', ilvl: 18 }), makeItem({ rarity: 1, baseId: 'iron_helm', ilvl: 18 }));
  g.eco.grant('ash', 1000, 'teste');
  g.eco.grant('gold', 10000, 'teste');
  g.apply({ type: 'benchSelect', itemId: w.id });
  setup(g, w.id, d.id);
  return { g, state: buildState(g, []) };
}

function fakeClient(reply: CommandResult = { ok: true }): { client: GameClient; sent: Command[] } {
  const sent: Command[] = [];
  const client: GameClient = {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (cmd: Command): Promise<CommandResult> => { sent.push(cmd); return Promise.resolve(reply); },
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
  return { client, sent };
}

function renderBench(state: StateSnapshot, client: GameClient) {
  return render(<RuntimeProvider value={{ client, sfx: null }}><BenchPanel state={state} /></RuntimeProvider>);
}
