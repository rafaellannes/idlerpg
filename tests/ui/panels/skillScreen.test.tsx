// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../../src/bridge/protocol';
import type { StateSnapshot } from '../../../src/bridge/snapshots';
import { setLang } from '../../../src/i18n';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState } from '../../../src/sim/snapshot';
import { SkillsScreen } from '../../../src/ui/panels/skillScreen';
import { TalentsScreen } from '../../../src/ui/panels/talents';
import { HeroScreen } from '../../../src/ui/heroScreen';
import { TAB_ORDER, openWindow } from '../../../src/ui/nav';
import { RuntimeProvider, confirmRequest, type GameClient } from '../../../src/ui/runtime';

/**
 * Tela de Skills pelo esqueleto aprovado (docs/auditoria/2026-12-10-ui/prototipo-skills): a barra com as 4 vagas, a
 * trilha de 10 ranks com os marcos, as opções da vaga, as Insígnias e o Redistribuir. Cada gesto vira um comando; os
 * números da prévia vêm prontos do worker.
 */
afterEach(() => { cleanup(); confirmRequest.value = null; openWindow.value = null; document.documentElement.classList.remove('retrato'); });

describe('Skills: a barra e a skill em foco', () => {
  it('a barra mostra as 4 vagas com a skill e o rank, sem controle nativo do navegador', () => {
    // Arrange
    const state = hero((g) => { opened(g); });

    // Act
    const { container } = mount(state);

    // Assert
    for (const slot of ['Principal', 'Área', 'Buff/Aura', 'Suprema']) expect(screen.getByRole('button', { name: new RegExp(`^${slot}: .+, rank \\d`) })).toBeTruthy();
    expect(container.querySelectorAll('select, input').length).toBe(0);
  });

  it('clicar numa vaga mostra a skill dela no foco', () => {
    // Arrange
    const state = hero((g) => { opened(g); });
    mount(state);
    const area = state.tree!.skills.find((s) => s.id === state.tree!.loadout[1])!;

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Área: / }));

    // Assert
    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe(screen.getByRole('button', { name: /^Área: / }).getAttribute('aria-label')!.split(': ')[1]!.split(',')[0]);
    expect(area.kind).toBe('area');
  });
});

describe('Skills: a trilha de ranks', () => {
  it('a próxima marca e o ícone grande pedem +1 rank da skill em foco', async () => {
    // Arrange
    const state = hero((g) => { g.char!.level = 12; g.char!.skillPoints = 2; });
    const { client, sent } = fakeClient();
    mount(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Rank 2\. clique para pôr 1 ponto/ }));
    await Promise.resolve();
    fireEvent.click(screen.getByRole('button', { name: /^Golpe Cortante: clique para subir 1 rank/ }));
    await Promise.resolve();

    // Assert
    expect(sent).toEqual([{ type: 'allocNode', nodeId: 'cleave' }, { type: 'allocNode', nodeId: 'cleave' }]);
  });

  it('dois cliques no ícone grande de uma skill fora da barra só sobem rank: não trocam a skill da vaga', async () => {
    // Arrange
    const state = hero((g) => { g.char!.level = 12; g.char!.skillPoints = 2; });
    const { client, sent } = fakeClient();
    mount(state, client);
    fireEvent.click(screen.getByRole('button', { name: /^Golpe Pesado, rank 1/ }));
    const big = screen.getByRole('button', { name: /^Golpe Pesado: clique para subir 1 rank/ });

    // Act
    fireEvent.click(big);
    fireEvent.click(big);
    fireEvent.dblClick(big);
    await Promise.resolve();

    // Assert
    expect(sent.filter((c) => c.type === 'setLoadout')).toEqual([]);
  });

  it('no toque, o ícone grande abre a carta com a descrição e "Subir 1 rank"', async () => {
    // Arrange
    document.documentElement.classList.add('retrato');
    const state = hero((g) => { g.char!.level = 12; g.char!.skillPoints = 1; });
    const { client, sent } = fakeClient();
    mount(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Golpe Cortante: clique para subir 1 rank/ }));
    const card = document.getElementById('carta-skill')!.textContent!;
    fireEvent.click(screen.getByRole('button', { name: 'Subir 1 rank' }));
    await Promise.resolve();

    // Assert
    expect(card).toContain('Golpe rápido em quem está na frente');
    expect(sent).toEqual([{ type: 'allocNode', nodeId: 'cleave' }]);
  });

  it('sem ponto, a marca seguinte não pede nada', () => {
    // Arrange
    const state = hero((g) => { g.char!.level = 12; g.char!.skillPoints = 0; });
    const { client, sent } = fakeClient();
    mount(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Rank 2/ }));

    // Assert
    expect(sent).toEqual([]);
    expect(screen.queryByRole('button', { name: /clique para pôr 1 ponto/ })).toBeNull();
  });

  it('o botão direito (ou Delete) na última marca devolve o ponto posto', () => {
    // Arrange
    const state = hero((g) => { g.char!.level = 8; g.char!.tree.cleave = 2; });
    const { client, sent } = fakeClient();
    mount(state, client);
    const last = screen.getByRole('button', { name: /^Rank 2\. Delete devolve/ });

    // Act
    fireEvent.contextMenu(last);
    fireEvent.keyDown(last, { key: 'Delete' });

    // Assert
    expect(sent).toEqual([{ type: 'refundSkill', skillId: 'cleave' }, { type: 'refundSkill', skillId: 'cleave' }]);
  });

  it('com o mouse na próxima marca, os três números mostram a prévia de +1 rank que veio do worker', () => {
    // Arrange
    const state = hero((g) => { g.char!.level = 12; g.char!.skillPoints = 1; g.char!.tree.cleave = 3; });
    const preview = state.tree!.skills.find((s) => s.id === 'cleave')!.rankPreview!;
    mount(state);

    // Act
    fireEvent.mouseEnter(screen.getByRole('button', { name: /^Rank 4\. clique para pôr 1 ponto/ }));

    // Assert
    const card = document.getElementById('carta-skill')!;
    expect(card.textContent).toContain('Rank 4');
    expect(card.textContent).toContain('Marco: escolha entre Corte Largo e Sangria.');
    expect(card.querySelector('.comparar')!.textContent).toContain(preview.dps > 0 ? `Dano +${preview.dps}` : 'Dano —');
  });

  it('a marca depois do teto diz em que nível abre', () => {
    // Arrange: nível 4, rank máximo 2 (sobe a cada 4 níveis)
    const state = hero((g) => { g.char!.level = 4; });
    mount(state);

    // Act
    fireEvent.mouseEnter(screen.getByRole('button', { name: /^Rank 5\. abre no nível 8/ }));

    // Assert
    expect(document.getElementById('carta-skill')!.textContent).toContain('Abre no nível 8');
  });
  it('chegando pelo teclado numa marca, a carta aparece como com o mouse', () => {
    // Arrange
    const state = hero((g) => { g.char!.level = 12; g.char!.skillPoints = 1; });
    mount(state);

    // Act
    fireEvent.focus(screen.getByRole('button', { name: /^Rank 2\. clique para pôr 1 ponto/ }));

    // Assert
    expect(document.getElementById('carta-skill')!.textContent).toContain('Rank 2');
  });
});

describe('Skills: os marcos', () => {
  it('cada marco é um medalhão com o nome; passar o mouse mostra o efeito', () => {
    // Arrange
    const state = hero((g) => { g.char!.level = 16; g.char!.tree.cleave = 4; });

    // Act
    mount(state);
    fireEvent.mouseEnter(screen.getByRole('button', { name: /^Corte Largo/ }));

    // Assert
    expect(screen.getByRole('button', { name: /^Fio Afiado \(rank 2\)/ })).toBeTruthy();
    expect(document.getElementById('carta-skill')!.textContent).toContain('+2 alvos por golpe, em arco');
  });

  it('alcançar o rank de um marco acende os medalhões dele', async () => {
    // Arrange
    const state = hero((g) => { g.char!.level = 16; g.char!.skillPoints = 1; g.char!.tree.cleave = 3; });
    const { container } = mount(state);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Rank 4\. clique para pôr 1 ponto/ }));
    await new Promise((r) => setTimeout(r, 0));

    // Assert
    const lit = [...container.querySelectorAll('.medalhao.acende')].map((b) => b.getAttribute('aria-label')!.split(',')[0]);
    expect(lit).toEqual(['Corte Largo (rank 4)', 'Sangria (rank 4)']);
  });

  it('clicar na outra opção de um marco alcançado pede chooseBranch', () => {
    // Arrange
    const state = hero((g) => { g.char!.level = 16; g.char!.tree.cleave = 4; });
    const { client, sent } = fakeClient();
    mount(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Sangria/ }));

    // Assert
    expect(sent).toEqual([{ type: 'chooseBranch', skillId: 'cleave', at: 4, optionId: 'cleave_bleed' }]);
  });
});

describe('Skills: como a heroína usa a skill', () => {
  it('a Suprema mostra, em ícone e na carta, quantos inimigos a IA espera (o número vem do worker)', () => {
    // Arrange
    const state = hero((g) => { opened(g); });
    const ult = state.tree!.skills.find((s) => s.id === state.tree!.loadout[3])!;
    mount(state);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Suprema: / }));
    const icon = screen.getByRole('button', { name: `A IA guarda para chefes, raros ou ${ult.use.minEnemies} ou mais inimigos` });
    fireEvent.focus(icon);

    // Assert
    expect(icon.textContent).toBe(`${ult.use.minEnemies}+`);
    expect(document.getElementById('carta-skill')!.textContent).toContain(`${ult.use.minEnemies} ou mais inimigos`);
  });
});

describe('Skills: as opções da vaga', () => {
  it('vendo uma skill fora da barra, "Pôr na barra" troca, e o texto diz qual sai', () => {
    // Arrange
    const state = hero();
    const { client, sent } = fakeClient();
    mount(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Golpe Pesado, rank 1/ }));
    const sai = screen.getByText('sai Golpe Cortante');
    fireEvent.click(screen.getByRole('button', { name: 'Pôr na barra' }));

    // Assert
    expect(sai).toBeTruthy();
    expect(sent).toEqual([{ type: 'setLoadout', slot: 0, skillId: 'heavy' }]);
  });

  it('dois cliques numa opção aprendida também põem na barra', () => {
    // Arrange
    const { client, sent } = fakeClient();
    mount(hero(), client);

    // Act
    fireEvent.dblClick(screen.getByRole('button', { name: /^Golpe Pesado, rank 1/ }));

    // Assert
    expect(sent).toEqual([{ type: 'setLoadout', slot: 0, skillId: 'heavy' }]);
  });

  it('passar o mouse numa opção fora da barra mostra a prévia da troca', () => {
    // Arrange
    const state = hero((g) => { g.char!.level = 10; g.char!.tree.heavy = 3; });
    mount(state);

    // Act
    fireEvent.mouseEnter(screen.getByRole('button', { name: /^Golpe Pesado, rank 3/ }));

    // Assert
    const chips = document.querySelector('#carta-skill .comparar')!.textContent!;
    expect(chips).toMatch(/Dano/);
    expect(chips).toMatch(/Vida/);
  });
});

describe('Skills: Insígnias', () => {
  it('dois cliques (ou Enter) numa Insígnia guardada encaixam no 1º encaixe livre', () => {
    // Arrange
    const state = hero((g) => { g.eco.grant('ins:brutality', 1, 'teste'); });
    const { client, sent } = fakeClient();
    mount(state, client);
    const gem = screen.getByRole('button', { name: /^Insígnia da Brutalidade, 1/ });

    // Act
    fireEvent.dblClick(gem);
    fireEvent.keyDown(gem, { key: 'Enter' });

    // Assert
    expect(sent).toEqual([
      { type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: 'brutality' },
      { type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: 'brutality' },
    ]);
  });

  it('encaixar faz o encaixe piscar (o som sozinho não bastava)', async () => {
    // Arrange
    const state = hero((g) => { g.eco.grant('ins:brutality', 1, 'teste'); });
    const { container } = mount(state);

    // Act
    fireEvent.dblClick(screen.getByRole('button', { name: /^Insígnia da Brutalidade, 1/ }));
    await new Promise((r) => setTimeout(r, 0));

    // Assert
    expect([...container.querySelectorAll('.encaixe')].map((e) => e.classList.contains('recebe'))).toEqual([true, false]);
  });

  it('um segundo elemento pergunta pelo nome o que sai e o que entra, e reenvia confirmado', async () => {
    // Arrange
    const state = hero((g) => { g.eco.grant('ins:conv_fire', 1, 'teste'); });
    const sent: Command[] = [];
    const client: GameClient = { ...fakeClient().client, send: (cmd) => { sent.push(cmd); return Promise.resolve(sent.length > 1 ? { ok: true }
      : { ok: false, err: 'confirm.swapElement', errParams: { from: 'ins.conv_light', to: 'ins.conv_fire' }, needsConfirm: true }); } };
    mount(state, client);

    // Act
    fireEvent.dblClick(screen.getByRole('button', { name: /^Insígnia da Brasa, 1/ }));
    await new Promise((r) => setTimeout(r, 0));
    const asked = confirmRequest.value!.message;
    confirmRequest.value!.onYes();

    // Assert
    expect(asked).toBe('Só cabe um elemento por skill. Trocar Insígnia do Trovão por Insígnia da Brasa?');
    expect(sent[1]).toEqual({ type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: 'conv_fire', confirm: true });
  });

  it('o botão direito (ou Delete) no encaixe tira a Insígnia e guarda', () => {
    // Arrange
    const state = hero((g) => { g.eco.grant('ins:brutality', 1, 'teste'); g.apply({ type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: 'brutality' }); });
    const { client, sent } = fakeClient();
    mount(state, client);
    const socket = screen.getByRole('button', { name: /^Insígnia da Brutalidade\. Delete tira/ });

    // Act
    fireEvent.contextMenu(socket);
    fireEvent.keyDown(socket, { key: 'Delete' });

    // Assert
    expect(sent).toEqual([
      { type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: null },
      { type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: null },
    ]);
  });

  it('o ▲ marca as Insígnias que sobem qualquer dos três números: alvo, limpeza ou defesa (o ganho vem do worker)', () => {
    // Arrange
    const state = hero((g) => { for (const id of ['brutality', 'vamp', 'stun', 'execute']) g.eco.grant(`ins:${id}`, 1, 'teste'); });
    const options = state.tree!.skills.find((s) => s.id === 'cleave')!.insigniaOptions;

    // Act
    const { container } = mount(state);

    // Assert
    const gems = [...container.querySelectorAll<HTMLElement>('.gema')];
    expect(gems.length).toBe(options.length);
    const sobe = (o: (typeof options)[number]) => o.gain.single > 0.0005 || o.gain.clear > 0.0005 || o.gain.defense > 0.0005;
    expect(options.some(sobe)).toBe(true);
    expect(gems.map((g) => !!g.querySelector('.seta'))).toEqual(options.map(sobe));
  });

  it('com o mouse numa Insígnia, a carta mostra o efeito e a prévia do worker', () => {
    // Arrange
    const state = hero((g) => { g.eco.grant('ins:brutality', 1, 'teste'); });
    mount(state);

    // Act
    fireEvent.mouseEnter(screen.getByRole('button', { name: /^Insígnia da Brutalidade, 1/ }));

    // Assert
    const card = document.getElementById('carta-skill')!;
    expect(card.textContent).toContain('+30% mais dano físico');
    expect(card.querySelector('.comparar')).toBeTruthy();
  });

  it('no toque (em pé), tocar na Insígnia abre a carta presa com "Encaixar"', () => {
    // Arrange
    document.documentElement.classList.add('retrato');
    const state = hero((g) => { g.eco.grant('ins:brutality', 1, 'teste'); });
    const { client, sent } = fakeClient();
    mount(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Insígnia da Brutalidade, 1/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Encaixar' }));

    // Assert
    expect(sent).toEqual([{ type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: 'brutality' }]);
  });

  it('no toque, tocar na última marca abre a carta com "Devolver"', () => {
    // Arrange
    document.documentElement.classList.add('retrato');
    const state = hero((g) => { g.char!.level = 8; g.char!.tree.cleave = 2; });
    const { client, sent } = fakeClient();
    mount(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Rank 2\. Delete devolve/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Devolver' }));

    // Assert
    expect(sent).toEqual([{ type: 'refundSkill', skillId: 'cleave' }]);
  });
});

describe('Skills: ponto sem skill para subir (teste do usuário, P0 1a; pontos separados desde a F11)', () => {
  it('no nível 3, o ponto de skill espera o rank 2 e a tela leva os de Talento até a árvore: 2 cliques até gastar', async () => {
    // Arrange: rank 2 só abre no nível 4; os talentos do 1º anel estão abertos
    const state = hero((g) => { g.char!.level = 3; g.char!.skillPoints = 1; g.char!.talentPoints = 1; });
    const { client, sent } = fakeClient();
    openWindow.value = 'skills';
    render(
      <RuntimeProvider value={{ client, sfx: null }}>
        <HeroScreen tabs={TAB_ORDER} dots={{}}>{(id) => (id === 'talents' ? <TalentsScreen state={state} /> : <SkillsScreen state={state} />)}</HeroScreen>
      </RuntimeProvider>,
    );
    const reason = screen.getByRole('status').textContent;

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Ir para Talentos' }));
    await Promise.resolve();
    const free = document.querySelector<HTMLElement>('.tal-no.livre')!;
    fireEvent.click(free);
    await Promise.resolve();

    // Assert: o ponto de skill não vai para os Talentos; o de Talento sim
    expect(reason).toBe('Rank 2 no nível 4. O ponto de Talento entra na árvore: gaste em Talentos.');
    expect(openWindow.value).toBe('talents');
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ type: 'allocNode' });
    expect(state.tree!.entries.find((e) => e.id === (sent[0] as { nodeId: string }).nodeId)?.isSkill).toBe(false);
  });

  it('só com pontos de Talento, a tela de Skills diz onde eles entram, sem contar como ponto de skill', () => {
    // Act
    mount(hero((g) => { g.char!.level = 4; g.char!.skillPoints = 0; g.char!.talentPoints = 3; }));

    // Assert
    expect(screen.getByRole('status').textContent).toBe('Os 3 pontos de Talento entram na árvore: gaste em Talentos.');
    expect(screen.getByRole('button', { name: 'Ir para Talentos' })).toBeTruthy();
    expect(screen.getByText('nenhum ponto')).toBeTruthy();
  });

  it('ponto de skill esperando o teto e nenhum de Talento: só o motivo, sem desvio', () => {
    // Act
    mount(hero((g) => { g.char!.level = 3; g.char!.skillPoints = 1; g.char!.talentPoints = 0; }));

    // Assert
    expect(screen.getByRole('status').textContent).toBe('Rank 2 no nível 4.');
    expect(screen.queryByRole('button', { name: 'Ir para Talentos' })).toBeNull();
  });

  it('com uma skill que pode subir, a dica de sempre e nenhum desvio para os Talentos', () => {
    // Act
    mount(hero((g) => { g.char!.level = 4; g.char!.skillPoints = 1; }));

    // Assert
    expect(screen.queryByRole('button', { name: 'Ir para Talentos' })).toBeNull();
    expect(screen.getByText('Clique na próxima marca para subir o rank')).toBeTruthy();
  });
});

describe('Skills: o poço e o Redistribuir', () => {
  it('mostra os pontos de skill livres e o Redistribuir pede confirmação antes de devolver só os ranks', () => {
    // Arrange
    const state = hero((g) => { g.char!.level = 12; g.char!.tree.cleave = 3; g.char!.skillPoints = 2; });
    const { client, sent } = fakeClient();
    mount(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Redistribuir · 1 grátis nesta Era' }));
    const msg = confirmRequest.value?.message ?? '';
    confirmRequest.value?.onYes();

    // Assert
    expect(screen.getByText('2 pontos')).toBeTruthy();
    expect(msg).toContain('Devolver os 2 pontos de skill para o poço?');
    expect(msg).toContain('Os talentos ficam como estão.');
    expect(msg).toContain('Grátis desta vez');
    expect(sent).toEqual([{ type: 'resetTree', part: 'skills' }]);
  });

  it('o Redistribuir diz o preço no nome: grátis uma vez por Era, depois em ouro', () => {
    // Act
    mount(hero((g) => { g.char!.level = 12; g.char!.tree.cleave = 3; g.s.freeResetUsed = true; }));

    // Assert
    expect(screen.getByRole('button', { name: /^Redistribuir · custa \d+ de ouro$/ })).toBeTruthy();
  });

  it('o Redistribuir diz o preço no nome: grátis uma vez por Era, depois em ouro', () => {
    // Act
    mount(hero((g) => { g.char!.level = 12; g.char!.tree.cleave = 3; g.s.freeResetUsed = true; }));

    // Assert
    expect(screen.getByRole('button', { name: /^Redistribuir · custa \d+ de ouro$/ })).toBeTruthy();
  });

  it('sem ponto gasto, o Redistribuir fica desligado', () => {
    // Act
    mount(hero());

    // Assert
    expect((screen.getByRole('button', { name: 'Redistribuir · 1 grátis nesta Era' }) as HTMLButtonElement).disabled).toBe(true);
  });
});

// Helpers

function game(setup: (g: Game) => void = () => undefined): Game {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  setup(g);
  return g;
}

function hero(setup: (g: Game) => void = () => undefined): StateSnapshot {
  return buildState(game(setup), []);
}

/** As 4 vagas abertas, como depois de vencer as duas primeiras zonas. */
function opened(g: Game): void {
  g.char!.level = 20;
  g.char!.progress.cleared.push('z1', 'z2');
  g.syncSlots(g.char!);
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
  return render(<RuntimeProvider value={{ client, sfx: null }}><SkillsScreen state={state} /></RuntimeProvider>);
}
