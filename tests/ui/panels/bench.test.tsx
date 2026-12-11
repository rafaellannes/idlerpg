// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../../src/bridge/protocol';
import type { StateSnapshot } from '../../../src/bridge/snapshots';
import { setLang, t } from '../../../src/i18n';
import { DATA } from '../../../src/sim/data';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState } from '../../../src/sim/snapshot';
import { BenchPanel, FORGE_SFX, REVEAL_MS, resetBenchTool } from '../../../src/ui/panels/bench';
import type { Sfx } from '../../../src/audio/sfx';
import { prefs, setPrefs } from '../../../src/ui/prefs';
import { RuntimeProvider, type GameClient } from '../../../src/ui/runtime';
import { makeItem } from '../../sim/helpers';
import { generateUnique } from '../../../src/sim/items';
import { affixText, rarityLabel } from '../../../src/ui/format';

afterEach(() => {
  cleanup();
  resetBenchTool();
});

describe('BenchPanel: a forja (esqueleto aprovado, docs/auditoria/2026-12-10-ui/prototipo-bancada)', () => {
  it('sem peça na bigorna, a arma sobe sozinha (benchSelect)', () => {
    // Arrange
    const { state, weaponId } = forge(false);
    const { client, sent } = fakeClient();

    // Act
    renderBench(state, client);

    // Assert
    expect(sent).toContainEqual({ type: 'benchSelect', itemId: weaponId });
  });

  it('clicar numa peça embaixo a põe na bigorna (benchSelect)', () => {
    // Arrange
    const { state } = forge(true, (g) => g.char!.inventory.push(makeItem({ rarity: 1, baseId: 'hand_axe', ilvl: 12 })));
    const bagId = state.inventory[0]!.id;
    const { client, sent } = fakeClient();
    renderBench(state, client);

    // Act
    fireEvent.click(document.querySelector<HTMLElement>(`.bc-pecas [data-item="${bagId}"]`)!);

    // Assert
    expect(sent).toContainEqual({ type: 'benchSelect', itemId: bagId });
  });

  it('as peças separam o que está na heroína do que está na bolsa, e a da bigorna fica marcada', () => {
    // Arrange
    const { state, weaponId } = forge(true, (g) => g.char!.inventory.push(makeItem({ rarity: 1, baseId: 'hand_axe', ilvl: 12 })));

    // Act
    renderBench(state, fakeClient().client);

    // Assert
    const worn = document.querySelector<HTMLElement>('.g-heroina')!;
    const bag = document.querySelector<HTMLElement>('.g-bolsa')!;
    expect(worn.querySelector(`[data-item="${weaponId}"]`)?.getAttribute('aria-pressed')).toBe('true');
    expect(bag.querySelectorAll('.item').length).toBe(1);
  });

  it('cada ferramenta da prateleira diz o material e quanto o jogador tem', () => {
    // Arrange
    const { state } = forge();

    // Act
    renderBench(state, fakeClient().client);

    // Assert
    expect(screen.getByRole('radio', { name: 'Polimento: Óleo de Polimento, tem 3' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /^Têmpera: Cinza Arcana, tem/ })).toBeTruthy();
  });

  it('a prateleira anda com as setas, como um grupo de rádio', () => {
    // Arrange
    const { state } = forge();
    renderBench(state, fakeClient().client);
    const polish = screen.getByRole('radio', { name: /^Polimento/ });

    // Act
    fireEvent.keyDown(polish, { key: 'ArrowDown' });

    // Assert
    expect(screen.getByRole('radio', { name: /^Têmpera/ }).getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: /^Têmpera/ }));
  });

  it('com o foco numa ferramenta, a carta dela mostra a receita (o que fazia a aba Receitas)', () => {
    // Arrange
    const { state } = forge();
    renderBench(state, fakeClient().client);
    const temper = screen.getByRole('radio', { name: /^Têmpera/ });

    // Act
    fireEvent.focus(temper);

    // Assert
    expect(screen.getByRole('tooltip').textContent).toContain(t('recipeDesc.temper'));
    expect(temper.getAttribute('aria-describedby')).toBe('carta-bancada');
  });

  it('Polimento: a chance de cada valor subir aparece ao lado do afixo, e o botão e a peça usam o Óleo', () => {
    // Arrange
    const { state, weaponId } = forge();
    const { client, sent } = fakeClient();
    renderBench(state, client);
    const chance = Math.round(state.bench!.polish.find((p) => p.id === state.bench!.item.affixes[0]!.id)!.improve * 100);

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Usar o Óleo de Polimento' }));
    fireEvent.click(screen.getByRole('button', { name: /^Peça na bigorna/ }));

    // Assert
    expect(document.querySelectorAll('.bc-carta .bc-chance')[state.bench!.item.implicits.length]!.textContent).toContain(`${chance}%`);
    expect(sent.filter((c) => c.type === 'craft')).toEqual([
      { type: 'craft', recipe: 'polish', itemId: weaponId },
      { type: 'craft', recipe: 'polish', itemId: weaponId },
    ]);
  });

  it('sem material, bater na peça não pede a forja e o botão fica apagado', () => {
    // Arrange
    const { state } = forge(true, (g) => g.eco.spend([{ kind: 'polish', amount: 3 }], 'teste'));
    const { client, sent } = fakeClient();
    renderBench(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Peça na bigorna/ }));

    // Assert
    expect(sent.filter((c) => c.type === 'craft')).toEqual([]);
    expect((screen.getByRole('button', { name: 'Usar o Óleo de Polimento' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole('radio', { name: /^Polimento/ }).classList.contains('falta')).toBe(true);
  });

  it('Têmpera: mostra o dano antes e depois e a prévia nos três números (a peça está na heroína)', () => {
    // Arrange
    const { state } = forge(true, () => undefined, 'exile_blade');
    renderBench(state, fakeClient().client);
    const d = state.bench!.temper!.delta!;

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /^Têmpera/ }));

    // Assert
    expect(screen.getByText(/^Dano .* → /)).toBeTruthy();
    expect(d.dps).toBeGreaterThan(0);
    expect(document.querySelector('.n-dano .delta')!.textContent).toBe(`▲${d.dps}`);
  });

  it('o resultado da forja aparece nos três números só depois de forjar, não ao abrir a tela', () => {
    // Arrange
    const id = { v: '' };
    const g0 = forgeGame(true, () => undefined, 'exile_blade');
    id.v = g0.char!.equipment.weapon!.id;
    const before = buildState(g0, []);
    g0.apply({ type: 'craft', recipe: 'temper', itemId: id.v });
    const after = buildState(g0, []);
    const { client } = fakeClient();

    // Act
    const { rerender } = renderBench(before, client);
    const quiet = document.querySelector('.n-dano .delta')!.className;
    rerender(<RuntimeProvider value={{ client, sfx: null }}><BenchPanel state={after} /></RuntimeProvider>);

    // Assert
    expect(quiet).toContain('vazia');
    expect(document.querySelector('.n-dano .delta')!.textContent).toBe(`▲${after.bench!.last!.delta!.dps}`);
    expect(document.querySelector('.bc-peca-arte')!.classList.contains('golpe')).toBe(true);
  });

  it('depois de forjar, o foco do teclado fica na peça e os afixos que mudaram aparecem', () => {
    // Arrange
    vi.useFakeTimers();
    const g = forgeGame();
    const id = g.char!.equipment.weapon!.id;
    const before = buildState(g, []);
    g.apply({ type: 'craft', recipe: 'polish', itemId: id });
    const after = buildState(g, []);
    const { client } = fakeClient();
    const { rerender } = renderBench(before, client);
    const piece = screen.getByRole('button', { name: /^Peça na bigorna/ });
    piece.focus();

    // Act
    rerender(<RuntimeProvider value={{ client, sfx: null }}><BenchPanel state={after} /></RuntimeProvider>);
    act(() => { vi.advanceTimersByTime(REVEAL_MS * 10); });
    vi.useRealTimers();

    // Assert
    const changed = after.bench!.item.affixes.filter((a, i) => a.value !== before.bench!.item.affixes[i]!.value).length;
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Peça na bigorna/ }));
    expect(changed).toBeGreaterThan(0);
    expect(document.querySelectorAll('.bc-afixos li:not(.implicito).bc-revela, .bc-afixos li:not(.implicito) .bc-revela').length).toBe(changed);
    // Polimento: o mesmo afixo com outro valor, então o de antes aparece riscado embaixo
    expect(document.querySelectorAll('.bc-revela .bc-antes').length).toBe(after.bench!.last!.reveal.length);
  });

  it('ao abrir a tela com uma forja antiga, nada pisca nem mostra ▲', () => {
    // Arrange
    const { state } = forge(true, (g) => { g.apply({ type: 'craft', recipe: 'polish', itemId: g.char!.equipment.weapon!.id }); });

    // Act
    renderBench(state, fakeClient().client);

    // Assert
    expect(state.bench!.last).not.toBeNull();
    expect(document.querySelector('.bc-peca-arte')!.classList.contains('golpe')).toBe(false);
    expect(document.querySelectorAll('.bc-afixos .bc-revela, .bc-afixos .bc-espera, .bc-saiu').length).toBe(0);
  });

  it('Afinar: o afixo que pode subir vira botão e um clique afina esse afixo', () => {
    // Arrange
    const { state, weaponId } = forge();
    const { client, sent } = fakeClient();
    renderBench(state, client);
    const target = state.bench!.refine.find((r) => r.ok)!;

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /^Afinar/ }));
    fireEvent.click(screen.getAllByRole('button', { name: /^Afinar .*: T\d → T\d$/ })[state.bench!.refine.filter((r) => r.ok).indexOf(target)]!);

    // Assert
    expect(sent).toContainEqual({ type: 'craft', recipe: 'refine', itemId: weaponId, affixId: target.affixId });
    expect((screen.getByRole('button', { name: 'Escolha o afixo acima' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('Afinar: afixo no teto do nível do item não pulsa nem vira botão', () => {
    // Arrange
    const { state } = forge(true, (g) => { for (const a of g.char!.equipment.weapon!.affixes) a.tier = 3; });
    renderBench(state, fakeClient().client);

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /^Afinar/ }));

    // Assert
    expect(screen.queryAllByRole('button', { name: /^Afinar / })).toEqual([]);
    expect(screen.getAllByText('teto').length).toBe(state.bench!.item.affixes.length);
  });

  it('Afinar: o Calor que o próximo uso pode gastar aparece listrado', () => {
    // Arrange
    const { state } = forge();
    renderBench(state, fakeClient().client);

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /^Afinar/ }));

    // Assert
    expect(document.querySelectorAll('.bc-chamas i.gasta').length).toBeGreaterThan(0);
    expect(screen.getByRole('meter').getAttribute('aria-label')).toMatch(/o próximo uso gasta até \d+/);
  });

  it('Reforja: o Grampo ao lado do afixo pede setClamp nesse afixo', () => {
    // Arrange
    const { state, weaponId } = forge();
    const { client, sent } = fakeClient();
    renderBench(state, client);
    const affix = state.bench!.item.affixes[1]!;

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /^Reforja/ }));
    fireEvent.click(screen.getAllByRole('button', { name: /^Prender com o Grampo/ })[1]!);

    // Assert
    expect(sent).toContainEqual({ type: 'setClamp', itemId: weaponId, affixId: affix.id });
  });

  it('Reforja: o afixo preso aparece preso e a prévia diz que ele fica', () => {
    // Arrange
    const { state } = forge(true, (g) => {
      const w = g.char!.equipment.weapon!;
      g.apply({ type: 'setClamp', itemId: w.id, affixId: w.affixes[0]!.id });
    });
    renderBench(state, fakeClient().client);

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /^Reforja/ }));

    // Assert
    expect(screen.getAllByRole('button', { name: /^Prender com o Grampo/ })[0]!.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText(/fica igual; os outros afixos saem/)).toBeTruthy();
  });

  it('a carta da peça mostra os espaços livres que a raridade ainda aceita', () => {
    // Arrange
    const { state } = forge();

    // Act
    renderBench(state, fakeClient().client);

    // Assert
    expect(screen.queryAllByText('espaço livre').length).toBe(state.bench!.maxAffixes - state.bench!.item.affixes.length);
  });

  it('Abrasado na bigorna: a etiqueta da peça, a mecânica dela e as ferramentas que ele recusa apagadas', () => {
    // Arrange
    const uid = DATA.uniques.uniques.find((u) => u.slot === 'weapon')!.id;
    const { state } = forge(true, (g) => {
      const u = generateUnique({ id: 'abrasado-teste', uniqueId: uid, seed: 7, level: 20, src: 'teste', tick: 0, era: 1 });
      g.char!.equipment.weapon = u;
      g.apply({ type: 'benchSelect', itemId: u.id });
    });

    // Act
    renderBench(state, fakeClient().client);

    // Assert
    expect(state.bench!.item.rarity).toBe(3);
    expect(document.querySelector('.bc-carta .carta-base')!.textContent).toContain(rarityLabel(state.bench!.item));
    expect(document.querySelector('.bc-carta .item-unique')).toBeTruthy();
    for (const tool of ['Ascensão', 'Reforja', 'Afinar']) expect(screen.getByRole('radio', { name: new RegExp(`^${tool}`) }).classList.contains('falta')).toBe(true);
    expect(screen.queryByRole('button', { name: /^Avivar por / })).toBeNull();
    expect(screen.getByText('esta peça não tem Calor')).toBeTruthy();
  });

  it('o Calor oferece Avivar com o preço quando a peça não está cheia, e pede a receita ao worker', () => {
    // Arrange
    const { state, weaponId } = forge(true, (g) => {
      g.char!.equipment.weapon!.heat = 0;
      g.eco.grant('gold', 1_000_000, 'teste');
    });
    const { client, sent } = fakeClient();
    renderBench(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Avivar por / }));

    // Assert
    expect(sent).toContainEqual({ type: 'craft', recipe: 'kindle', itemId: weaponId });
  });

  it('toda ferramenta tem nome, texto do botão e material com texto (chaves montadas em tempo de execução)', () => {
    // Arrange
    const tools = ['polish', 'temper', 'ascension', 'reforge', 'refine'];

    // Act
    const missing = tools.flatMap((k) => [`recipe.${k}`, `recipeDesc.${k}`, `bench.use.${k}`]).filter((k) => t(k) === k);

    // Assert
    expect(missing).toEqual([]);
  });
});

describe('BenchPanel: títulos em sequência (achado A5, heading-order)', () => {
  it('na forja nenhum título pula de nível abaixo do título da tela (h2)', () => {
    // Arrange
    const { state } = forge(true, (g) => { g.apply({ type: 'craft', recipe: 'temper', itemId: g.char!.equipment.weapon!.id }); });
    renderBench(state, fakeClient().client);

    // Act
    const levels = [2, ...[...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((h) => Number(h.tagName[1]))];

    // Assert
    const jumps = levels.flatMap((l, i) => (i > 0 && l > (levels[i - 1] ?? 2) + 1 ? [`h${levels[i - 1]} → h${l}`] : []));
    expect(jumps).toEqual([]);
  });
});

describe('BenchPanel: revelação da forja (skill game-feel, "Forge")', () => {
  const names = { ...FORGE_SFX };
  afterEach(() => {
    vi.useRealTimers();
    setPrefs({ reduceFx: false });
    Object.assign(FORGE_SFX, names);
  });

  it('usa os sons da F3: martelada, afixo revelado e T1', () => {
    expect(names).toEqual({ strike: 'forge', affix: 'affix', top: 'forgeT1' });
  });

  it('com movimento reduzido não há sequência de sons: só o T1, uma vez', () => {
    // Arrange
    setPrefs({ reduceFx: true });
    const { before, after, client } = reforged();
    after.bench!.last!.reveal[1]!.top = true;
    const calls: string[] = [];
    const sfx = { play: (name: string) => { calls.push(name); } } as unknown as Sfx;
    const { rerender } = render(<RuntimeProvider value={{ client, sfx }}><BenchPanel state={before} /></RuntimeProvider>);

    // Act
    rerender(<RuntimeProvider value={{ client, sfx }}><BenchPanel state={after} /></RuntimeProvider>);

    // Assert
    expect(calls).toEqual(['forgeT1']);
  });

  it('revela os afixos que a forja trouxe um a um, na ordem do worker, e o de antes fica riscado embaixo', () => {
    // Arrange
    vi.useFakeTimers();
    const { before, after, client } = reforged();
    const { rerender } = renderBench(before, client);
    const total = after.bench!.last!.reveal.length;

    // Act
    rerender(<RuntimeProvider value={{ client, sfx: null }}><BenchPanel state={after} /></RuntimeProvider>);
    const waiting = document.querySelectorAll('.bc-espera').length;
    // à espera, a linha mostra o que havia ali, apagado: o mesmo afixo antes, ou (no primeiro que entrou agora) o primeiro
    // dos que saíram; as linhas à espera estão na ordem da revelação
    const reveal = after.bench!.last!.reveal;
    const firstNew = reveal.findIndex((r) => !r.was);
    const rows = [...document.querySelectorAll('.bc-espera')].map((x) => x.textContent ?? '');
    act(() => { vi.advanceTimersByTime(REVEAL_MS); });
    const one = document.querySelectorAll('.bc-revela').length;
    act(() => { vi.advanceTimersByTime(REVEAL_MS * total); });

    // Assert
    expect(total).toBeGreaterThan(1);
    expect(waiting).toBe(total);
    expect(firstNew).toBeGreaterThanOrEqual(0);
    expect(rows[firstNew]).toContain(affixText(after.bench!.last!.gone[0]!));
    reveal.forEach((r, i) => { if (r.was) expect(rows[i]).toContain(affixText(r.was)); });
    expect(one).toBe(1);
    expect(document.querySelectorAll('.bc-revela').length).toBe(total);
    expect(document.querySelectorAll('.bc-espera').length).toBe(0);
    const firstId = after.bench!.last!.reveal[0]!.affixId;
    const first = [...after.bench!.item.implicits, ...after.bench!.item.affixes].find((a) => a.id === firstId)!;
    expect(document.querySelector('.bc-revela')!.textContent).toContain(affixText(first));
    const gone = after.bench!.last!.gone.length;
    expect(gone).toBeGreaterThan(0);
    expect(document.querySelectorAll('.bc-saiu').length).toBe(1);
    expect(document.querySelector('.bc-saiu')!.textContent).toContain(String(gone));
  });

  it('uma tecla ou um clique mostram todos de uma vez', () => {
    for (const skip of [() => fireEvent.keyDown(window, { key: ' ' }), () => fireEvent.pointerDown(document.body)]) {
      // Arrange
      vi.useFakeTimers();
      const { before, after, client } = reforged();
      const { rerender } = renderBench(before, client);
      rerender(<RuntimeProvider value={{ client, sfx: null }}><BenchPanel state={after} /></RuntimeProvider>);

      // Act
      act(() => { skip(); });

      // Assert
      expect(document.querySelectorAll('.bc-revela').length).toBe(after.bench!.last!.reveal.length);
      cleanup();
      vi.useRealTimers();
    }
  });

  it('com "Reduzir tremidas e flashes", nada espera: tudo aparece na hora', () => {
    // Arrange
    setPrefs({ reduceFx: true });
    const { before, after, client } = reforged();
    const { rerender } = renderBench(before, client);

    // Act
    rerender(<RuntimeProvider value={{ client, sfx: null }}><BenchPanel state={after} /></RuntimeProvider>);

    // Assert
    expect(prefs.peek().reduceFx).toBe(true);
    expect(document.querySelectorAll('.bc-espera').length).toBe(0);
    expect(document.querySelectorAll('.bc-revela').length).toBe(after.bench!.last!.reveal.length);
  });

  it('o T1 (top do worker) ganha o flash dele e o som dele; os outros sobem o tom a cada afixo', () => {
    // Arrange
    vi.useFakeTimers();
    const { before, after, client } = reforged();
    after.bench!.last!.reveal[1]!.top = true;
    const calls: [string, number, number][] = [];
    const sfx = { play: (name: string, delay = 0, semis = 0) => { calls.push([name, delay, semis]); } } as unknown as Sfx;
    const { rerender } = render(<RuntimeProvider value={{ client, sfx }}><BenchPanel state={before} /></RuntimeProvider>);

    // Act
    rerender(<RuntimeProvider value={{ client, sfx }}><BenchPanel state={after} /></RuntimeProvider>);
    act(() => { vi.advanceTimersByTime(REVEAL_MS * 10); });

    // Assert
    const n = after.bench!.last!.reveal.length;
    expect(document.querySelectorAll('.bc-revela.t1').length).toBe(1);
    expect(calls.map((c) => c[0])).toEqual(Array.from({ length: n }, (_, i) => (i === 1 ? 'forgeT1' : 'affix')));
    expect(calls.map((c) => c[2])).toEqual(Array.from({ length: n }, (_, i) => i * 2));
  });
});

// Helpers

/** Reforja na arma Primorosa: antes e depois da forja, com o cliente falso. */
function reforged(): { before: StateSnapshot; after: StateSnapshot; client: GameClient } {
  const g = forgeGame();
  g.eco.grant('reforge', 2, 'teste');
  const before = buildState(g, []);
  g.apply({ type: 'craft', recipe: 'reforge', itemId: g.char!.equipment.weapon!.id });
  return { before, after: buildState(g, []), client: fakeClient().client };
}

function forgeGame(select = true, after: (g: Game) => void = () => undefined, baseId = 'short_sword'): Game {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const w = makeItem({ rarity: 2, baseId, ilvl: 20 });
  g.char!.equipment.weapon = w;
  g.eco.grant('polish', 3, 'teste');
  g.eco.grant('gold', 10000, 'teste');
  g.eco.grant('ash', 100, 'teste');
  if (select) g.apply({ type: 'benchSelect', itemId: w.id });
  after(g);
  return g;
}

function forge(select = true, after: (g: Game) => void = () => undefined, baseId = 'short_sword'): { state: StateSnapshot; weaponId: string } {
  const g = forgeGame(select, after, baseId);
  return { state: buildState(g, []), weaponId: g.char!.equipment.weapon!.id };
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
