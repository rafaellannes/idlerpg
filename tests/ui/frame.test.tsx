// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/preact';
import { setLang, t } from '../../src/i18n';
import { DATA } from '../../src/sim/data';
import { signal } from '@preact/signals';
import { Game, newGameState } from '../../src/sim/game';

import { BottomBlock, GUIDE_IDLE_MS, GuideBubble, HeroCard, RareBar, RoomTrail, SwarmBanner, UpgradeButton, WaveBanner, ZoneName, chronText, rateText, swarmCount } from '../../src/ui/frame';
import { makeItem } from '../sim/helpers';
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

  it('"Você está aqui" deve ficar embaixo da sala atual (ficava sempre no meio, em qualquer sala)', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    render(<RoomTrail room={1} rooms={5} seconds={20} kills={12} />);

    // Assert
    const here = screen.getByText('Você está aqui').closest('[aria-current="step"]');
    expect(here?.textContent).toContain('2');
  });

  it('na penúltima sala deve mostrar só o rótulo da última ("Você está aqui" encostava em "Saída"), sem perder os dois nos nomes', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    render(<RoomTrail room={3} rooms={5} seconds={20} kills={12} bossRoom={false} />);

    // Assert
    expect(screen.queryByText('Você está aqui')).toBeNull();
    expect(screen.getByText('Saída')).toBeTruthy();
    expect(screen.getAllByRole('listitem').slice(3).map((li) => li.getAttribute('aria-label'))).toEqual(['Sala 4: você está aqui', 'Sala 5: saída']);
  });

  it('cada sala deve dizer se foi vencida, se é a atual ou o que vem, e a última se é chefe ou saída', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    render(<RoomTrail room={2} rooms={4} seconds={20} kills={12} bossRoom={false} />);

    // Assert
    const names = screen.getAllByRole('listitem').map((li) => li.getAttribute('aria-label'));
    expect(names).toEqual(['Sala 1: vencida', 'Sala 2: vencida', 'Sala 3: você está aqui', 'Sala 4: saída']);
  });

  it('deve mostrar quantos inimigos faltam na sala atual', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    render(<RoomTrail room={0} rooms={4} seconds={20} kills={7} foes={{ left: 5, total: 12 }} />);

    // Assert
    expect(screen.getByText('Faltam 5 de 12 inimigos nesta sala')).toBeTruthy();
  });

  it('deve marcar o que há em cada sala e dizer o que vem na próxima (raro, cofre, santuário)', () => {
    // Arrange
    setLang('pt-BR');
    const plan = [
      { boss: false, rares: 0, events: [] },
      { boss: false, rares: 2, events: ['coffer'] },
      { boss: false, rares: 0, events: ['shrine'] },
      { boss: true, rares: 0, events: [] },
    ];

    // Act
    render(<RoomTrail room={0} rooms={4} seconds={20} kills={7} plan={plan} />);

    // Assert
    expect(screen.getByLabelText('2 raros, Cofre Selado')).toBeTruthy();
    expect(screen.getByLabelText('Santuário')).toBeTruthy();
    expect(screen.getByText('Na próxima sala: 2 raros, Cofre Selado')).toBeTruthy();
  });

  it('na penúltima sala deve avisar que o chefe vem a seguir', () => {
    // Arrange
    setLang('pt-BR');
    const plan = [{ boss: false, rares: 0, events: [] }, { boss: true, rares: 0, events: [] }];

    // Act
    render(<RoomTrail room={0} rooms={2} seconds={20} kills={7} plan={plan} />);

    // Assert
    expect(screen.getByText('Na próxima sala: Chefe')).toBeTruthy();
  });

  it('com ondas de reforço deve dizer em que onda está', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    render(<RoomTrail room={1} rooms={4} seconds={20} kills={7} foes={{ left: 5, total: 12 }} wave={{ n: 2, of: 3 }} />);

    // Assert
    expect(screen.getByText(/Onda 2 de 3/)).toBeTruthy();
  });
});

describe('Sala de enxame no HUD (contagem de crias)', () => {
  it('o trilho mostra as crias mortas e o total que o quadro manda, com o ícone do enxame', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    render(<RoomTrail room={1} rooms={4} seconds={20} kills={7} foes={{ left: 5, total: 12 }} swarm={{ n: 28, of: 52 }} />);

    // Assert
    const meter = screen.getByRole('meter', { name: /Crias mortas: 28 de 52/ });
    expect(meter.textContent).toMatch(/Crias 28\/52/);
    expect(meter.querySelector('img')).toBeTruthy();
  });

  it('só lê a contagem do enxame da sala atual, e nada quando o quadro não traz os números', () => {
    const ev = (o: Partial<{ id: string; n: number; of: number }>) => ({ id: 'swarm', state: 'active', x: 0, y: 0, r: 0, t: 0, ...o });
    expect(swarmCount([ev({ n: 3, of: 52 })])).toEqual({ n: 3, of: 52 });
    expect(swarmCount([ev({})])).toBeNull();
    expect(swarmCount([ev({ id: 'coffer', n: 1, of: 2 })])).toBeNull();
    expect(swarmCount([])).toBeNull();
  });

  it('o aviso antes da luta diz o total de crias quando a sala de enxame abre', () => {
    // Arrange
    setLang('pt-BR');
    const { rerender } = render(<SwarmBanner room={2} swarm={null} />);

    // Act
    rerender(<SwarmBanner room={2} swarm={{ n: 0, of: 52 }} />);

    // Assert
    expect(screen.getByRole('status').textContent).toMatch(/Enxame!.*52 crias/);
  });

  it('o aviso some sozinho mesmo com o quadro chegando 10 vezes por segundo (objeto novo a cada quadro)', async () => {
    // Arrange
    vi.useFakeTimers();
    try {
      setLang('pt-BR');
      const { rerender } = render(<SwarmBanner room={2} swarm={null} />);
      rerender(<SwarmBanner room={2} swarm={{ n: 0, of: 52 }} />);

      // Act: 3 s de quadros, cada um com um objeto novo e as crias morrendo
      for (let k = 0; k < 30; k++) {
        rerender(<SwarmBanner room={2} swarm={{ n: Math.floor(k / 3), of: 52 }} />);
        await vi.advanceTimersByTimeAsync(100);
      }

      // Assert
      expect(screen.queryByRole('status')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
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
    g.apply({ type: 'playStyle', mode: 'manual' }); // a resposta de "Como você quer jogar?" (o balão espera por ela)
    g.char!.attrPoints = 5;
    const state = buildState(g, []);
    const sent: Command[] = [];
    render(<RuntimeProvider value={{ client: idleClient(sent), sfx: null }}><GuideBubble state={state} /></RuntimeProvider>);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /Já conheço ARPG/ }));

    // Assert
    expect(screen.getByText(/abra Atributos \(C\)/i)).toBeTruthy();
    expect(sent).toEqual([{ type: 'skipOnboarding' }]);
  });

  // O balão "Bancada aberta" ficou de 10 a 35 min sobre a borda da arena, cobrindo monstros perto da heroína, porque o
  // jogador não abria a Bancada (achado da coordenação, 35 min em 1440).
  it('depois de 1 minuto sem seguir o passo, encolhe para uma marca com o título; a marca reabre o balão por mais 1 minuto', () => {
    vi.useFakeTimers();
    try {
      // Arrange
      setLang('pt-BR');
      const g = new Game(newGameState(3));
      g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
      g.apply({ type: 'playStyle', mode: 'manual' }); // a resposta de "Como você quer jogar?" (o balão espera por ela)
      g.char!.attrPoints = 5;
      const state = buildState(g, []);
      render(<RuntimeProvider value={{ client: idleClient([]), sfx: null }}><GuideBubble state={state} /></RuntimeProvider>);
      expect(screen.getByText(/abra Atributos \(C\)/i)).toBeTruthy();

      // Act: um minuto parado
      act(() => { vi.advanceTimersByTime(GUIDE_IDLE_MS); });

      // Assert: só a marca, com o título do passo (o botão alvo segue pulsando no menu)
      expect(screen.queryByText(/abra Atributos \(C\)/i)).toBeNull();
      const marca = screen.getByRole('button', { name: /^Pontos de atributo/ });
      expect(marca.getAttribute('aria-expanded')).toBe('false');
      expect(marca.textContent).toContain('Pontos de atributo');

      // Act: tocar na marca (pelo teclado: o foco está nela)
      marca.focus();
      fireEvent.click(marca);

      // Assert: o balão volta com o foco (a marca sumiu; o foco não cai no começo da página) e encolhe de novo depois
      // de mais 1 minuto
      expect(screen.getByText(/abra Atributos \(C\)/i)).toBeTruthy();
      expect(document.activeElement).toBe(document.querySelector('.guia-balao'));
      act(() => { vi.advanceTimersByTime(GUIDE_IDLE_MS - 1); });
      expect(screen.getByText(/abra Atributos \(C\)/i)).toBeTruthy();
      act(() => { vi.advanceTimersByTime(1); });
      expect(screen.queryByText(/abra Atributos \(C\)/i)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('com o mouse sobre a marca, o balão aparece inteiro e encolhe quando o mouse sai; passo novo vem inteiro', () => {
    vi.useFakeTimers();
    try {
      // Arrange
      setLang('pt-BR');
      const g = new Game(newGameState(3));
      g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
      g.apply({ type: 'playStyle', mode: 'manual' }); // a resposta de "Como você quer jogar?" (o balão espera por ela)
      g.char!.attrPoints = 5;
      const state = buildState(g, []);
      const view = render(<RuntimeProvider value={{ client: idleClient([]), sfx: null }}><GuideBubble state={state} /></RuntimeProvider>);
      act(() => { vi.advanceTimersByTime(GUIDE_IDLE_MS); });

      // Act + Assert: passar o mouse mostra; tirar recolhe
      fireEvent.mouseEnter(screen.getByRole('button', { name: /^Pontos de atributo/ }));
      expect(screen.getByText(/abra Atributos \(C\)/i)).toBeTruthy();
      fireEvent.mouseLeave(document.querySelector('.guia-balao')!);
      expect(screen.queryByText(/abra Atributos \(C\)/i)).toBeNull();

      // Act: outro passo do guia (os pontos foram postos; sobra um ponto de skill)
      g.char!.attrPoints = 0;
      g.char!.level = 3;
      g.char!.talentPoints = 1;
      const next = buildState(g, []);
      expect(next.guide?.id).not.toBe(state.guide?.id);
      view.rerender(<RuntimeProvider value={{ client: idleClient([]), sfx: null }}><GuideBubble state={next} /></RuntimeProvider>);

      // Assert: o passo novo aparece inteiro
      expect(document.querySelector('.guia-balao p')).not.toBeNull();
      expect(document.querySelector('.guia-marca')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([...DATA.onboarding.steps.map((st) => st.id), 'skillsTalents'])('passo %s: há texto de toque, sem atalho de tecla, que diz onde tocar', (id) => {
    // Arrange (skill game-ui: o texto da dica combina com o aparelho)
    setLang('pt-BR');

    // Act
    const text = t(`onb.${id}.touch`);

    // Assert
    expect(text).not.toBe(`onb.${id}.touch`);
    expect(text).not.toContain('{key}');
    expect(text).toMatch(/[Tt]oque/);
  });

  it('no toque, o balão diz onde tocar e não mostra a tecla (passo dos Talentos)', () => {
    // Arrange: tela de toque (pointer: coarse); nível 3 com 1 ponto, o ponto só entra nos Talentos
    setLang('pt-BR');
    const original = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: q.includes('coarse') || q.includes('hover: none'), media: q, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.apply({ type: 'playStyle', mode: 'manual' }); // a resposta de "Como você quer jogar?" (o balão espera por ela)
    g.char!.level = 3;
    g.char!.skillPoints = 1;
    g.char!.talentPoints = 1; // F11: o ponto de skill espera o teto; o de Talento leva o guia aos Talentos
    g.char!.attrPoints = 0;
    const state = buildState(g, []);

    // Act
    render(<RuntimeProvider value={{ client: idleClient(), sfx: null }}><GuideBubble state={state} /></RuntimeProvider>);
    const text = document.querySelector('.guia-balao p')!.textContent!;
    window.matchMedia = original;

    // Assert
    expect(state.guide?.id).toBe('skillsTalents');
    expect(text).toContain('Toque em Talentos, no menu de baixo');
    expect(text).not.toMatch(/\([A-Z]\)/);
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

describe('Insígnias no HUD (Ritmo e Constância)', () => {
  function setup(ins: [string | null, string | null]) {
    setLang('pt-BR');
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.tick();
    const base = buildState(g, []);
    const tree = base.tree!;
    const sid = tree.loadout[0]!;
    const state = { ...base, tree: { ...tree, insignias: { ...tree.insignias, [sid]: ins } } };
    const client = idleClient();
    const f = buildFrame(g)!;
    client.hud.value = { ...f, hero: { ...f.hero, buffs: [{ id: sid, frac: 0.5 }] } };
    return { state, client, sid };
  }

  it('com Ritmo encaixado, a vaga da skill pisca na cor da Insígnia quando a recarga volta', () => {
    // Arrange
    const { state, client } = setup(['quick_cd', null]);

    // Act
    const { container } = render(<RuntimeProvider value={{ client, sfx: null }}><BottomBlock state={state} /></RuntimeProvider>);

    // Assert
    const slots = container.querySelectorAll('.hab');
    expect(slots[0]!.classList.contains('ritmo')).toBe(true);
    expect(slots[1]!.classList.contains('ritmo')).toBe(false);
  });

  it('com Constância encaixada, o efeito da skill ganha as marcas de tempo; sem ela, não', () => {
    // Arrange
    const com = setup([null, 'duration']);
    const sem = setup([null, null]);

    // Act
    const a = render(<RuntimeProvider value={{ client: com.client, sfx: null }}><HeroCard state={com.state} /></RuntimeProvider>);
    const b = render(<RuntimeProvider value={{ client: sem.client, sfx: null }}><HeroCard state={sem.state} /></RuntimeProvider>);

    // Assert
    expect(a.container.querySelector('.efeito')!.classList.contains('efeito-constancia')).toBe(true);
    expect(b.container.querySelector('.efeito')!.classList.contains('efeito-constancia')).toBe(false);
  });
});

describe('UpgradeButton', () => {
  it('deve mostrar o que vai ser equipado em cada espaço, com o ganho, antes do clique', () => {
    // Arrange
    setLang('pt-BR');
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.char!.inventory.push(...[20, 30].map((ilvl) => makeItem({ baseId: 'cuirass', rarity: 1, ilvl })));
    const state = buildState(g, []);

    // Act
    render(<RuntimeProvider value={{ client: idleClient(), sfx: null }}><UpgradeButton state={state} /></RuntimeProvider>);

    // Assert
    const button = screen.getByRole('button', { name: /Equipar melhorias/ });
    expect(button.textContent).toContain('1');
    const list = screen.getByRole('tooltip');
    expect(list.textContent).toMatch(/Peito/);
    expect(list.textContent).toMatch(/vida efetiva/);
  });

  it('o clique deve pedir ao worker para equipar o plano', () => {
    // Arrange
    setLang('pt-BR');
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.char!.inventory.push(makeItem({ baseId: 'cuirass', rarity: 2, ilvl: 30 }));
    const sent: Command[] = [];

    // Act
    render(<RuntimeProvider value={{ client: idleClient(sent), sfx: null }}><UpgradeButton state={buildState(g, [])} /></RuntimeProvider>);
    fireEvent.click(screen.getByRole('button', { name: /Equipar melhorias/ }));

    // Assert
    expect(sent).toEqual([{ type: 'equipUpgrades' }]);
  });

  it('com "a heroína joga sozinha" o botão diz que ela veste no fim do mapa, sem o verde de ação pendente, e o clique ainda veste agora', () => {
    // Arrange: escolheu "Sozinha" e caiu um peito melhor no meio do mapa (a automação veste no fim do mapa)
    setLang('pt-BR');
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.apply({ type: 'playStyle', mode: 'auto' });
    g.char!.inventory.push(makeItem({ baseId: 'cuirass', rarity: 2, ilvl: 30 }));
    const sent: Command[] = [];
    const state = buildState(g, []);

    // Act
    render(<RuntimeProvider value={{ client: idleClient(sent), sfx: null }}><UpgradeButton state={state} /></RuntimeProvider>);
    const button = screen.getByRole('button', { name: /Veste no fim do mapa/ });
    fireEvent.click(button);

    // Assert
    expect(state.upgradesAuto).toBe(true);
    expect(button.classList.contains('auto')).toBe(true);
    expect(button.textContent).toContain('1');
    expect(button.textContent).toMatch(/clique para vestir agora/); // para o leitor de tela (so-leitor)
    expect(sent).toEqual([{ type: 'equipUpgrades' }]);
  });

  it('com a automação de equipar desligada o botão continua "Equipar melhorias" (eu cuido)', () => {
    // Arrange
    setLang('pt-BR');
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.apply({ type: 'playStyle', mode: 'manual' });
    g.char!.inventory.push(makeItem({ baseId: 'cuirass', rarity: 2, ilvl: 30 }));
    const state = buildState(g, []);

    // Act
    render(<RuntimeProvider value={{ client: idleClient(), sfx: null }}><UpgradeButton state={state} /></RuntimeProvider>);

    // Assert
    expect(state.upgradesAuto).toBe(false);
    expect(screen.getByRole('button', { name: /Equipar melhorias/ }).classList.contains('auto')).toBe(false);
  });

  it('sem melhoria não deve aparecer', () => {
    // Arrange
    setLang('pt-BR');
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });

    // Act
    render(<RuntimeProvider value={{ client: idleClient(), sfx: null }}><UpgradeButton state={buildState(g, [])} /></RuntimeProvider>);

    // Assert
    expect(screen.queryByRole('button', { name: /Equipar melhorias/ })).toBeNull();
  });
});

describe('RareBar', () => {
  it('deve mostrar o raro com os afixos que ele tem', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    render(<RareBar rare={{ kind: 'skeleton', mods: ['swift', 'burning'], frac: 0.5 }} />);

    // Assert
    expect(screen.getByText('Esqueleto Raro')).toBeTruthy();
    expect(screen.getByText('Veloz, Em chamas')).toBeTruthy();
  });
});

describe('WaveBanner', () => {
  it('deve anunciar a onda nova quando o reforço entra (e não a primeira)', () => {
    // Arrange
    setLang('pt-BR');
    const { rerender } = render(<WaveBanner room={1} wave={{ n: 1, of: 2 }} />);

    // Act
    rerender(<WaveBanner room={1} wave={{ n: 2, of: 2 }} />);

    // Assert
    expect(screen.getByRole('status').textContent).toMatch(/Onda 2!/);
  });
});

describe('ZoneName', () => {
  it('deve mostrar o nome da área com o nível dela', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    render(<ZoneName zone="z2" circle={0} level={4} />);

    // Assert
    expect(screen.getByText('Salão da Geada')).toBeTruthy();
    expect(screen.getByText('Nível 4')).toBeTruthy();
  });

  it('ao entrar numa área nova deve anunciar o nome em destaque', () => {
    // Arrange
    setLang('pt-BR');
    const { rerender } = render(<ZoneName zone="z1" circle={0} level={1} />);

    // Act
    rerender(<ZoneName zone="z2" circle={0} level={4} />);

    // Assert
    expect(screen.getByRole('status').textContent).toMatch(/Salão da Geada/);
  });
});
