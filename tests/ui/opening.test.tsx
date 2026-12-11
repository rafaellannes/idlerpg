// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { has as hasKey, setLang, t } from '../../src/i18n';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { skillIcon } from '../../src/ui/icons';
import { onGameKey } from '../../src/ui/keys';
import { CLASS_SHOWCASE, FUTURE_CLASSES, Opening, backText, whereText } from '../../src/ui/opening';
import { SettingsPanel } from '../../src/ui/panels/settings';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';
import { titleOpen } from '../../src/ui/title';

/** A abertura com a escolha do herói (F8, esqueleto aprovado): o que a tela mostra e os comandos que manda ao worker. */

const onKey = (e: KeyboardEvent) => onGameKey(e, () => false);
beforeEach(() => addEventListener('keydown', onKey));
afterEach(() => { removeEventListener('keydown', onKey); cleanup(); titleOpen.value = false; });

describe('abertura na primeira vez (sem herói)', () => {
  it('mostra o letreiro, a placa do nome (Campo do kit) e a criação, sem controle nativo além do texto', () => {
    // Arrange + Act
    mount(stateWith([]));

    // Assert
    expect(screen.getByRole('heading', { level: 1 }).querySelector('img')?.getAttribute('alt')).toBe('Oathbrand');
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Desperte um herói');
    expect(screen.getByRole('textbox', { name: 'Nome do herói' }).closest('.campo')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Voltar' })).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(document.querySelectorAll('select, input[type=checkbox], input[type=radio], input[type=range], input[type=number]')).toHaveLength(0);
    expect(document.querySelector('canvas')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('o Guerreiro vem escolhido e as classes das próximas Eras aparecem trancadas, "em breve" (decisão do usuário)', () => {
    // Arrange + Act
    mount(stateWith([]));

    // Assert
    const group = screen.getByRole('group', { name: 'Classe' });
    const buttons = [...group.querySelectorAll('button')];
    expect(buttons.map((b) => b.textContent)).toEqual(['Guerreiro', 'Caçadorem breve', 'Magoem breve', 'Necromanteem breve']);
    expect(buttons[0]?.getAttribute('aria-pressed')).toBe('true');
    expect(buttons.slice(1).every((b) => b.disabled)).toBe(true);
  });

  it('"Criar herói" só acende com um nome, e cria pelo comando com o nome sem espaços nas pontas', async () => {
    // Arrange
    const sent: Command[] = [];
    mount(stateWith([]), sent);
    const create = screen.getByRole('button', { name: 'Criar herói' }) as HTMLButtonElement;
    const disabledBefore = create.disabled;

    // Act
    fireEvent.input(screen.getByRole('textbox', { name: 'Nome do herói' }), { target: { value: '  Ysra ' } });
    fireEvent.click(create);

    // Assert
    expect(disabledBefore).toBe(true);
    await waitFor(() => expect(sent).toEqual([{ type: 'createChar', name: 'Ysra', skipCampaign: false }]));
  });

  it('Enter na placa também cria; a placa aceita no máximo 24 letras, como o worker', async () => {
    // Arrange
    const sent: Command[] = [];
    mount(stateWith([]), sent);
    const plate = screen.getByRole('textbox', { name: 'Nome do herói' });

    // Act
    fireEvent.input(plate, { target: { value: 'Brígida' } });
    fireEvent.keyDown(plate, { key: 'Enter' });

    // Assert
    expect(plate.getAttribute('maxlength')).toBe('24');
    await waitFor(() => expect(sent).toEqual([{ type: 'createChar', name: 'Brígida', skipCampaign: false }]));
  });

  it('Enter duas vezes seguidas (tecla repetindo) cria um herói só', async () => {
    // Arrange
    const sent: Command[] = [];
    mount(stateWith([]), sent);
    const plate = screen.getByRole('textbox', { name: 'Nome do herói' });
    fireEvent.input(plate, { target: { value: 'Brígida' } });

    // Act
    fireEvent.keyDown(plate, { key: 'Enter' });
    fireEvent.keyDown(plate, { key: 'Enter' });

    // Assert
    await screen.findByRole('status');
    expect(sent).toEqual([{ type: 'createChar', name: 'Brígida', skipCampaign: false }]);
  });
});

describe('abertura com heróis', () => {
  it('lista cada herói com a zona e o Círculo que vêm do worker, e o nível; o ativo vem aceso', () => {
    // Arrange + Act
    mount(stateWith([['Isolda', 23, 'z2', 2], ['Brígida', 8, 'z1', 0]]));

    // Assert
    const rows = [...document.querySelectorAll<HTMLButtonElement>('.ab-heroi')];
    expect(rows.map((r) => r.querySelector('.ab-onde')?.textContent)).toEqual(['Salão da Geada · Círculo II', 'Pátio em Cinzas · Campanha']);
    expect(rows.map((r) => r.querySelector('.ab-nv')?.textContent)).toEqual(['Nível 2323', 'Nível 88']);
    expect(rows.map((r) => r.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
    expect(screen.getByText('2 de 6')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Novo herói/ }).textContent).toContain('4 vagas nesta Era');
  });

  it('escolher um herói na lista só acende a linha e muda a placa (nenhum comando)', () => {
    // Arrange
    const sent: Command[] = [];
    mount(stateWith([['Isolda', 23, 'z2', 2], ['Brígida', 8, 'z1', 0]]), sent);

    // Act
    fireEvent.click(document.querySelectorAll<HTMLButtonElement>('.ab-heroi')[0]!);

    // Assert
    expect(sent).toEqual([]);
    expect(document.querySelectorAll('.ab-heroi')[0]?.getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelector('.ab-placa b')?.textContent).toBe('Isolda');
    expect(document.querySelector('.ab-placa .ab-placa-linha')?.textContent).toBe('Guerreiro · Nível 23');
  });

  it('Jogar com outro herói escolhido troca o ativo pelo comando e acende a marca com a frase da zona dele', async () => {
    // Arrange
    const sent: Command[] = [];
    const st = stateWith([['Isolda', 23, 'z2', 2], ['Brígida', 8, 'z1', 0]]);
    mount(st, sent);
    fireEvent.click(document.querySelectorAll<HTMLButtonElement>('.ab-heroi')[0]!);

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Jogar' }));

    // Assert
    await waitFor(() => expect(sent).toEqual([{ type: 'selectChar', id: st.characters[0]!.id }]));
    expect((await screen.findByRole('status')).textContent).toBe('Isolda volta ao Salão da Geada, no Círculo II.');
  });

  it('clique duplo em Jogar troca o herói uma vez só (cada selectChar reinicia o mapa)', async () => {
    // Arrange
    const sent: Command[] = [];
    const st = stateWith([['Isolda', 23, 'z2', 2], ['Brígida', 8, 'z1', 0]]);
    mount(st, sent);
    fireEvent.click(document.querySelectorAll<HTMLButtonElement>('.ab-heroi')[0]!);
    const play = screen.getByRole('button', { name: 'Jogar' });

    // Act
    fireEvent.click(play);
    fireEvent.click(play);

    // Assert
    await screen.findByRole('status');
    expect(sent).toEqual([{ type: 'selectChar', id: st.characters[0]!.id }]);
  });

  it('Jogar com o herói ativo não manda comando (o selectChar reiniciaria o mapa dele)', async () => {
    // Arrange
    const sent: Command[] = [];
    mount(stateWith([['Isolda', 23, 'z2', 2], ['Brígida', 8, 'z1', 0]]), sent);

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Jogar' }));

    // Assert
    expect((await screen.findByRole('status')).textContent).toBe('Brígida volta ao Pátio em Cinzas.');
    expect(sent).toEqual([]);
  });

  it('Excluir pergunta antes; "Manter" fecha sem nada, "Excluir para sempre" exclui o escolhido pelo comando', async () => {
    // Arrange
    const sent: Command[] = [];
    const st = stateWith([['Isolda', 23, 'z2', 2], ['Brígida', 8, 'z1', 0]]);
    mount(st, sent);
    fireEvent.click(document.querySelectorAll<HTMLButtonElement>('.ab-heroi')[0]!);

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    const text = screen.getByRole('dialog', { name: 'Excluir herói' }).textContent;
    fireEvent.click(screen.getByRole('button', { name: 'Manter' }));
    const afterKeep = [...sent];
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir para sempre' }));

    // Assert
    expect(text).toContain('Excluir Isolda (nível 23) para sempre?');
    expect(afterKeep).toEqual([]);
    await waitFor(() => expect(sent).toEqual([{ type: 'deleteChar', id: st.characters[0]!.id }]));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Esc fecha a confirmação de excluir sem excluir', () => {
    // Arrange
    const sent: Command[] = [];
    mount(stateWith([['Isolda', 23, 'z2', 2]]), sent);
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));

    // Act
    fireEvent.keyDown(window, { key: 'Escape' });

    // Assert
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(sent).toEqual([]);
  });

  it('"Novo herói" abre a criação com Voltar; Esc volta para a lista', () => {
    // Arrange
    mount(stateWith([['Isolda', 23, 'z2', 2]]));

    // Act
    fireEvent.click(screen.getByRole('button', { name: /Novo herói/ }));
    const inCreate = screen.getByRole('heading', { level: 2 }).textContent;
    const back = !!screen.queryByRole('button', { name: 'Voltar' });
    fireEvent.keyDown(window, { key: 'Escape' });

    // Assert
    expect(inCreate).toBe('Novo herói');
    expect(back).toBe(true);
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Heróis da Era');
  });

  it('"Pular a campanha" é a chave do kit (switch) e só aparece quando a Era já tem a campanha concluída', async () => {
    // Arrange
    const sent: Command[] = [];
    const st = { ...stateWith([['Isolda', 23, 'z2', 2]]), canSkipCampaign: true };
    mount(st, sent);
    fireEvent.click(screen.getByRole('button', { name: /Novo herói/ }));

    // Act
    const sw = screen.getByRole('switch', { name: /Pular a campanha/ });
    fireEvent.click(sw);
    fireEvent.input(screen.getByRole('textbox', { name: 'Nome do herói' }), { target: { value: 'Maren' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar herói' }));

    // Assert
    expect(sw.classList.contains('chave')).toBe(true);
    await waitFor(() => expect(sent).toEqual([{ type: 'createChar', name: 'Maren', skipCampaign: true }]));
  });

  it('com a Era cheia, não oferece "Novo herói"', () => {
    // Arrange
    const st = { ...stateWith([['Isolda', 23, 'z2', 2]]), maxCharacters: 1 };

    // Act
    mount(st);

    // Assert
    expect(screen.queryByRole('button', { name: /Novo herói/ })).toBeNull();
    expect(screen.getByText('1 de 1')).toBeTruthy();
  });
});

describe('criação em pé: a carta compacta (pedido da coordenação)', () => {
  const viewport = (width: number, height: number) =>
    (window as unknown as { happyDOM: { setViewport(v: { width: number; height: number }): void } }).happyDOM.setViewport({ width, height });
  afterEach(() => viewport(1024, 768));

  it('em pé, a descrição curta e as 4 skills só com o ícone, com o nome no alt e no title; deitado, a descrição inteira', () => {
    // Arrange
    viewport(360, 760);
    mount(stateWith([]));
    const imgs = [...document.querySelectorAll<HTMLImageElement>('.ab-skills img')];
    const portrait = { desc: document.querySelector('.ab-desc')?.textContent, alts: imgs.map((i) => i.alt), titles: imgs.map((i) => i.title) };
    cleanup();

    // Act
    viewport(1280, 720);
    mount(stateWith([]));

    // Assert
    const names = (CLASS_SHOWCASE.warrior ?? []).map((id) => t(`skill.${id}`));
    expect(portrait).toEqual({ desc: t('opening.descShort.warrior'), alts: names, titles: names });
    expect(document.querySelector('.ab-desc')?.textContent).toBe(t('opening.desc.warrior'));
    expect([...document.querySelectorAll<HTMLImageElement>('.ab-skills img')].map((i) => i.alt)).toEqual(['', '', '', '']);
  });
});

describe('textos e dados da abertura', () => {
  it('cada zona dos dados tem a frase de volta, com o nome da zona dentro (renomear a zona não deixa a frase velha)', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    const missing = DATA.zones.zones.filter((z) => !hasKey(`opening.back.${z.id}`) || !backText({ name: 'X', zone: z.id, circle: 0 }).includes(t(`zone.${z.id}`)));

    // Assert
    expect(missing.map((z) => z.id)).toEqual([]);
  });

  it('Círculo 0 é a campanha; do 1 em diante, o número romano', () => {
    // Arrange
    setLang('pt-BR');

    // Act + Assert
    expect(whereText({ zone: 'z4', circle: 0 })).toBe('Forja Profana · Campanha');
    expect(whereText({ zone: 'z4', circle: 4 })).toBe('Forja Profana · Círculo IV');
  });

  it('as skills da carta da classe existem na classe, têm ícone e nome; as classes futuras têm nome', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    const bad = Object.entries(CLASS_SHOWCASE).flatMap(([cls, ids]) => {
      const skills = DATA.classes.classes.find((c) => c.id === cls)?.skills.map((s) => s.id) ?? [];
      return ids.filter((id) => !skills.includes(id) || !skillIcon(id) || !hasKey(`skill.${id}`)).map((id) => `${cls}:${id}`);
    });

    // Assert
    expect(bad).toEqual([]);
    expect(FUTURE_CLASSES.filter((c) => !hasKey(`char.class.${c}`))).toEqual([]);
  });
});

describe('Opções → "Heróis da Era"', () => {
  it('no jogo, o botão leva à abertura; na abertura, o botão não aparece', () => {
    // Arrange
    const st = stateWith([['Isolda', 23, 'z2', 2]]);
    render(<RuntimeProvider value={{ client: client(st), sfx: null }}><SettingsPanel state={st} /></RuntimeProvider>);

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Ir para a abertura' }));

    // Assert
    expect(titleOpen.value).toBe(true);
    expect(screen.queryByRole('button', { name: 'Ir para a abertura' })).toBeNull();
  });
});

type HeroSpec = [name: string, level: number, zone: string, circle: number];

/** Estado de verdade (do worker) com os heróis pedidos; o último criado fica ativo. */
function stateWith(heroes: HeroSpec[]): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  for (const [name, level, zone, circle] of heroes) {
    g.apply({ type: 'createChar', name, skipCampaign: false });
    const c = g.char!;
    c.level = level;
    c.mapChoice = { zone, circle };
  }
  return buildState(g, []);
}

function client(state: StateSnapshot, sent: Command[] = []): GameClient {
  return {
    testMode: true, state: signal(state), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (cmd: Command): Promise<CommandResult> => { sent.push(cmd); return Promise.resolve({ ok: true }); },
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
}

function mount(state: StateSnapshot, sent: Command[] = []): void {
  render(<RuntimeProvider value={{ client: client(state, sent), sfx: null }}><Opening state={state} /></RuntimeProvider>);
}
