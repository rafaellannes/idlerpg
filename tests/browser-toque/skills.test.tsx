import { afterEach, describe, expect, it } from 'vitest';
import { commands, page } from 'vitest/browser';
import { render } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import { setLang } from '../../src/i18n';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { HeroScreen } from '../../src/ui/heroScreen';
import { TAB_ORDER, openWindow } from '../../src/ui/nav';
import { SkillsScreen } from '../../src/ui/panels/skillScreen';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';

/**
 * Skills no celular em pé com toque de verdade: tocar na próxima marca sobe o rank; tocar numa Insígnia prende a carta
 * com "Encaixar"; segurar uma opção da vaga e arrastar até a vaga da barra troca a skill (segurar só arma o arrasto).
 */
afterEach(() => {
  render(null, host());
  openWindow.value = null;
  document.documentElement.classList.remove('retrato');
});

describe('Skills no celular em pé, com toque de verdade', () => {
  it('tocar na próxima marca pede +1 rank, sem abrir carta', async () => {
    // Arrange
    const { sent, main } = await mount();

    // Act
    await commands.tap('.skl .marca.proxima');
    await new Promise((r) => setTimeout(r, 100));

    // Assert
    expect(sent).toEqual([{ type: 'allocNode', nodeId: main }]);
    expect(document.querySelector('#carta-skill')).toBeNull();
  });

  it('tocar numa Insígnia prende a carta (dentro da tela) e "Encaixar" encaixa', async () => {
    // Arrange
    const { sent, main } = await mount();

    // Act
    await commands.tap('.skl .gema');
    await new Promise((r) => setTimeout(r, 100));
    const card = document.querySelector<HTMLElement>('#carta-skill.presa')!;
    const r = card.getBoundingClientRect();
    await commands.tap('#carta-skill .carta-acoes .btn');
    await new Promise((r2) => setTimeout(r2, 100));

    // Assert
    expect(r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1).toBe(true);
    expect(sent).toEqual([{ type: 'setInsignia', skillId: main, index: 1, insigniaId: 'brutality' }]);
  });

  it('segurar uma opção da vaga e arrastar até a vaga da barra troca a skill', async () => {
    // Arrange
    const { sent, other } = await mount();

    // Act
    await commands.touchDrag(`.skl .irma[data-skill="${other}"]`, '.skl-barra [data-drop="vaga:main"] button', 450);
    await new Promise((r) => setTimeout(r, 100));

    // Assert
    expect(sent).toEqual([{ type: 'setLoadout', slot: 0, skillId: other }]);
  });
});

/** Heroína no nível 20 com 2 pontos, a principal no rank 4 com uma Insígnia e outra guardada, e a 2ª principal aprendida. */
async function mount(): Promise<{ sent: Command[]; main: string; other: string }> {
  await page.viewport(360, 780);
  document.documentElement.classList.add('retrato');
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const ch = g.char!;
  ch.level = 20;
  ch.skillPoints = 6;
  const main = ch.loadout[0]!;
  const other = DATA.classes.classes.find((k) => k.id === ch.classId)!.skills.find((s) => s.kind === 'main' && s.id !== main)!.id;
  for (let i = 0; i < 3; i++) g.apply({ type: 'allocNode', nodeId: main });
  g.apply({ type: 'allocNode', nodeId: other });
  g.eco.grant('ins:brutality', 1, 'teste');
  g.eco.grant('ins:execute', 1, 'teste');
  g.apply({ type: 'setInsignia', skillId: main, index: 0, insigniaId: 'execute' });
  const state = buildState(g, []);
  const sent: Command[] = [];
  const client: GameClient = {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (cmd: Command): Promise<CommandResult> => { sent.push(cmd); return Promise.resolve({ ok: true }); },
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
  openWindow.value = 'skills';
  render(
    <RuntimeProvider value={{ client, sfx: null }}>
      <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{() => <SkillsScreen state={state} />}</HeroScreen></div>
    </RuntimeProvider>,
    host(),
  );
  for (let i = 0; i < 100 && !document.querySelector('.skl .marca'); i++) await new Promise((r) => requestAnimationFrame(r));
  await new Promise((r) => setTimeout(r, 100));
  await document.fonts.ready;
  // uma face que ainda não começou a carregar não entra no fonts.ready: carrega todas antes de medir (achado da F10c)
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
  return { sent, main, other };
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
