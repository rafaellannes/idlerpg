// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../../src/bridge/protocol';
import type { StateSnapshot } from '../../../src/bridge/snapshots';
import { DATA } from '../../../src/sim/data';
import { setLang } from '../../../src/i18n';
import pt from '../../../src/i18n/pt-BR.json';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState, vowParams } from '../../../src/sim/snapshot';
import { TalentsScreen } from '../../../src/ui/panels/talents';
import { talentIcon } from '../../../src/ui/icons';
import { onGameKey } from '../../../src/ui/keys';
import { openWindow } from '../../../src/ui/nav';
import { RuntimeProvider, confirmRequest, type GameClient } from '../../../src/ui/runtime';
import { MESA, bandOf, nodeXY, radiusOf, ringLines, type Branch } from '../../../src/ui/talentLayout';

/**
 * Tela de Talentos pelo esqueleto aprovado (docs/auditoria/2026-12-10-ui/prototipo-talentos-2): 66 nós em 3 ramos,
 * Votos com ganho e fraqueza e confirmação, "−" e clique direito para tirar 1 ponto (com o motivo quando não dá) e o
 * Redistribuir com nome e preço. Cada gesto vira um comando; motivo, preço e prévia vêm prontos do worker.
 */
afterEach(() => { cleanup(); confirmRequest.value = null; });

const nodes = DATA.classes.classes[0]!.nodes;

describe('Talentos: a árvore', () => {
  it('mostra os 66 nós nos 3 ramos, os Votos em losango e nenhum controle nativo do navegador', () => {
    // Act
    const { container } = mount(hero());

    // Assert
    expect(container.querySelectorAll('.tal-no').length).toBe(nodes.length);
    expect(container.querySelectorAll('.tal-no.voto').length).toBe(nodes.filter((n) => n.vow).length);
    for (const b of ['Sangue', 'Ferro', 'Fúria']) expect(screen.getByRole('region', { name: new RegExp(`^${b}: \\d+ pontos? · `) })).toBeTruthy();
    expect(container.querySelectorAll('select, input').length).toBe(0);
  });

  it('cada nó, Votos incluídos, mostra o próprio ícone (os 66 da F8), sem repetir dentro do ramo', () => {
    // Act
    const { container } = mount(hero());

    // Assert
    for (const n of nodes) {
      const img = container.querySelector<HTMLImageElement>(`.tal-no[data-no="${n.id}"] img`);
      expect(img?.getAttribute('src'), n.id).toBe(talentIcon(n.id));
    }
    for (const b of ['blood', 'iron', 'fury']) {
      const srcs = nodes.filter((n) => n.branch === b).map((n) => talentIcon(n.id));
      expect(new Set(srcs).size).toBe(srcs.length);
    }
  });

  it('o poço diz os pontos de Talento livres e os gastos; os ranks de skill não entram', () => {
    // Act
    mount(hero((g) => { g.char!.talentPoints = 4; g.char!.skillPoints = 7; }));

    // Assert
    expect(screen.getByText('4 pontos de Talento')).toBeTruthy();
    expect(screen.getByText('0 gastos')).toBeTruthy();
  });

  it('cada ramo diz os pontos e quanto falta para o próximo anel (os números do worker)', () => {
    // Arrange
    const state = hero((g) => buyAll(g, ['brute', 'brute']));

    // Act
    mount(state);

    // Assert
    expect(screen.getByRole('region', { name: 'Fúria: 2 pontos · anel 1 em 1' })).toBeTruthy();
  });
});

describe('Talentos: pôr 1 ponto', () => {
  it('clicar num talento aberto pede allocNode; num travado, nada vai ao worker', async () => {
    // Arrange
    const { client, sent } = fakeClient();
    mount(hero((g) => { g.char!.talentPoints = 2; }), client);

    // Act
    fireEvent.click(node('brute'));
    fireEvent.click(node('precision'));
    await Promise.resolve();

    // Assert
    expect(sent).toEqual([{ type: 'allocNode', nodeId: 'brute' }]);
  });

  it('a carta do talento travado diz o motivo com os números (anel do ramo)', () => {
    // Arrange
    mount(hero((g) => { g.char!.talentPoints = 2; }));

    // Act
    fireEvent.mouseEnter(node('precision'));

    // Assert
    const card = screen.getByRole('tooltip');
    expect(card.textContent).toContain('Faltam 3 pontos neste ramo (o anel abre com 3)');
  });

  it('a carta do requisito diz qual talento e quanto (não "o nó anterior")', () => {
    // Arrange
    mount(hero((g) => buyAll(g, ['brute', 'brute', 'brute', 'precision'], 1)));

    // Act
    fireEvent.mouseEnter(node('killer_instinct'));

    // Assert
    expect(screen.getByRole('tooltip').textContent).toContain('Precisa de 2 em Precisão.');
  });

  it('passar o mouse num talento aberto põe a prévia nos três números', () => {
    // Arrange
    const state = hero((g) => { g.char!.level = 30; g.char!.talentPoints = 2; });
    const p = entry(state, 'thick').buyPreview!;
    const { container } = mount(state);

    // Act
    fireEvent.mouseEnter(node('thick'));

    // Assert: Couro Grosso dá vida; o número vem pronto do worker
    expect(p.life).toBeGreaterThan(0);
    expect(container.querySelector('.n-vida .delta')!.textContent).toBe(`▲${p.life}`);
  });
});

describe('Talentos: os Votos', () => {
  it('fazer o Voto pede confirmação com ganho e fraqueza; só "Fazer o Voto" manda o comando', async () => {
    // Arrange
    const { client, sent } = fakeClient();
    mount(hero((g) => vowReady(g, 'vow_bastion')), client);

    // Act
    fireEvent.click(node('vow_bastion'));
    const dialog = screen.getByRole('dialog', { name: 'Voto: Bastião' });
    const text = dialog.textContent ?? '';
    fireEvent.click(screen.getByRole('button', { name: 'Fazer o Voto' }));
    await Promise.resolve();

    // Assert
    expect(text).toContain('Ganho: O teto de bloqueio sobe para 75%');
    expect(text).toContain('Fraqueza: 10% menos velocidade de ataque.');
    expect(sent).toEqual([{ type: 'allocNode', nodeId: 'vow_bastion' }]);
  });

  it('"Voltar" fecha a confirmação sem fazer o Voto', () => {
    // Arrange
    const { client, sent } = fakeClient();
    mount(hero((g) => vowReady(g, 'vow_bastion')), client);

    // Act
    fireEvent.click(node('vow_bastion'));
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }));

    // Assert
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(sent).toEqual([]);
  });

  it('Esc fecha só a confirmação, não a Tela do Herói; o foco vai a "Voltar" e volta ao Voto', async () => {
    // Arrange: o teclado do jogo como o App registra
    const { client, sent } = fakeClient();
    mount(hero((g) => vowReady(g, 'vow_bastion')), client);
    openWindow.value = 'talents';
    const app = (e: KeyboardEvent) => onGameKey(e, () => true);
    addEventListener('keydown', app);
    const vow = node('vow_bastion');
    vow.focus();

    // Act
    fireEvent.click(vow);
    await new Promise((r) => setTimeout(r, 40));
    const focusedOnOpen = document.activeElement?.textContent;
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    await new Promise((r) => setTimeout(r, 40));
    removeEventListener('keydown', app);

    // Assert
    expect(focusedOnOpen).toBe('Voltar');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(openWindow.value).toBe('talents');
    openWindow.value = null;
    expect(document.activeElement).toBe(node('vow_bastion'));
    expect(sent).toEqual([]);
  });

  it('a carta aberta descreve o talento para o leitor de tela (aria-describedby)', () => {
    // Arrange
    mount(hero((g) => { g.char!.talentPoints = 2; }));

    // Act
    fireEvent.focus(node('brute'));

    // Assert
    expect(node('brute').getAttribute('aria-describedby')).toBe('carta-talento');
    expect(document.getElementById('carta-talento')?.textContent).toContain('dano físico');
    expect(node('rhythm').getAttribute('aria-describedby')).toBeNull();
  });

  it('o Voto que se anula com a build fica com a borda vermelha e o aviso com os pontos que deixam de valer', () => {
    // Arrange: Mão Firme com 2 pontos em Precisão (Crítico)
    mount(hero((g) => vowReady(g, 'vow_steady_hand')));

    // Act
    fireEvent.click(node('vow_steady_hand'));

    // Assert
    expect(node('vow_steady_hand').classList.contains('anula')).toBe(true);
    expect(screen.getByRole('dialog').textContent).toContain('Os seus 2 pontos em Crítico deixam de valer.');
  });

  it('o Voto feito vai para a lista da direita com a fraqueza à vista', () => {
    // Act
    mount(hero((g) => { vowReady(g, 'vow_bastion'); expect(g.apply({ type: 'allocNode', nodeId: 'vow_bastion' }).ok).toBe(true); }));

    // Assert
    const list = document.querySelector('.tal-votos')!;
    expect(list.textContent).toContain('Bastião');
    expect(list.textContent).toContain('10% menos velocidade de ataque.');
  });
});

describe('Talentos: tirar 1 ponto', () => {
  it('o "−" e o clique direito pedem refundTalent', async () => {
    // Arrange
    const { client, sent } = fakeClient();
    mount(hero((g) => buyAll(g, ['brute', 'thick'])), client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Tirar 1 ponto de Bruto' }));
    fireEvent.contextMenu(node('thick'));
    await Promise.resolve();

    // Assert
    expect(sent).toEqual([{ type: 'refundTalent', nodeId: 'brute' }, { type: 'refundTalent', nodeId: 'thick' }]);
  });

  it('quando não dá, o "−" não manda nada e diz o motivo do worker (quem depende do ponto)', async () => {
    // Arrange: Precisão (anel 1) só tem os 3 pontos de Bruto fora dela
    const { client, sent } = fakeClient();
    mount(hero((g) => buyAll(g, ['brute', 'brute', 'brute', 'precision'])), client);
    const minus = screen.getByRole('button', { name: /^Tirar 1 ponto de Bruto: / });

    // Act
    fireEvent.click(minus);
    fireEvent.contextMenu(node('brute'));
    await Promise.resolve();

    // Assert
    expect(minus.getAttribute('aria-label')).toBe('Tirar 1 ponto de Bruto: O anel 1 do ramo fecharia e Precisão ficaria sem os 3 pontos que pede.');
    expect(screen.getByRole('tooltip').textContent).toContain('Precisão ficaria sem os 3 pontos');
    expect(sent).toEqual([]);
  });

  it('a tecla Delete no talento comprado também tira 1 ponto', async () => {
    // Arrange
    const { client, sent } = fakeClient();
    mount(hero((g) => buyAll(g, ['brute'])), client);

    // Act
    fireEvent.keyDown(node('brute'), { key: 'Delete' });
    await Promise.resolve();

    // Assert
    expect(sent).toEqual([{ type: 'refundTalent', nodeId: 'brute' }]);
  });
});

describe('Talentos: Redistribuir', () => {
  it('é um botão com nome e preço que pede confirmação e devolve só os pontos de Talento', () => {
    // Arrange
    const { client, sent } = fakeClient();
    mount(hero((g) => buyAll(g, ['brute', 'thick'])), client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Redistribuir · 1 grátis nesta Era' }));
    const msg = confirmRequest.value?.message ?? '';
    confirmRequest.value?.onYes();

    // Assert
    expect(msg).toContain('Devolver os 2 pontos de Talento?');
    expect(msg).toContain('os ranks de skill ficam como estão');
    expect(sent).toEqual([{ type: 'resetTree', part: 'talents' }]);
  });

  it('sem talento comprado fica desligado', () => {
    // Act
    mount(hero());

    // Assert
    expect((screen.getByRole('button', { name: 'Redistribuir · 1 grátis nesta Era' }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('Talentos: "A árvore dá" e a IA do herói', () => {
  it('soma os efeitos e lista os notáveis comprados', () => {
    // Act
    const state = hero((g) => buyAll(g, ['brute', 'brute', 'brute', 'rage', 'rage', 'veteran']));
    mount(state);

    // Assert: o número é a soma que o worker manda
    const sum = screen.getByRole('region', { name: 'A árvore dá' }).textContent ?? '';
    const phys = state.tree!.statTotals.find((x) => x.stat === 'physInc')!.v;
    expect(sum).toContain(`+${String(phys).replace('.', ',')}% de dano físico aumentado`);
    expect(sum).toContain('◆ Veterano');
  });

  it('o botão "IA do herói" troca a árvore pela IA e volta', () => {
    // Arrange
    const { container } = mount(hero());

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'IA do herói' }));
    const ai = container.querySelectorAll('.tal-no').length;
    fireEvent.click(screen.getByRole('button', { name: 'Voltar à árvore' }));

    // Assert
    expect(ai).toBe(0);
    expect(container.querySelectorAll('.tal-no').length).toBe(nodes.length);
  });
});

describe('Talentos: textos e desenho', () => {
  it('todo texto montado na hora existe (sub-ramos, Votos com os números, motivos, efeitos)', () => {
    // Arrange
    const dict = pt as unknown as Record<string, string>;
    const holes = (key: string, params: Set<string>) => [...(dict[key] ?? `<falta ${key}>`).matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).filter((p) => !params.has(p)).map((p) => `${key}:{${p}}`);

    // Act
    const missing = [
      ...[...new Set(nodes.map((n) => n.sub))].map((s) => `tree.sub.${s}`).filter((k) => !dict[k]),
      ...[...new Set(nodes.flatMap((n) => Object.keys(n.mods)))].map((s) => `stat.${s}`).filter((k) => !dict[k]),
      ...nodes.map((n) => `node.${n.id}`).filter((k) => !dict[k]),
      ...nodes.filter((n) => n.vow).flatMap((n) => ['gain', 'weak'].flatMap((x) => holes(`vow.${n.id}.${x}`, new Set(Object.keys(vowParams(n.vow!)))))),
      ...holes('tree.refund.ring', new Set(['node', 'ring', 'need', 'branch'])), ...holes('tree.refund.req', new Set(['node', 'n'])), ...holes('tree.refund.reqAny', new Set(['node'])),
      ...holes('tree.lock.req', new Set(['name', 'n'])), ...holes('tree.lock.reqAny', new Set(['names'])),
    ];

    // Assert
    expect(missing).toEqual([]);
  });

  it('nenhum nó encosta noutro na mesa, nos 3 ramos juntos e em cada ramo sozinho', () => {
    // Arrange
    const placed = (single: boolean) => nodes.map((n) => ({ id: n.id, r: radiusOf(n.vow ? 'vow' : n.notable ? 'notable' : 'small'), ...nodeXY(n.branch as Branch, n.pos, single), b: n.branch }));

    // Act
    const touching = [false, true].flatMap((single) => {
      const all = placed(single);
      return all.flatMap((a, i) => all.slice(i + 1).filter((b) => (!single || a.b === b.b) && Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + 4).map((b) => `${single ? '1' : '3'}:${a.id}×${b.id}`));
    });

    // Assert
    expect(touching).toEqual([]);
  });

  it('todo nó, a faixa de cada ramo e as linhas dos anéis ficam dentro da mesa; o anel nunca corta um nó', () => {
    // Act
    const outside = nodes.filter((n) => {
      const r = radiusOf(n.vow ? 'vow' : n.notable ? 'notable' : 'small');
      const p = nodeXY(n.branch as Branch, n.pos, false);
      return p.x - r < 0 || p.x + r > MESA.w || p.y - r < 0 || p.y + r + 14 > MESA.h - 56;
    }).map((n) => n.id);
    const cut = (['blood', 'iron', 'fury'] as const).flatMap((b) => {
      const mine = nodes.filter((n) => n.branch === b);
      return ringLines(mine, DATA.classes.treeTiers.length).flatMap((y) => (y === null ? [] : mine.filter((n) => {
        const r = radiusOf(n.vow ? 'vow' : n.notable ? 'notable' : 'small');
        return Math.abs(nodeXY(b, n.pos, false).y - y) < r;
      }).map((n) => n.id)));
    });

    // Assert
    expect(outside).toEqual([]);
    expect(cut).toEqual([]);
    for (const b of ['blood', 'iron', 'fury'] as const) expect(bandOf(b, false).left + bandOf(b, false).width).toBeLessThanOrEqual(MESA.w);
  });
});

// Helpers

function hero(setup: (g: Game) => void = () => undefined): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  g.apply({ type: 'setSettings', settings: { autoAllocate: false } });
  g.char!.talentPoints = 0;
  setup(g);
  return buildState(g, []);
}

/** Compra estes pontos, nesta ordem (e deixa `free` livres). */
function buyAll(g: Game, ids: string[], free = 0): void {
  g.char!.talentPoints = ids.length + free;
  for (const id of ids) expect(g.apply({ type: 'allocNode', nodeId: id }).ok).toBe(true);
}

/** Deixa o Voto pronto para comprar: o caminho do ramo até ele (Mão Firme passa por 2 pontos em Precisão). */
function vowReady(g: Game, vowId: string): void {
  const c = g.char!;
  const target = nodes.find((n) => n.id === vowId)!;
  c.talentPoints = 200;
  if (vowId === 'vow_steady_hand') for (const id of ['brute', 'brute', 'brute', 'precision', 'precision']) g.apply({ type: 'allocNode', nodeId: id });
  const rest = nodes.filter((n) => n.branch === target.branch && !n.vow && n.sub !== 'crit');
  for (let i = 0; i < 200 && !g.nodeAvailability(c, vowId).ok; i++) {
    const next = rest.find((n) => g.nodeAvailability(c, n.id).ok);
    if (!next) break;
    g.apply({ type: 'allocNode', nodeId: next.id });
  }
  expect(g.nodeAvailability(c, vowId).ok).toBe(true);
}

function entry(state: StateSnapshot, id: string) {
  return state.tree!.entries.find((e) => e.id === id)!;
}

function node(id: string): HTMLElement {
  return document.querySelector<HTMLElement>(`[data-no="${id}"]`)!;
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

function mount(state: StateSnapshot, client: GameClient = fakeClient().client) {
  return render(<RuntimeProvider value={{ client, sfx: null }}><TalentsScreen state={state} /></RuntimeProvider>);
}
