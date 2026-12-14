import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { setLang } from '../../src/i18n';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { BottomBlock, Chronicle, GuideBubble, HeroCard, MenuDock, RightColumn, ZoneBoss } from '../../src/ui/frame';
import { HeroScreen } from '../../src/ui/heroScreen';
import { portraitScale } from '../../src/ui/layout';
import { TAB_ORDER, openWindow } from '../../src/ui/nav';
import { SkillsScreen } from '../../src/ui/panels/skillScreen';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';

/**
 * Guia e ponto sem destino no celular com toque de verdade (pointer: coarse): o balão diz onde tocar, sem tecla
 * (skill game-ui), e o botão "Ir para Talentos" da tela de Skills é o botão de ação do kit, com 44 px ou mais.
 */
afterEach(() => {
  render(null, host());
  openWindow.value = null;
  document.documentElement.classList.remove('retrato');
  document.documentElement.style.removeProperty('--k');
});

describe('Ponto sem destino no celular, com toque de verdade', () => {
  it('o balão do guia diz "Toque em Talentos, no menu de baixo", sem tecla, e o Talentos do menu pulsa', async () => {
    // Arrange
    const state = await setup();
    const tabs = TAB_ORDER.filter((id) => state.tabs.includes(id === 'talents' ? 'skills' : id) || id === 'settings');

    // Act
    render(
      <RuntimeProvider value={{ client: client(), sfx: null }}>
        <div class={`jogo guia-${state.guide?.id}`}><div class="hud-raiz">
          <MenuDock state={state} tabs={tabs} dots={{}} /><GuideBubble state={state} tabs={tabs} /><HeroCard state={state} /><ZoneBoss /><RightColumn state={state} /><Chronicle /><BottomBlock state={state} />
        </div></div>
      </RuntimeProvider>,
      host(),
    );
    await settle(() => document.querySelector('.guia-balao'));
    await page.screenshot({ path: '../../art/raw/telas2/ponto-sem-destino-guia-toque-360.png' });
    const text = document.querySelector('.guia-balao p')!.textContent!;

    // Assert
    expect(matchMedia('(pointer: coarse)').matches).toBe(true);
    expect(text).toContain('Toque em Talentos, no menu de baixo');
    expect(text).not.toMatch(/\([A-Z]\)/);
    expect(document.querySelector('.menu button.guia-alvo')?.getAttribute('aria-label')).toBe('Talentos');
  });

  it('na tela de Skills, o aviso e o botão de ação "Ir para Talentos" com 44 px ou mais', async () => {
    // Arrange
    const state = await setup();

    // Act
    openWindow.value = 'skills';
    render(
      <RuntimeProvider value={{ client: client(), sfx: null }}>
        <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{() => <SkillsScreen state={state} />}</HeroScreen></div>
      </RuntimeProvider>,
      host(),
    );
    const go = (await settle(() => document.querySelector<HTMLElement>('.skl .sem-destino button')))!;
    await page.screenshot({ path: '../../art/raw/telas2/ponto-sem-destino-skills-toque-360.png' });

    // Assert
    expect(document.querySelector('.skl .sem-destino [role=status]')?.textContent).toBe('Rank 2 no nível 4. O ponto de Talento entra na árvore: gaste em Talentos.');
    expect(go.classList.contains('acao-btn')).toBe(true);
    expect(go.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
  });
});

/** Heroína nova (guia ligado) no nível 3, com 1 ponto de skill e nenhum de atributo, no celular em pé. */
async function setup(): Promise<StateSnapshot> {
  await page.viewport(360, 780);
  document.documentElement.classList.add('retrato');
  document.documentElement.style.setProperty('--k', String(portraitScale(360)));
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'playStyle', mode: 'manual' }); // a resposta de "Como você quer jogar?" (o balão espera por ela)
  g.char!.level = 3;
  g.char!.skillPoints = 1;
  g.char!.talentPoints = 1;
  g.char!.attrPoints = 0;
  g.apply({ type: 'setAi', ai: g.char!.ai }); // um comando qualquer atualiza o guia e libera Skills e Talentos
  return buildState(g, []);
}

/** Espera o elemento e as fontes (todas as faces, não só as que já começaram a carregar). */
async function settle<T>(get: () => T | null): Promise<T> {
  let v: T | null = null;
  for (let i = 0; i < 200 && !(v = get()); i++) await new Promise((r) => requestAnimationFrame(r));
  await document.fonts.ready;
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
  await new Promise((r) => setTimeout(r, 150));
  return v!;
}

function client(): GameClient {
  return {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (_cmd: Command): Promise<CommandResult> => Promise.resolve({ ok: true }),
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
}

function host(): HTMLElement {
  let el = document.getElementById('raiz-teste');
  if (!el) {
    el = document.createElement('div');
    el.id = 'raiz-teste';
    document.body.append(el);
  }
  return el;
}
