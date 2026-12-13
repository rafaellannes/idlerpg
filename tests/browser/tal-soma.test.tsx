import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { setLang } from '../../src/i18n';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { HeroScreen } from '../../src/ui/heroScreen';
import { openWindow, TAB_ORDER } from '../../src/ui/nav';
import { TalentsScreen } from '../../src/ui/panels/talents';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';

/**
 * "A árvore dá" (`.tal-soma`) com um ramo cheio (achado da F8): em 1440×900 a primeira linha de chips ficava cortada em
 * cima e a rolagem não chegava nela. Cada chip tem de dar para ver inteiro, rolando o que rola (a faixa ou a janela).
 * Capturas em art/raw/tal-soma/.
 */

const OUT = '../../art/raw/tal-soma';
const TELAS = [[1440, 900, false], [1366, 768, false], [360, 780, true]] as const;

afterEach(() => {
  render(null, host());
  openWindow.value = null;
  document.documentElement.classList.remove('retrato');
  document.documentElement.style.removeProperty('--k');
});

describe('Talentos: "A árvore dá" com um ramo cheio', () => {
  for (const [w, h, portrait] of TELAS) {
    it(`${w}×${h}: todo chip dá para ver inteiro, o primeiro também`, async () => {
      // Arrange: o ramo de Sangue inteiro comprado, na Tela do Herói de verdade
      await page.viewport(w, h);
      if (portrait) { document.documentElement.classList.add('retrato'); document.documentElement.style.setProperty('--k', '0.5'); }
      const state = fullBranch('blood');
      openWindow.value = 'talents';
      render(
        <RuntimeProvider value={{ client: client(), sfx: null }}>
          <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{() => <TalentsScreen state={state} />}</HeroScreen></div>
        </RuntimeProvider>,
        host(),
      );
      const soma = await until(() => document.querySelector<HTMLElement>('.tal-soma'));
      const chips = [...soma.querySelectorAll<HTMLElement>('.chip')];
      await page.screenshot({ element: soma.closest<HTMLElement>('.tela-heroi') ?? soma, path: `${OUT}/tal-soma-${w}.png` });

      // Act: rola até cada chip (como quem usa a roda ou o dedo) e vê se ele aparece inteiro dentro de quem corta
      const cut: string[] = [];
      for (const chip of chips) {
        chip.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        const r = chip.getBoundingClientRect();
        for (let p = chip.parentElement; p; p = p.parentElement) {
          const cs = getComputedStyle(p);
          if (cs.overflowY === 'visible' && cs.overflowX === 'visible') continue;
          const box = p.getBoundingClientRect();
          const top = box.top + p.clientTop;
          const bottom = top + p.clientHeight;
          if (r.top < top - 0.5 || r.bottom > bottom + 0.5) cut.push(`"${chip.textContent!.slice(0, 30)}" cortado por ${p.className || p.tagName} (${Math.round(r.top)}–${Math.round(r.bottom)} fora de ${Math.round(top)}–${Math.round(bottom)})`);
        }
      }

      // Assert: o ramo cheio passa da altura da faixa (senão o teste não prova nada) e nenhum chip fica fora de alcance
      expect(chips.length).toBeGreaterThan(8);
      expect(cut).toEqual([]);
    });
  }
});

/** Herói com todos os nós do ramo comprados (Votos incluídos), no máximo de cada um. */
function fullBranch(branch: string): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  g.apply({ type: 'setSettings', settings: { autoAllocate: false } });
  const c = g.char!;
  c.talentPoints = 500;
  const nodes = DATA.classes.classes[0]!.nodes.filter((n) => n.branch === branch);
  for (let i = 0; i < 500; i++) {
    const next = nodes.find((n) => g.nodeAvailability(c, n.id).ok);
    if (!next) break;
    g.apply({ type: 'allocNode', nodeId: next.id });
  }
  return buildState(g, []);
}

async function until<T>(get: () => T | null | undefined, ms = 3000): Promise<T> {
  const end = performance.now() + ms;
  for (;;) {
    const v = get();
    if (v) return v;
    if (performance.now() > end) throw new Error('não apareceu a tempo');
    await new Promise((r) => setTimeout(r, 30));
  }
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
