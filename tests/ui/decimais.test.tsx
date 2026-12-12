// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { AffixView, StateSnapshot } from '../../src/bridge/snapshots';
import { has, setLang, t } from '../../src/i18n';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { buildState, insigniaParams, vowParams } from '../../src/sim/snapshot';
import { affixRange, affixText, numParams } from '../../src/ui/format';
import { SkillsScreen } from '../../src/ui/panels/skillScreen';
import { paramText } from '../../src/ui/panels/skills';
import { TalentsScreen } from '../../src/ui/panels/talents';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';

/**
 * Decimais em PT-BR com vírgula em todo texto montado com números dos dados (achado da coordenação no master 1d725445:
 * a dica do notável Concussão dizia "atordoa por 0.8 s, num raio de 1.4 m", e o Mercador já mostrava "raio 2,2").
 * Percorre as dicas de verdade dos Talentos e das Skills (passando o mouse em tudo) e os textos de toda Insígnia, Voto,
 * gatilho de talento e afixo. Falha em dígito, ponto e dígito que não seja milhar ("1.234" pode, "0.8" não).
 */

const POINT_DECIMAL = /\d\.(?!\d{3}(?!\d))\d/;

afterEach(() => cleanup());

describe('decimais com vírgula nos textos montados com dados (PT-BR)', () => {
  it('Talentos: a dica de todo nó (talento, notável e Voto)', () => {
    // Arrange
    const state = hero();
    const { container } = render(<RuntimeProvider value={{ client: client(), sfx: null }}><TalentsScreen state={state} /></RuntimeProvider>);
    const nodes = [...container.querySelectorAll<HTMLElement>('[data-no]')];

    // Act
    const found: string[] = [];
    for (const n of nodes) {
      fireEvent.mouseEnter(n);
      for (const tip of document.querySelectorAll('[role="tooltip"]')) check(found, `nó ${n.dataset.no}`, tip.textContent ?? '');
      fireEvent.mouseLeave(n);
    }
    check(found, 'tela', container.textContent ?? '');

    // Assert
    expect(nodes.length).toBe(DATA.classes.classes[0]!.nodes.length);
    expect(found).toEqual([]);
  });

  it('Skills: a tela e a dica de tudo que tem dica (skills, ramos, Insígnias)', () => {
    // Arrange: herói com nível alto e uma de cada Insígnia, para a tela mostrar todas
    const state = hero((g) => {
      g.char!.level = 60;
      for (const ins of DATA.insignias.insignias) g.eco.grant(`ins:${ins.id}`, 1, 'teste');
    });
    const { container } = render(<RuntimeProvider value={{ client: client(), sfx: null }}><SkillsScreen state={state} /></RuntimeProvider>);

    // Act
    const found: string[] = [];
    let tips = 0;
    for (const el of container.querySelectorAll<HTMLElement>('*')) {
      fireEvent.mouseEnter(el);
      for (const tip of document.querySelectorAll('[role="tooltip"]')) { tips++; check(found, el.className || el.tagName, tip.textContent ?? ''); }
      fireEvent.mouseLeave(el);
    }
    check(found, 'tela', container.textContent ?? '');

    // Assert
    expect(tips).toBeGreaterThan(0);
    expect(found).toEqual([]);
  });

  it('dados: toda Insígnia, Voto, gatilho de talento e afixo, pelo mesmo caminho da tela', () => {
    // Arrange
    setLang('pt-BR');
    const found: string[] = [];
    const tree = hero().tree;

    // Act
    for (const ins of DATA.insignias.insignias) check(found, `ins.${ins.id}`, t(`ins.${ins.id}.desc`, paramText(insigniaParams(ins.id))));
    for (const n of DATA.classes.classes.flatMap((c) => c.nodes)) {
      if (n.vow) for (const part of ['gain', 'weak', 'desc']) if (has(`vow.${n.id}.${part}`)) check(found, `vow.${n.id}.${part}`, t(`vow.${n.id}.${part}`, paramText(vowParams(n.vow))));
    }
    for (const e of tree?.entries ?? []) for (const g of e.trigs ?? []) check(found, `trig.${g.id}`, t(`trig.${g.id}`, numParams(g.params)));
    for (const a of DATA.affixes.affixes) {
      a.tiers.forEach(([min, max], i) => {
        for (const value of [min, max, (min + max) / 2]) {
          const view: AffixView = { id: a.id, stat: a.stat, tier: i + 1, value, min, max, fixed: false };
          check(found, `afixo ${a.id} T${i + 1}`, `${affixText(view)} ${affixRange(view)}`);
        }
      });
    }

    // Assert
    expect(tree?.entries.some((e) => (e.trigs ?? []).length > 0)).toBe(true);
    expect(found).toEqual([]);
  });
});

function check(found: string[], where: string, text: string): void {
  const m = POINT_DECIMAL.exec(text);
  if (m) found.push(`${where}: "…${text.slice(Math.max(0, m.index - 30), m.index + 12)}…"`);
}

function hero(setup: (g: Game) => void = () => undefined): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  g.apply({ type: 'setSettings', settings: { autoAllocate: false } });
  setup(g);
  return buildState(g, []);
}

function client(): GameClient {
  return {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (_cmd: Command): Promise<CommandResult> => Promise.resolve({ ok: true }),
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
}
