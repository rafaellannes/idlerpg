// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, within } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../../src/bridge/protocol';
import type { CompareSlotView, StateSnapshot } from '../../../src/bridge/snapshots';
import { fmt, has, setLang, t } from '../../../src/i18n';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState } from '../../../src/sim/snapshot';
import { EQUIP_SLOTS, type Item } from '../../../src/sim/state';
import { itemIcon } from '../../../src/ui/icons';
import { onGameKey } from '../../../src/ui/keys';
import { EquipmentPanel } from '../../../src/ui/panels/equipment';
import { RuntimeProvider, confirmRequest, type GameClient } from '../../../src/ui/runtime';
import { resetSeen } from '../../../src/ui/seen';
import { toastList } from '../../../src/ui/toasts';
import { makeItem } from '../../sim/helpers';

/**
 * A comparação lado a lado da peça da bolsa com a vestida (esqueleto aprovado: docs/esqueletos/comparar-itens.html). O
 * cliente destes testes aplica os comandos num Game de verdade e a tela recebe o snapshot novo, como no jogo: passar o
 * mouse pede a conta (`compareItem`), e o painel desenha o que o worker mandou.
 */
const keys = (e: KeyboardEvent) => onGameKey(e, () => true);
afterEach(() => {
  cleanup(); toastList.value = []; confirmRequest.value = null; resetSeen();
  removeEventListener('keydown', keys);
  document.documentElement.classList.remove('retrato');
});

describe('Comparar itens: abrir, fixar e fechar', () => {
  it('passar o mouse abre a prévia (sem ações, fora do foco e do ponteiro) e pede a conta ao worker; sair fecha e avisa o worker', async () => {
    // Arrange
    const { game, bag } = heroWithBag();
    const { sent } = live(game);

    // Act
    fireEvent.mouseEnter(tile(bag.id));
    const panel = document.querySelector<HTMLElement>('#cmp-painel');
    const open = {
      previa: panel?.classList.contains('previa'), inert: panel?.hasAttribute('inert') || (panel as { inert?: boolean } | null)?.inert === true,
      actions: panel?.querySelectorAll('.cmp-acoes button').length, hint: panel?.querySelector('.cmp-dica')?.textContent,
      describedBy: tile(bag.id).getAttribute('aria-describedby'),
    };
    fireEvent.mouseLeave(tile(bag.id));
    await wait(200);

    // Assert
    expect(open).toEqual({ previa: true, inert: true, actions: 0, hint: t('cmp.pinHint'), describedBy: 'cmp-veredito' });
    expect(document.querySelector('#cmp-painel')).toBeNull();
    expect(sent).toEqual([{ type: 'compareItem', itemId: bag.id }, { type: 'compareItem', itemId: null }]);
    expect(game.comparing).toBeNull();
  });

  it('passar de uma peça para a vizinha troca a comparação sem fechar e reabrir no worker', async () => {
    // Arrange
    const { game, bag } = heroWithBag();
    const other = makeItem({ rarity: 1, baseId: 'chainmail', ilvl: 20 });
    game.char!.inventory.push(other);
    const { sent } = live(game);

    // Act
    fireEvent.mouseEnter(tile(bag.id));
    fireEvent.mouseLeave(tile(bag.id));
    fireEvent.mouseEnter(tile(other.id));
    await wait(200);

    // Assert
    expect(sent).toEqual([{ type: 'compareItem', itemId: bag.id }, { type: 'compareItem', itemId: other.id }]);
    expect(document.querySelector('#cmp-painel')?.getAttribute('aria-label')).toContain(t(`base.${other.baseId}`));
  });

  it('fixada pelo teclado, o foco vai para Equipar; Esc fecha, o foco volta para a peça e a prévia não reabre', () => {
    // Arrange
    const { game, bag } = heroWithBag();
    live(game);

    // Act: Espaço num botão dispara o clique sem ponteiro (detail 0)
    fireEvent.click(tile(bag.id), { detail: 0 });
    const focusedOnPin = document.activeElement?.textContent;
    fireEvent.keyDown(window, { key: 'Escape' });

    // Assert
    expect(focusedOnPin).toBe('Equipar na Arma');
    expect(document.querySelector('#cmp-painel')).toBeNull();
    expect(document.activeElement).toBe(tile(bag.id));
  });

  // Captura da F10 (1440 e 1024): o × solto no canto da fixa ficava logo abaixo do × da janela e, em 1440, por cima da
  // moldura. Um fechar por nível: no computador, "Fechar" com a tecla Esc no pé, junto das ações; na folha, o × do alto.
  it('fixa no computador, o fechar é um botão só, no pé com as ações (Fechar, Esc), sem o × solto no canto', () => {
    // Arrange
    const { game, bag } = heroWithBag();
    live(game);
    fireEvent.click(tile(bag.id), { detail: 1 });
    const panel = document.querySelector<HTMLElement>('#cmp-painel')!;
    const close = within(panel).getByRole('button', { name: 'Fechar' });
    const where = { solto: panel.querySelectorAll('.cmp-fechar').length, noPe: !!close.closest('.cmp-acoes'), tecla: close.getAttribute('aria-keyshortcuts'), esc: close.querySelector('kbd')?.textContent };

    // Act
    fireEvent.click(close);

    // Assert
    expect(where).toEqual({ solto: 0, noPe: true, tecla: 'Escape', esc: 'Esc' });
    expect(document.querySelector('#cmp-painel')).toBeNull();
  });

  it('na folha (em pé), o × do alto é o único fechar e fecha', () => {
    // Arrange
    document.documentElement.classList.add('retrato');
    const { game, bag } = heroWithBag();
    live(game);
    fireEvent.click(tile(bag.id), { detail: 1 });
    const panel = document.querySelector<HTMLElement>('#cmp-painel.cmp-folha')!;
    const closers = within(panel).getAllByRole('button', { name: /^Fechar/ }).map((b) => b.className);

    // Act
    fireEvent.click(panel.querySelector<HTMLElement>('.cmp-fechar')!);

    // Assert
    expect(closers).toEqual(['cmp-fechar']);
    expect(document.querySelector('#cmp-painel')).toBeNull();
  });

  it('fixa no computador, clicar fora dela fecha; clicar dentro não', () => {
    // Arrange
    const { game, bag } = heroWithBag();
    live(game);
    fireEvent.click(tile(bag.id), { detail: 1 });

    // Act
    fireEvent.pointerDown(document.querySelector<HTMLElement>('#cmp-painel .cmp-veredito')!);
    const stillOpen = !!document.querySelector('#cmp-painel.fixa');
    fireEvent.pointerDown(document.querySelector<HTMLElement>('.numeros')!);

    // Assert
    expect(stillOpen).toBe(true);
    expect(document.querySelector('#cmp-painel')).toBeNull();
  });

  it('Equipar no espaço veste a peça ali e fecha a comparação', async () => {
    // Arrange
    const { game, bag } = heroWithBag();
    live(game);
    fireEvent.click(tile(bag.id), { detail: 1 });

    // Act
    fireEvent.click(within(document.querySelector<HTMLElement>('#cmp-painel')!).getByRole('button', { name: 'Equipar na Arma' }));
    await wait(0);

    // Assert
    expect(game.char!.equipment.weapon?.id).toBe(bag.id);
    expect(document.querySelector('#cmp-painel')).toBeNull();
  });

  it('marcando várias peças, passar o mouse mostra a carta pequena, não a comparação', () => {
    // Arrange
    const { game, bag } = heroWithBag();
    const { sent } = live(game);
    fireEvent.click(document.querySelector<HTMLElement>('.btn.marcar')!);

    // Act
    fireEvent.mouseEnter(tile(bag.id));

    // Assert
    expect(document.querySelector('.carta')).toBeTruthy();
    expect(document.querySelector('#cmp-painel')).toBeNull();
    expect(sent.some((c) => c.type === 'compareItem')).toBe(false);
  });
});

describe('Comparar itens: o anel I ou o II, e o cadeado da vestida', () => {
  it('a peça que cabe nos dois anéis escolhe com qual comparar; os números da prévia seguem o anel escolhido', async () => {
    // Arrange
    const { game, bag } = heroWithRings();
    const { sent } = live(game);
    fireEvent.click(tile(bag.id), { detail: 1 });
    const panel = () => document.querySelector<HTMLElement>('#cmp-painel')!;
    const first = game.comparing;

    // Act
    const radio = within(ringGroup()).getAllByRole('radio').find((r) => r.getAttribute('aria-checked') === 'false')!;
    const other = radio.getAttribute('aria-label')!.startsWith('Anel I:') ? 'ring1' : 'ring2';
    fireEvent.click(radio);
    await wait(0);

    // Assert
    const view = buildState(game, []).compare!;
    const chosen = view.slots.find((s) => s.slot === other)!;
    expect(first).toEqual({ itemId: bag.id, slot: null });
    expect(sent.at(-1)).toEqual({ type: 'compareItem', itemId: bag.id, slot: other });
    expect(view.slot).toBe(other);
    expect(within(panel()).getByRole('button', { name: other === 'ring1' ? 'Equipar no Anel I' : 'Equipar no Anel II' })).toBeTruthy();
    expect(within(ringGroup()).getAllByRole('radio').map((r) => r.getAttribute('aria-checked'))).toEqual(view.slots.map((s) => String(s.slot === other)));
    expect(deltaText('vida')).toBe(expectedDelta(chosen.delta.life));
    expect(deltaText('defesa')).toBe(expectedDelta(chosen.delta.ehp));
  });

  // Captura da F10: "Travar o vestido" e o cadeado da fileira de ícones pareciam o mesmo botão e travam peças diferentes.
  // Cada um diz a peça (o vestido no espaço; a da bolsa), e o da vestida mostra a própria peça com o cadeado.
  it('os dois cadeados dizem de que peça são: o vestido no espaço, com a figura dele, e a da bolsa na fileira de ícones', () => {
    // Arrange
    const { game, bag } = heroWithBag();
    const worn = game.char!.equipment.weapon!;
    live(game);

    // Act
    fireEvent.click(tile(bag.id), { detail: 1 });

    // Assert
    const panel = document.querySelector<HTMLElement>('#cmp-painel')!;
    const wornLock = within(panel).getByRole('button', { name: 'Travar o vestido na Arma' });
    const bagLock = within(panel).getByRole('button', { name: 'Travar a peça da bolsa' });
    expect(wornLock.querySelector<HTMLImageElement>('img.cmp-travar-peca')?.getAttribute('src')).toBe(itemIcon(worn.baseId));
    expect(bagLock.querySelector('.rotulo')?.textContent).toBe('Travar a da bolsa');
    expect(bagLock.closest('.cmp-mais')).not.toBeNull();
    expect(wornLock.closest('.cmp-mais')).toBeNull();
  });

  it('Travar o vestido manda o cadeado da peça vestida; travada, o veredito e a troca automática dizem que ela não sai', async () => {
    // Arrange
    const { game, bag } = heroWithBag();
    const worn = game.char!.equipment.weapon!;
    const { sent } = live(game);
    fireEvent.click(tile(bag.id), { detail: 1 });

    // Act
    fireEvent.click(within(document.querySelector<HTMLElement>('#cmp-painel')!).getByRole('button', { name: 'Travar o vestido na Arma' }));
    await wait(0);

    // Assert
    const panel = document.querySelector<HTMLElement>('#cmp-painel')!;
    expect(sent.filter((c) => c.type === 'lock')).toEqual([{ type: 'lock', itemId: worn.id, locked: true }]);
    expect(panel.querySelector('.cmp-veredito h3')?.textContent).toBe(`${t(`base.${worn.baseId}`)} (Arma) está travado`);
    expect(panel.querySelector('.cmp-auto')?.textContent).toContain('nunca tira');
    const unlock = within(panel).getByRole('button', { name: 'Destravar o vestido na Arma' });
    expect(unlock.getAttribute('aria-pressed')).toBe('true');
  });
});

describe('Comparar itens: o veredito, as marcas da bolsa e os textos', () => {
  it('parece melhor mas piora a build: as perdas, "em troca" e o motivo na caixa da troca automática', () => {
    // Arrange: a conta pronta do worker, com o veto de defesa (o caso 1 medido) e o ganho de vida
    const { game, bag } = heroWithBag();
    game.apply({ type: 'compareItem', itemId: bag.id });
    const state = buildState(game, []);
    const s = state.compare!.slots[0]!;
    state.compare!.slots[0] = { ...s, verdict: 'warn', vetoes: [{ key: 'defense', loss: 0.12 }], gains: [{ key: 'life', n: 6 }], auto: 'keep', autoSlot: null } satisfies CompareSlotView;
    state.compare!.zone = { ...state.compare!.zone, dmgTypes: ['fire', 'phys'] };

    // Act
    mountStatic(state);
    fireEvent.click(tile(bag.id), { detail: 1 });

    // Assert
    const panel = document.querySelector<HTMLElement>('#cmp-painel')!;
    expect(panel.classList.contains('cmp-warn')).toBe(true);
    expect(panel.querySelector('.cmp-veredito h3')?.textContent).toBe('Parece melhor, mas piora a sua build aqui');
    expect([...panel.querySelectorAll('.cmp-veredito li')].map((li) => li.textContent)).toEqual([
      'aguenta 12% menos do dano daqui (fogo e físico)', 'em troca: +6 de vida',
    ]);
    expect(panel.querySelector('.cmp-auto')?.textContent).toBe(
      `${state.compare!.autoOn ? 'A troca automática' : '“Equipar melhorias”'} deixa esta peça na bolsa: aguenta 12% menos do dano daqui (fogo e físico). Se quiser mesmo, use Equipar.`);
  });

  it('a seta verde só na peça melhor sem veto; a gema de alerta na que parece melhor e piora a build, com o aviso no nome', () => {
    // Arrange: duas peças com a conta pronta do worker
    const { game } = heroWithBag();
    game.char!.inventory.push(makeItem({ rarity: 1, baseId: 'chainmail', ilvl: 20 }));
    const state = buildState(game, []);
    const [a, b] = state.inventory.slice(-2);
    a!.cmp = { ...a!.cmp!, better: true, warn: false };
    b!.cmp = { ...b!.cmp!, better: false, warn: true };

    // Act
    mountStatic(state);

    // Assert
    expect(tile(a!.id).querySelector('img.melhor')?.getAttribute('src')).toMatch(/seta-melhor/);
    expect(tile(a!.id).querySelector('img.alerta')).toBeNull();
    expect(tile(a!.id).getAttribute('aria-label')).toContain(t('cmp.betterLabel'));
    expect(tile(b!.id).querySelector('img.alerta')?.getAttribute('src')).toMatch(/gema-alerta/);
    expect(tile(b!.id).querySelector('img.melhor')).toBeNull();
    expect(tile(b!.id).getAttribute('aria-label')).toContain(t('cmp.warnLabel'));
  });

  it('a tabela lado a lado alinha os afixos por atributo e diz a diferença sem depender do triângulo', () => {
    // Arrange
    const { game, bag } = heroWithBag();
    live(game);

    // Act
    fireEvent.click(tile(bag.id), { detail: 1 });

    // Assert: uma linha por atributo, com a vestida, a da bolsa e a diferença (o ▲ é só desenho; o leitor ouve "mais")
    const rows = [...document.querySelectorAll<HTMLElement>('#cmp-painel .cmp-pecas tbody tr')];
    const view = buildState(game, []).compare!.slots[0]!;
    expect(rows).toHaveLength(view.rows.length);
    for (const tr of rows) expect(tr.querySelectorAll('td')).toHaveLength(3);
    const up = rows.find((tr) => tr.querySelector('.cmp-dif.sobe'));
    if (up) expect(up.querySelector('.cmp-dif .so-leitor')?.textContent?.trim()).toBe('mais');
  });

  it('toda chave de texto montada na hora existe (espaço, veredito, troca automática, perdas e tipos de dano)', () => {
    // Arrange
    setLang('pt-BR');
    const keys = [
      ...EQUIP_SLOTS.flatMap((s) => [`cmp.in.${s}`, `cmp.of.${s}`, `slot.${s}`]),
      ...['better', 'warn', 'worse', 'same', 'locked'].map((v) => `cmp.verdict.${v}`),
      ...(['equip', 'elsewhere', 'keep', 'other', 'later', 'locked', 'brand', 'unique'] satisfies Exclude<CompareSlotView['auto'], 'none'>[]).map((a) => `cmp.auto.${a}`),
      'cmp.loss.res.here', 'cmp.loss.res.next', 'cmp.loss.skill.zone', 'cmp.loss.skill.boss', 'cmp.tab.pieces', 'cmp.tab.build',
      ...['phys', 'fire', 'cold', 'light'].map((d) => `dmg.${d}`),
    ];

    // Act
    const missing = keys.filter((k) => !has(k));

    // Assert
    expect(missing).toEqual([]);
  });
});

// Computador baixo (1024 × 768, 1366 × 768: a comparação rolava 139 px dentro da fixa): o meio vira duas abas, "Peças" e
// "Na sua build", com o veredito e as ações fixos. A aba de partida é a de que o veredito fala. Na tela larga o CSS esconde
// as abas e mostra as duas partes; a folha (em pé ou sem mouse) nem as tem.
describe('Comparar itens: as abas do computador baixo', () => {
  it('a aba de partida é a de que o veredito fala: "Na sua build" quando a build veta, "Peças" quando nada veta ou só o cadeado', () => {
    // Arrange
    const { game, bag } = heroWithBag();
    game.apply({ type: 'compareItem', itemId: bag.id });
    const vetoed = buildState(game, []);
    const s = vetoed.compare!.slots[0]!;
    vetoed.compare!.slots[0] = { ...s, verdict: 'warn', vetoes: [{ key: 'defense', loss: 0.12 }], gains: [{ key: 'life', n: 6 }] };
    const clean = buildState(game, []);
    clean.compare!.slots[0] = { ...s, verdict: 'better', vetoes: [], gains: [{ key: 'life', n: 6 }] };
    const locked = buildState(game, []);
    locked.compare!.slots[0] = { ...s, verdict: 'same', vetoes: [{ key: 'locked' }], worn: { ...s.worn!, locked: true } };

    // Act
    const picked = [vetoed, clean, locked].map((state) => {
      mountStatic(state);
      fireEvent.click(tile(bag.id), { detail: 1 });
      const out = tabs();
      cleanup();
      return out;
    });

    // Assert
    expect(picked).toEqual([
      { names: ['Peças', 'Na sua build'], checked: 'Na sua build', shown: ['build'] },
      { names: ['Peças', 'Na sua build'], checked: 'Peças', shown: ['pecas'] },
      { names: ['Peças', 'Na sua build'], checked: 'Peças', shown: ['pecas'] }, // o veredito fala do cadeado da vestida
    ]);
  });

  it('as setas trocam a aba e levam o foco; a aba escolhida fica ao trocar de anel, e outra peça volta à aba do veredito', async () => {
    // Arrange: a aba de partida da segunda peça, para escolher a outra na primeira
    const { game, bag } = heroWithRings();
    const second = makeItem({ rarity: 2, baseId: 'iron_ring', ilvl: 30, seed: 5 });
    game.char!.inventory.push(second);
    game.touch();
    game.apply({ type: 'compareItem', itemId: second.id });
    const cv = buildState(game, []).compare!;
    const secondStart = cv.slots.find((x) => x.slot === cv.slot)!.vetoes.length ? 'Na sua build' : 'Peças';
    game.apply({ type: 'compareItem', itemId: null });
    live(game);
    fireEvent.click(tile(bag.id), { detail: 1 });
    await wait(0);
    const press = () => fireEvent.keyDown(within(tabGroup()).getAllByRole('radio').find((r) => r.getAttribute('aria-checked') === 'true')!, { key: 'ArrowRight' });

    // Act
    press();
    if (tabs().checked === secondStart) press();
    const chosen = { ...tabs(), focus: document.activeElement?.textContent };
    fireEvent.click(within(ringGroup()).getAllByRole('radio').find((r) => r.getAttribute('aria-checked') === 'false')!);
    await wait(0);
    const afterRing = tabs().checked;
    fireEvent.click(within(document.querySelector<HTMLElement>('#cmp-painel')!).getByRole('button', { name: /^Fechar/ }));
    fireEvent.click(tile(second.id), { detail: 1 });
    await wait(0);
    const other = tabs().checked;

    // Assert
    expect(chosen.checked).not.toBe(secondStart);
    expect(chosen.focus).toBe(chosen.checked);
    expect(chosen.shown).toEqual([chosen.checked === 'Peças' ? 'pecas' : 'build']);
    expect(afterRing).toBe(chosen.checked);
    expect(other).toBe(secondStart);
  });

  it('a folha (em pé ou sem mouse) não tem abas: as peças e a build, uma embaixo da outra', () => {
    // Arrange
    document.documentElement.classList.add('retrato');
    const { game, bag } = heroWithBag();
    live(game);

    // Act
    fireEvent.click(tile(bag.id), { detail: 1 });

    // Assert
    const panel = document.querySelector<HTMLElement>('#cmp-painel.cmp-folha')!;
    expect(within(panel).queryByRole('radiogroup', { name: t('cmp.tabs') })).toBeNull();
    expect([...panel.querySelectorAll('.cmp-aba')].map((e) => e.classList.contains('on'))).toEqual([true, true]);
    expect([!!panel.querySelector('.cmp-pecas'), !!panel.querySelector('.cmp-skills')]).toEqual([true, true]);
  });
});

// Helpers

function hero(): Game {
  setLang('pt-BR');
  const game = new Game(newGameState(7));
  game.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  game.apply({ type: 'skipOnboarding' });
  return game;
}

/** Herói com uma arma da mesma base da vestida na bolsa. */
function heroWithBag(): { game: Game; bag: Item } {
  const game = hero();
  const bag = makeItem({ rarity: 2, baseId: game.char!.equipment.weapon!.baseId, ilvl: 30 });
  game.char!.inventory.push(bag);
  return { game, bag };
}

/** Herói com os dois anéis vestidos e um terceiro na bolsa. */
function heroWithRings(): { game: Game; bag: Item } {
  const game = hero();
  const c = game.char!;
  c.equipment.ring1 = makeItem({ rarity: 1, baseId: 'iron_ring', ilvl: 20 });
  c.equipment.ring2 = makeItem({ rarity: 1, baseId: 'iron_ring', ilvl: 20 });
  const bag = makeItem({ rarity: 2, baseId: 'iron_ring', ilvl: 30 });
  c.inventory.push(bag);
  game.touch();
  return { game, bag };
}

function live(game: Game): { sent: Command[] } {
  const sent: Command[] = [];
  const snap = signal(buildState(game, []));
  const client = clientFor(sent, (cmd) => {
    const r = game.apply(cmd);
    snap.value = buildState(game, []);
    return r;
  });
  const sfx = { play: () => undefined, unlock: () => undefined };
  const Root = () => <RuntimeProvider value={{ client, sfx }}><EquipmentPanel state={snap.value} /></RuntimeProvider>;
  addEventListener('keydown', keys); // como o App: o Esc passa pela pilha de camadas do kit
  render(<Root />);
  return { sent };
}

/** Um snapshot fixo (a conta pronta do worker), com um cliente que só anota os comandos. */
function mountStatic(state: StateSnapshot): Command[] {
  const sent: Command[] = [];
  const client = clientFor(sent, () => ({ ok: true }));
  const sfx = { play: () => undefined, unlock: () => undefined };
  render(<RuntimeProvider value={{ client, sfx }}><EquipmentPanel state={state} /></RuntimeProvider>);
  return sent;
}

function clientFor(sent: Command[], apply: (cmd: Command) => CommandResult): GameClient {
  return {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (cmd: Command): Promise<CommandResult> => { sent.push(cmd); return Promise.resolve(apply(cmd)); },
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
}

/** As abas da fixa: os nomes, a marcada e as partes acesas (`on`: as que o computador baixo mostra). */
function tabs(): { names: string[]; checked: string | undefined; shown: string[] } {
  const radios = within(tabGroup()).getAllByRole('radio');
  const panel = document.querySelector<HTMLElement>('#cmp-painel')!;
  return {
    names: radios.map((r) => r.textContent ?? ''),
    checked: radios.find((r) => r.getAttribute('aria-checked') === 'true')?.textContent ?? undefined,
    shown: ['pecas', 'build'].filter((k) => panel.querySelector(`.cmp-aba-${k}`)?.classList.contains('on')),
  };
}

function tabGroup(): HTMLElement {
  return within(document.querySelector<HTMLElement>('#cmp-painel')!).getByRole('radiogroup', { name: t('cmp.tabs') });
}

function ringGroup(): HTMLElement {
  return within(document.querySelector<HTMLElement>('#cmp-painel')!).getByRole('radiogroup', { name: t('cmp.with') });
}

function tile(id: string): HTMLElement {
  const el = document.querySelector<HTMLElement>(`.bolsa-grade .item[data-item="${id}"]`);
  if (!el) throw new Error(`item ${id} não está na bolsa`);
  return el;
}

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function deltaText(k: 'dano' | 'vida' | 'defesa'): string {
  return document.querySelector(`.numero.n-${k} .delta`)?.textContent ?? '';
}

/** O texto que o Numero do kit mostra para uma diferença (▲0 invisível quando não muda). */
function expectedDelta(v: number): string {
  return v > 0 ? `▲${fmt(v)}` : v < 0 ? `▼${fmt(-v)}` : '▲0';
}
