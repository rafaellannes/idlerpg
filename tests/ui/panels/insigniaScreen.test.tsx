// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import type { ComponentChildren } from 'preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../../src/bridge/protocol';
import type { SkillView, StateSnapshot } from '../../../src/bridge/snapshots';
import { setLang } from '../../../src/i18n';
import { DATA } from '../../../src/sim/data';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState } from '../../../src/sim/snapshot';
import { InsigniaPanel } from '../../../src/ui/panels/insigniaScreen';
import { SkillsScreen, SkillsSubtitle, skillsView } from '../../../src/ui/panels/skillScreen';
import { RuntimeProvider, confirmRequest, type GameClient } from '../../../src/ui/runtime';

/**
 * Tela de Insígnias pelo esqueleto aprovado (docs/auditoria/2026-12-10-ui/prototipo-insignias): os encaixes da skill, as
 * guardadas por família com a legenda do ▲, e a carta com motivo, dependência, prévia em três números e o botão. Cabe ou
 * não, motivo, dependência, ganho e em que encaixe entra vêm do worker.
 */
afterEach(() => { cleanup(); confirmRequest.value = null; skillsView.value = 'ranks'; document.documentElement.classList.remove('retrato'); });

describe('Insígnias: a vista dentro da tela de Skills', () => {
  it('o seletor ao lado do título troca Ranks por Insígnias, e a vista mostra encaixes, guardadas e a carta vazia', () => {
    // Arrange
    const state = hero((g) => { g.eco.grant('ins:brutality', 1, 'teste'); });
    render(<Wrap><SkillsSubtitle state={state} /><SkillsScreen state={state} /></Wrap>);

    // Act
    fireEvent.click(screen.getByRole('radio', { name: 'Insígnias' }));

    // Assert
    expect(screen.getByRole('radio', { name: 'Insígnias' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('heading', { name: 'Encaixes' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Insígnias guardadas' })).toBeTruthy();
    expect(screen.getByText(/Escolha uma Insígnia guardada/)).toBeTruthy();
    expect(document.querySelector('.skl-trilha')).toBeNull();
  });

  it('a fileira de Insígnias dos ranks leva à vista nova', () => {
    // Arrange
    const state = hero();
    render(<Wrap><SkillsScreen state={state} /></Wrap>);

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Ver as Insígnias' }));

    // Assert
    expect(skillsView.value).toBe('insignias');
  });

  it('escolher uma guardada mostra a prévia nos três números, e trocar de skill apaga a prévia (ela era da outra skill)', () => {
    // Arrange
    const state = hero((g) => {
      // a vaga de Área aberta, com uma skill nela: duas skills na barra para trocar
      const ch = g.char!;
      ch.level = 34; ch.progress.cleared.push('z1', 'z2'); g.syncSlots(ch); ch.skillPoints = 2;
      const area = DATA.classes.classes.find((k) => k.id === ch.classId)!.skills.find((x) => x.kind === 'area')!.id;
      g.apply({ type: 'allocNode', nodeId: area });
      g.apply({ type: 'setLoadout', slot: 1, skillId: area });
      g.eco.grant('ins:conv_fire', 1, 'teste');
    });
    skillsView.value = 'insignias';
    render(<Wrap><SkillsScreen state={state} /></Wrap>);
    const dano = () => document.querySelector('.numeros .delta')!;

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Insígnia da Brasa/ }));
    const comPrevia = !dano().classList.contains('vazia');
    const outra = [...document.querySelectorAll<HTMLButtonElement>('.skl-barra .vaga button')].find((b) => !b.classList.contains('zero') && !b.closest('.vaga')!.classList.contains('on'));
    fireEvent.click(outra!);

    // Assert
    expect([comPrevia, dano().classList.contains('vazia')]).toEqual([true, true]);
  });

  it('na fileira dos ranks, o ▲ acende quando qualquer dos três números sobe (o Estopim só sobe a limpeza)', () => {
    // Arrange
    const state = hero((g) => { g.eco.grant('ins:fuse', 1, 'teste'); });
    const fuse = skill(state, 'cleave').insigniaOptions.find((o) => o.id === 'fuse')!;

    // Act
    render(<Wrap><SkillsScreen state={state} /></Wrap>);

    // Assert: o Estopim não mexe no alvo único, mas a limpeza sobe
    expect(fuse.gain.single).toBe(0);
    expect(fuse.gain.clear).toBeGreaterThan(0);
    expect(document.querySelector('.skl .gema .seta')).toBeTruthy();
  });
});

describe('Insígnias: guardadas por família', () => {
  it('as três famílias com o texto aprovado, a legenda do ▲ e os medalhões de verdade', () => {
    // Arrange
    const state = hero((g) => { g.eco.grant('ins:brutality', 2, 'teste'); g.eco.grant('ins:wide', 1, 'teste'); g.eco.grant('ins:conv_fire', 1, 'teste'); });

    // Act
    panel(state);

    // Assert
    expect(screen.getByText('Aumentam os números da skill: dano, área, velocidade.')).toBeTruthy();
    expect(screen.getByText('Trocam o tipo de dano. Só cabe uma por skill.')).toBeTruthy();
    expect(screen.getByText('Fazem algo acontecer quando a skill acerta ou mata.')).toBeTruthy();
    expect(screen.getByText('Melhora a skill escolhida em')).toBeTruthy();
    const b = screen.getByRole('button', { name: /^Insígnia da Brutalidade/ });
    expect(b.querySelector('img.arte')?.getAttribute('src')).toMatch(/brutality-64/);
    expect(screen.getByRole('button', { name: /^Insígnia da Vastidão/ }).classList.contains('nao-cabe')).toBe(true);
  });
});

describe('Insígnias: a carta', () => {
  it('a que cabe mostra a descrição com os números, a prévia em três números e encaixa onde o worker diz', async () => {
    // Arrange
    const state = hero((g) => { g.eco.grant('ins:brutality', 1, 'teste'); });
    const { sent } = panel(state);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Insígnia da Brutalidade/ }));
    const carta = document.querySelector<HTMLElement>('.ins-carta')!;
    fireEvent.click(within(carta).getByRole('button', { name: 'Encaixar em Golpe Cortante' }));

    // Assert
    expect(carta.textContent).toContain('Força · guardadas: 1');
    expect(carta.textContent).not.toContain('{');
    expect([...carta.querySelectorAll('.ins-linha .rot')].map((e) => e.textContent)).toEqual(['Alvo único', 'Limpeza', 'Defesa']);
    await waitFor(() => expect(sent).toEqual([{ type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: 'brutality' }]));
  });

  it('a que não cabe diz o motivo em palavras, sem prévia nem botão de encaixar', () => {
    // Arrange
    const state = hero((g) => { g.eco.grant('ins:wide', 1, 'teste'); });
    panel(state);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Insígnia da Vastidão/ }));

    // Assert
    const carta = document.querySelector<HTMLElement>('.ins-carta')!;
    expect(within(carta).getByText(/só skills de área/)).toBeTruthy();
    expect(carta.querySelector('.ins-previa')).toBeNull();
    expect(within(carta).queryByRole('button', { name: /Encaixar|Trocar/ })).toBeNull();
    expect(carta.textContent).not.toContain('{');
  });

  it('a dependência aparece: a Fagulha num golpe que não choca avisa que não faz nada', () => {
    // Arrange
    const state = hero((g) => { g.eco.grant('ins:spark', 1, 'teste'); });
    panel(state);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Insígnia da Fagulha/ }));

    // Assert
    expect(document.querySelector('.ins-carta .ins-precisa.falta')?.textContent).toBe('Esta skill não choca: sem dano de raio a Insígnia não faz nada');
  });

  it('com os dois encaixes cheios, o botão diz qual sai (o do encaixe que o worker escolheu)', async () => {
    // Arrange
    const state = hero((g) => {
      for (const id of ['brutality', 'execute', 'stun']) g.eco.grant(`ins:${id}`, 1, 'teste');
      g.apply({ type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: 'brutality' });
      g.apply({ type: 'setInsignia', skillId: 'cleave', index: 1, insigniaId: 'execute' });
    });
    const index = skill(state, 'cleave').insigniaOptions.find((o) => o.id === 'stun')!.index;
    const out = skill(state, 'cleave').insignias[index]!;
    const { sent } = panel(state);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Insígnia do Impacto/ }));
    fireEvent.click(screen.getByRole('button', { name: `Trocar pela ${out === 'brutality' ? 'Insígnia da Brutalidade' : 'Insígnia do Carrasco'}` }));

    // Assert
    await waitFor(() => expect(sent).toEqual([{ type: 'setInsignia', skillId: 'cleave', index, insigniaId: 'stun' }]));
  });

  it('a encaixada mostra "encaixada" e o botão Tirar', async () => {
    // Arrange
    const state = hero((g) => { g.eco.grant('ins:brutality', 1, 'teste'); g.apply({ type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: 'brutality' }); });
    const { sent } = panel(state);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^1º encaixe: Insígnia da Brutalidade/ }));
    fireEvent.click(within(document.querySelector<HTMLElement>('.ins-carta')!).getByRole('button', { name: 'Tirar' }));

    // Assert
    expect(document.querySelector('.ins-carta')?.textContent).toContain('Força · encaixada');
    await waitFor(() => expect(sent).toEqual([{ type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: null }]));
  });

  it('dois cliques no medalhão encaixam direto', async () => {
    // Arrange
    const state = hero((g) => { g.eco.grant('ins:execute', 1, 'teste'); });
    const { sent } = panel(state);

    // Act
    fireEvent.dblClick(screen.getByRole('button', { name: /^Insígnia do Carrasco/ }));

    // Assert
    await waitFor(() => expect(sent).toEqual([{ type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: 'execute' }]));
  });

  it('numa aura, os encaixes dão lugar à frase em palavras', () => {
    // Arrange
    const state = hero();

    // Act
    panel(state, 'ironskin');

    // Assert
    expect(screen.getByText(/^Auras não recebem Insígnias\./)).toBeTruthy();
    expect(document.querySelector('.ins-encaixe')).toBeNull();
  });

  it('no celular em pé a carta é uma folha que só abre ao escolher, com Fechar', () => {
    // Arrange
    document.documentElement.classList.add('retrato');
    const state = hero((g) => { g.eco.grant('ins:brutality', 1, 'teste'); });
    panel(state);
    const carta = document.querySelector<HTMLElement>('.ins-carta')!;
    const closedBefore = !carta.classList.contains('aberta');

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Insígnia da Brutalidade/ }));
    const openAfter = carta.classList.contains('aberta');
    fireEvent.click(within(carta).getByRole('button', { name: 'Fechar' }));

    // Assert
    expect([closedBefore, openAfter, carta.classList.contains('aberta')]).toEqual([true, true, false]);
  });
});

describe('Insígnias: teclado', () => {
  it('Fechar a folha devolve o foco ao medalhão escolhido (o botão some com a folha)', () => {
    // Arrange
    document.documentElement.classList.add('retrato');
    const state = hero((g) => { g.eco.grant('ins:brutality', 1, 'teste'); });
    panel(state);
    const medal = screen.getByRole('button', { name: /^Insígnia da Brutalidade/ });

    // Act
    fireEvent.click(medal);
    fireEvent.click(within(document.querySelector<HTMLElement>('.ins-carta')!).getByRole('button', { name: 'Fechar' }));

    // Assert
    expect(document.activeElement).toBe(medal);
  });
});

function Wrap({ children, client = fakeClient().client }: { children: ComponentChildren; client?: GameClient }) {
  return <RuntimeProvider value={{ client, sfx: null }}>{children}</RuntimeProvider>;
}

function panel(state: StateSnapshot, id = 'cleave') {
  const { client, sent } = fakeClient();
  const run = async (cmd: Command) => (await client.send(cmd)).ok;
  render(<Wrap client={client}><InsigniaPanel view={skill(state, id)} owned={state.trades.insignia.owned} run={run} /></Wrap>);
  return { sent };
}

function skill(state: StateSnapshot, id: string): SkillView {
  return state.tree!.skills.find((s) => s.id === id)!;
}

function hero(setup: (g: Game) => void = () => undefined): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  setup(g);
  return buildState(g, []);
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
