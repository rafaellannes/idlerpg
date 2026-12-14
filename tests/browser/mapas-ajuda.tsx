import { render } from 'preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { setLang } from '../../src/i18n';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { HeroScreen } from '../../src/ui/heroScreen';
import { openWindow, TAB_ORDER } from '../../src/ui/nav';
import { MapsPanel, mapsSubtitle } from '../../src/ui/panels/maps';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';
import { makeItem } from '../sim/helpers';

// Peças comuns dos testes de Mapas no navegador (mapas.test.tsx e mapas-poco.test.tsx).

/** Heroína com os Círculos abertos, no Círculo III com Fervor 2, Lascas e um Coração, e as Rupturas liberadas. */
export function circlesState(lateOn = false): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3), { zoneLimit: DATA.flags.content.zoneLimit });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const ch = g.char!;
  ch.level = 20;
  ch.progress.cleared.push('z1', 'z2');
  ch.progress.circles = true;
  ch.equipment.weapon = makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 20 });
  ch.equipment.chest = makeItem({ rarity: 2, baseId: 'chainmail', ilvl: 20 });
  g.apply({ type: 'selectMap', zone: 'z1', circle: 3 });
  g.apply({ type: 'setFervor', circle: 3, level: 2 });
  ch.fervor.best['1'] = 6;
  ch.fervor.best['3'] = 4;
  g.eco.grant('shard', 186, 'teste');
  g.eco.grant('heart', 1, 'teste');
  if (lateOn) ch.progress.circleMaps['3'] = 99;
  g.touch();
  return buildState(g, []);
}

export function mount(state: StateSnapshot, c: GameClient = client()): void {
  openWindow.value = 'maps';
  render(
    <RuntimeProvider value={{ client: c, sfx: null }}>
      <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}} subtitle={() => mapsSubtitle(state)}>{() => <MapsPanel state={state} />}</HeroScreen></div>
    </RuntimeProvider>,
    host(),
  );
}

export function client(): GameClient {
  return {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (_cmd: Command): Promise<CommandResult> => Promise.resolve({ ok: true }),
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
}

export function host(): HTMLElement {
  let el = document.getElementById('raiz-teste');
  if (!el) {
    el = document.createElement('div');
    el.id = 'raiz-teste';
    document.body.append(el);
  }
  return el;
}

export async function waitFor<T>(get: () => T | null | undefined, ms = 3000): Promise<T> {
  const end = performance.now() + ms;
  for (;;) {
    const v = get();
    if (v) return v;
    if (performance.now() > end) throw new Error('não apareceu a tempo');
    await new Promise((r) => setTimeout(r, 30));
  }
}
