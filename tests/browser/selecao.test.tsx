import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'preact';
import '../../src/ui/styles.css';
import type { Command } from '../../src/bridge/protocol';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { HeroScreen } from '../../src/ui/heroScreen';
import { isPortrait } from '../../src/ui/layout';
import { openWindow, TAB_ORDER, type TabId } from '../../src/ui/nav';
import { AttributesPanel } from '../../src/ui/panels/attributes';
import { BenchPanel } from '../../src/ui/panels/bench';
import { EquipmentPanel } from '../../src/ui/panels/equipment';
import { FilterPanel } from '../../src/ui/panels/filter';
import { MapsPanel } from '../../src/ui/panels/maps';
import { MerchantPanel, resetMerchant } from '../../src/ui/panels/merchant';
import { SettingsPanel } from '../../src/ui/panels/settings';
import { SkillsScreen } from '../../src/ui/panels/skillScreen';
import { TalentsScreen } from '../../src/ui/panels/talents';
import { confirmRequest, RuntimeProvider } from '../../src/ui/runtime';
import { circlesState, client, host, waitFor } from './mapas-ajuda';

/**
 * Varredura dos seletores de todas as telas do herói (pedido de 2026-12-14, depois do defeito do poço dos Mapas): em cada
 * grupo de escolha (`radiogroup`) e de abas (`tablist`) à vista, a 1440 e a 360 px:
 * - no máximo um item marcado, e o que se vê marcado (classe `on` ou `ativo`) é o de `aria-checked`/`aria-selected`;
 * - uma parada de Tab só, no item marcado (ou no primeiro, sem nenhum marcado);
 * - a seta leva o foco a outro item do mesmo grupo, e a escolha vai junto (ou o comando sai para o worker, que manda o
 *   estado novo).
 */
const TELAS = [{ tela: '1440', w: 1440, h: 900 }, { tela: '360', w: 360, h: 780 }];

afterEach(() => {
  render(null, host());
  openWindow.value = null;
  confirmRequest.value = null;
  resetMerchant();
  document.documentElement.classList.remove('retrato');
});

function Panel({ tab, state }: { tab: TabId; state: StateSnapshot }) {
  switch (tab) {
    case 'inventory': return <EquipmentPanel state={state} />;
    case 'character': return <AttributesPanel state={state} />;
    case 'skills': return <SkillsScreen state={state} />;
    case 'talents': return <TalentsScreen state={state} />;
    case 'filter': return <FilterPanel state={state} />;
    case 'bench': return <BenchPanel state={state} />;
    case 'merchant': return <MerchantPanel state={state} />;
    case 'maps': return <MapsPanel state={state} />;
    case 'settings': return <SettingsPanel state={state} />;
  }
}

const visible = (el: Element): boolean => el.getClientRects().length > 0;
const groupsNow = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="radiogroup"], [role="tablist"]')].filter(visible);
function itemsOf(g: HTMLElement): HTMLElement[] {
  const role = g.getAttribute('role') === 'tablist' ? 'tab' : 'radio';
  return [...g.querySelectorAll<HTMLElement>(`[role="${role}"]`)].filter((el) => visible(el) && el.closest('[role="radiogroup"], [role="tablist"]') === g);
}
const isOn = (el: HTMLElement): boolean => el.getAttribute('aria-checked') === 'true' || el.getAttribute('aria-selected') === 'true';
const name = (g: HTMLElement): string => g.getAttribute('aria-label') ?? document.getElementById(g.getAttribute('aria-labelledby') ?? '')?.textContent ?? g.className;

async function mount(tab: TabId, w: number, h: number, sent: Command[]): Promise<void> {
  render(null, host());
  await page.viewport(w, h);
  document.documentElement.classList.toggle('retrato', isPortrait(w, h));
  openWindow.value = tab;
  const state = circlesState();
  const c = client();
  c.send = (cmd) => { sent.push(cmd); return Promise.resolve({ ok: true }); };
  render(
    <RuntimeProvider value={{ client: c, sfx: null }}>
      <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{(id) => <Panel tab={id} state={state} />}</HeroScreen></div>
    </RuntimeProvider>,
    host(),
  );
  await waitFor(() => document.querySelector('#tela-painel .janela-corpo > *'));
  await new Promise((r) => setTimeout(r, 50));
}

describe('varredura dos seletores: estado que se vê, foco e teclado', () => {
  it.each(TAB_ORDER.flatMap((tab) => TELAS.map((x) => ({ tab, ...x }))))('$tab em $tela', async ({ tab, w, h }) => {
    // Arrange
    const sent: Command[] = [];
    await mount(tab, w, h, sent);
    const count = groupsNow().length;
    const problems: string[] = [];

    // Act: cada grupo numa tela montada de novo (a seta numa aba troca de tela)
    for (let gi = 0; gi < count; gi++) {
      if (gi > 0) await mount(tab, w, h, sent);
      const g = groupsNow()[gi];
      if (!g) { problems.push(`grupo ${gi} sumiu ao montar de novo`); continue; }
      const items = itemsOf(g);
      const label = `${g.getAttribute('role')} "${name(g)}"`;
      if (items.length < 2) continue;
      const marked = items.filter(isOn);
      const looksOn = items.filter((el) => /\b(on|ativo)\b/.test(el.getAttribute('class') ?? ''));
      const stops = items.filter((el) => el.tabIndex === 0);
      if (marked.length > 1) problems.push(`${label}: ${marked.length} marcados`);
      if (looksOn.length && (looksOn.length !== marked.length || looksOn.some((el) => !isOn(el)))) problems.push(`${label}: aparece marcado ≠ aria`);
      if (stops.length !== 1) problems.push(`${label}: ${stops.length} paradas de Tab`);
      else if (marked.length === 1 && stops[0] !== marked[0]) problems.push(`${label}: a parada de Tab não é o item marcado`);
      const start = stops[0] ?? items[0]!;
      start.focus();
      const before = sent.length;
      const vertical = g.getAttribute('aria-orientation') === 'vertical';
      await userEvent.keyboard(vertical ? '{ArrowDown}' : '{ArrowRight}');
      await new Promise((r) => setTimeout(r, 0));
      const now = document.activeElement as HTMLElement | null;
      const sameGroup = now && now !== start && itemsOf(g).includes(now);
      if (!sameGroup && !(g.getAttribute('role') === 'tablist' && g.closest('.trilho'))) problems.push(`${label}: a seta não levou o foco a outro item`);
      else if (sameGroup && !isOn(now) && sent.length === before) problems.push(`${label}: a seta moveu o foco sem escolher nem mandar comando`);
    }

    // Assert
    expect(problems).toEqual([]);
  });
});
