import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'preact';
import '../../src/ui/styles.css';
import type { Command } from '../../src/bridge/protocol';
import { isPortrait } from '../../src/ui/layout';
import { openWindow } from '../../src/ui/nav';
import { DATA } from '../../src/sim/data';
import { confirmRequest } from '../../src/ui/runtime';
import { circlesState, client, host, mount, waitFor } from './mapas-ajuda';

/**
 * Escolha do Círculo nos Mapas (pedido do usuário, 2026-12-14: "ao selecionar o piso fica bugado a seleção").
 * No poço de anéis, os anéis se cobriam (o clique na frente de um escolhia outro), o dourado da escolha sumia com o
 * mouse em cima ou com o foco, e em 1024 × 768 o poço passava por cima do destino. Aqui, com o CSS de verdade:
 * - cada Círculo tem um alvo só, e o clique em qualquer ponto dele escolhe aquele Círculo;
 * - a escolha que se vê (borda dourada) é a de `aria-checked`, uma só, e fica com o mouse em cima e com o foco;
 * - setas, Home, End e Enter, com o foco indo junto e uma só parada de Tab;
 * - o Círculo onde a heroína está diz isso no nome acessível;
 * - "Ir para cá" manda ao worker o Círculo escolhido.
 */
const TELAS = [
  { tela: 'computador', w: 1440, h: 900 },
  { tela: 'computador-baixo', w: 1366, h: 768 },
  { tela: 'tablet-deitado', w: 1024, h: 768 },
  { tela: 'tablet-em-pe', w: 768, h: 1024 },
  { tela: 'celular-em-pe', w: 360, h: 780 },
  { tela: 'celular-deitado', w: 844, h: 390 },
];
const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const OURO = 'rgb(255, 192, 74)';

afterEach(() => {
  render(null, host());
  openWindow.value = null;
  confirmRequest.value = null;
  document.documentElement.classList.remove('retrato');
});

/** Os controles de um Círculo que estão à vista (o nome acessível começa por "Círculo III,"). */
function controls(n: number): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(`.mp-poco [aria-label^="Círculo ${ROM[n - 1]},"]`)].filter((el) => el.getClientRects().length > 0);
}
function radio(n: number): HTMLElement {
  const el = controls(n).find((c) => c.getAttribute('role') === 'radio');
  if (!el) throw new Error(`sem radio do Círculo ${ROM[n - 1]}`);
  return el;
}
const radios = (): HTMLElement[] => ROM.map((_, i) => radio(i + 1));
const checked = (): string[] => radios().filter((r) => r.getAttribute('aria-checked') === 'true').map((r) => r.getAttribute('aria-label') ?? '');
const title = (): string => document.querySelector('.mp-destino h3')?.textContent ?? '';

async function open(w: number, h: number, sent: Command[] = []): Promise<void> {
  await page.viewport(w, h);
  document.documentElement.classList.toggle('retrato', isPortrait(w, h));
  const c = client();
  c.send = (cmd) => { sent.push(cmd); return Promise.resolve({ ok: true }); };
  mount(circlesState(), c);
  await waitFor(() => document.querySelector('.mp-destino h3'));
  await document.fonts.ready;
  await new Promise((r) => setTimeout(r, 100));
}

describe('Mapas: escolher o Círculo', () => {
  it.each(TELAS)('com o mouse, cada Círculo recebe o clique no alvo inteiro e só ele fica dourado ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await open(w, h);
    const wrongHits: string[] = [];
    const wrongPick: string[] = [];

    // Act
    for (let n = 1; n <= 10; n++) {
      const el = radio(n);
      el.scrollIntoView({ block: 'center' });
      const r = el.getBoundingClientRect();
      // o meio, as duas pontas e a parte de baixo do alvo: onde o jogador clica
      for (const [x, y] of [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 6, r.top + r.height / 2], [r.right - 6, r.top + r.height / 2], [r.left + r.width / 2, r.bottom - 4]] as const) {
        const top = document.elementFromPoint(x, y);
        if (!top || !el.contains(top)) wrongHits.push(`${ROM[n - 1]} (${Math.round(x)}, ${Math.round(y)}) → ${top?.getAttribute('aria-label') ?? top?.className ?? 'nada'}`);
      }
      await userEvent.click(el);
      // a borda muda com transição: lê a cor depois que ela termina (as do elmo flutuando ficam de fora)
      await Promise.all(document.getAnimations().filter((a) => a instanceof CSSTransition).map((a) => a.finished));
      const gold = radios().filter((x) => getComputedStyle(x).borderTopColor === OURO).map((x) => x.getAttribute('aria-label'));
      const ok = checked().length === 1 && checked()[0] === el.getAttribute('aria-label') && title() === `Círculo ${ROM[n - 1]}`
        && document.activeElement === el && gold.length === 1 && gold[0] === el.getAttribute('aria-label');
      if (!ok) wrongPick.push(`${ROM[n - 1]}: marcado ${checked().join('|')}, destino ${title()}, dourado ${gold.join('|')}`);
    }
    await page.screenshot({ path: `../../art/raw/piso/poco-mouse-${tela}.png` });

    // Assert
    expect(wrongHits).toEqual([]);
    expect(wrongPick).toEqual([]);
  });

  it.each(TELAS)('um controle por Círculo, dentro da coluna do poço e fora do destino ($tela)', async ({ w, h }) => {
    // Arrange
    await open(w, h);

    // Act
    const dupes = ROM.map((_, i) => controls(i + 1).length).filter((k) => k !== 1);
    const dest = document.querySelector<HTMLElement>('.mp-destino')!.getBoundingClientRect();
    const pit = document.querySelector<HTMLElement>('.mp-poco')!.getBoundingClientRect();
    const overlap = [...document.querySelectorAll<HTMLElement>('.mp-poco *')].filter((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return false;
      const outPit = r.left < pit.left - 1 || r.right > pit.right + 1;
      const onDest = r.left < dest.right && r.right > dest.left && r.top < dest.bottom && r.bottom > dest.top;
      return outPit || onDest;
    }).map((el) => `${el.tagName}.${el.getAttribute('class') ?? ''}`);
    // o que está escrito no degrau fica dentro dele (em 1024 × 768, "falha em 5" passava da borda); o elmo fica de fora, ao lado
    const spill = radios().flatMap((r) => {
      const box = r.getBoundingClientRect();
      return [...r.querySelectorAll<HTMLElement>(':scope > :not(.mp-elmo)')].filter((el) => {
        const e = el.getBoundingClientRect();
        return getComputedStyle(el).visibility !== 'hidden' && e.width > 0 && (e.left < box.left - 0.5 || e.right > box.right + 0.5);
      }).map((el) => `${r.getAttribute('aria-label')?.split(',')[0]}: ${el.textContent}`);
    });

    // Assert
    expect(dupes).toEqual([]);
    expect(overlap).toEqual([]);
    expect(spill).toEqual([]);
  });

  it.each(TELAS)('com o teclado: setas, Home, End e Enter levam a escolha e o foco juntos; uma parada de Tab ($tela)', async ({ w, h }) => {
    // Arrange
    const sent: Command[] = [];
    await open(w, h, sent);
    const steps: string[] = [];
    const note = (what: string) => {
      const focus = document.activeElement?.getAttribute('aria-label') ?? '';
      const tabStops = radios().filter((r) => r.tabIndex === 0).length;
      steps.push(`${what}: ${checked().join('|')} · foco ${focus === checked()[0] ? 'junto' : focus} · ${title()} · paradas ${tabStops}`);
    };

    // Act
    radio(3).focus();
    note('início');
    for (const key of ['{ArrowDown}', '{ArrowDown}', '{ArrowUp}', '{End}', '{ArrowDown}', '{Home}', '{ArrowUp}', '{Enter}']) {
      await userEvent.keyboard(key);
      note(key);
    }
    await userEvent.click(document.querySelector<HTMLElement>('.mp-ir')!);
    confirmRequest.value?.onYes();
    await new Promise((r) => setTimeout(r, 0));

    // Assert
    const at = (n: number, rest = 'foco junto · Círculo ' + ROM[n - 1] + ' · paradas 1') => expect.stringContaining(rest);
    expect(steps).toEqual([at(3), at(4), at(5), at(4), at(10), at(1), at(1), at(10), at(10)]);
    expect(steps.map((s) => s.split(':')[1]?.trim().split(' · ')[0])).toEqual(
      [3, 4, 5, 4, 10, 1, 1, 10, 10].map((n) => expect.stringMatching(new RegExp(`^Círculo ${ROM[n - 1]},`))),
    );
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ type: 'selectMap', circle: 10 });
  });

  it('a rota e o poço são uma escolha só: a zona da campanha tira a marca do Círculo, e o Círculo tira a da zona', async () => {
    // Arrange
    await open(1440, 900);
    const zone = document.querySelector<HTMLElement>('.mp-zona[aria-label^="Salão"]')!;

    // Act
    await userEvent.click(zone);
    const afterZone = { zones: [...document.querySelectorAll('.mp-zona[aria-pressed="true"]')].length, circles: checked().length, stops: radios().filter((r) => r.tabIndex === 0).length, title: title() };
    await userEvent.click(radio(2));
    const afterCircle = { zones: [...document.querySelectorAll('.mp-zona[aria-pressed="true"]')].length, circles: checked().length, title: title() };

    // Assert
    expect(afterZone).toEqual({ zones: 1, circles: 0, stops: 1, title: 'Salão da Geada' });
    expect(afterCircle).toEqual({ zones: 0, circles: 1, title: 'Círculo II' });
  });

  it.each(TELAS)('com a build falhando dá para tentar: o botão fica ativo, diz o risco, e a confirmação conta o recuo do automático ($tela)', async ({ tela, w, h }) => {
    // Arrange (pergunta do usuário, 2026-12-14: "se a build não passar tem a opção de tentar?")
    const sent: Command[] = [];
    await open(w, h, sent);
    const k = DATA.config.autoProgress.fallbackAfter;

    // Act
    await userEvent.click(radio(8));
    const go = document.querySelector<HTMLButtonElement>('.mp-ir')!;
    go.scrollIntoView({ block: 'center' });
    await page.screenshot({ path: `../../art/raw/piso/poco-risco-${tela}.png` });
    const label = go.textContent ?? '';
    const r = go.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    await userEvent.click(go);
    const ask = confirmRequest.value;
    ask?.onYes();
    await new Promise((res) => setTimeout(res, 0));

    // Assert
    expect(go.disabled).toBe(false);
    expect(top && go.contains(top)).toBe(true);
    expect(label).toMatch(/Tentar mesmo assim/);
    expect(label).toMatch(/A build falha em \d+ checks?: risco de morrer/);
    expect(go.scrollWidth).toBeLessThanOrEqual(go.clientWidth + 1);
    expect(ask?.message).toContain(`recua depois de ${k} mortes seguidas`);
    expect(sent).toEqual([expect.objectContaining({ type: 'selectMap', circle: 8 })]);
  });

  it('o Círculo onde a heroína está diz isso no nome, e só ele', async () => {
    // Arrange
    await open(1440, 900);

    // Act
    const here = radios().filter((r) => /a heroína está aqui/i.test(r.getAttribute('aria-label') ?? '')).map((r) => r.getAttribute('aria-label'));

    // Assert
    expect(here).toEqual([expect.stringMatching(/^Círculo III,/)]);
  });
});
