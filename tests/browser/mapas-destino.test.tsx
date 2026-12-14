import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'preact';
import '../../src/ui/styles.css';
import { isPortrait } from '../../src/ui/layout';
import { openWindow } from '../../src/ui/nav';
import { confirmRequest } from '../../src/ui/runtime';
import { circlesState, host, mount, waitFor } from './mapas-ajuda';

/**
 * Painel de destino e base dos Mapas (coordenação, 2026-12-14, a partir das capturas da F10c):
 * - em 1440×900 com o Círculo X, a chave "Fervor automático" ficava atrás do botão "Tentar mesmo assim" (preso no pé);
 * - em 1366×768 a nota do Covil saía cortada com reticências.
 * Nada do destino fica coberto (nem rolando), o deitado cabe sem rolar, e nenhum texto da tela sai cortado, em cada
 * Círculo e nas seis telas.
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

afterEach(() => {
  render(null, host());
  openWindow.value = null;
  confirmRequest.value = null;
  document.documentElement.classList.remove('retrato');
});

const visible = (el: Element): boolean => {
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
};
const label = (el: Element): string => `${el.tagName.toLowerCase()}.${(el.getAttribute('class') ?? '').trim().split(/\s+/)[0]} "${(el.textContent ?? '').trim().slice(0, 40)}"`;

/** Peças do destino que o botão de ir cobre (antes ele ficava preso no pé, por cima do conteúdo que rolava). */
function underGo(): string[] {
  const go = document.querySelector<HTMLElement>('.mp-ir')!;
  const g = go.getBoundingClientRect();
  const dest = go.closest<HTMLElement>('.mp-destino')!;
  // só conta o que se vê: a parte de cada peça dentro da área visível do corpo que rola (o resto está cortado pela rolagem)
  const clip = (dest.querySelector<HTMLElement>('.mp-destino-corpo') ?? dest).getBoundingClientRect();
  return [...dest.querySelectorAll<HTMLElement>('*')].filter((el) => {
    if (el === go || go.contains(el) || el.contains(go) || !visible(el) || (el.children.length > 0 && !el.matches('button, [role="switch"], p'))) return false;
    const e = el.getBoundingClientRect();
    const r = { left: Math.max(e.left, clip.left), right: Math.min(e.right, clip.right), top: Math.max(e.top, clip.top), bottom: Math.min(e.bottom, clip.bottom) };
    if (r.right <= r.left || r.bottom <= r.top) return false;
    return r.left < g.right - 0.5 && r.right > g.left + 0.5 && r.top < g.bottom - 0.5 && r.bottom > g.top + 0.5;
  }).map(label);
}

/** Textos da tela que saem cortados (reticências, corte por overflow ou por line-clamp). */
function clipped(): string[] {
  return [...document.querySelectorAll<HTMLElement>('.mapas *')].filter((el) => {
    if (!visible(el) || !(el.textContent ?? '').trim()) return false;
    const cs = getComputedStyle(el);
    const clipsX = cs.overflowX !== 'visible' || cs.textOverflow === 'ellipsis';
    const clipsY = cs.overflowY === 'hidden' || cs.webkitLineClamp !== 'none';
    // os degraus estreitos escondem o nome da regra de propósito (visibility), e o poço e o destino rolam por dentro
    if (el.matches('.mp-degraus, .mp-destino, .mp-destino-corpo, .mp-degrau-regra')) return false;
    return (clipsX && el.scrollWidth > el.clientWidth + 1) || (clipsY && el.scrollHeight > el.clientHeight + 1);
  }).map(label);
}

describe('Mapas: painel de destino e base sem nada coberto nem cortado', () => {
  it.each(TELAS)('cada Círculo e a campanha: nada atrás do botão, deitado cabe sem rolar, nenhum texto cortado ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    const portrait = isPortrait(w, h);
    document.documentElement.classList.toggle('retrato', portrait);
    mount(circlesState());
    await waitFor(() => document.querySelector('.mp-destino h3'));
    await document.fonts.ready;
    const problems: string[] = [];

    // Act
    const targets = [...ROM.map((r) => `.mp-degrau[aria-label^="Círculo ${r},"]`), '.mp-zona[aria-label^="Pátio"]'];
    for (const sel of targets) {
      await userEvent.click(document.querySelector<HTMLElement>(sel)!);
      await new Promise((r) => setTimeout(r, 30));
      const body = document.querySelector<HTMLElement>('.mp-destino-corpo') ?? document.querySelector<HTMLElement>('.mp-destino')!;
      const where = document.querySelector('.mp-destino h3')?.textContent ?? sel;
      // o destino no alto e rolado até o fim: nas duas pontas nada fica atrás do botão
      for (const end of [0, body.scrollHeight]) {
        body.scrollTop = end;
        for (const p of underGo()) problems.push(`${where}, rolagem ${end ? 'fim' : 'início'}: ${p} atrás do botão`);
      }
      // ...e todo controle do destino aparece inteiro rolando, dentro da área visível do corpo
      if (!portrait) {
        for (const c of [...body.querySelectorAll<HTMLElement>('button, [role="slider"]')].filter(visible)) {
          c.scrollIntoView({ block: 'nearest' });
          const r = c.getBoundingClientRect();
          const b = body.getBoundingClientRect();
          if (r.top < b.top - 0.5 || r.bottom > b.bottom + 0.5) problems.push(`${where}: ${label(c)} não aparece inteiro rolando`);
        }
      }
      body.scrollTop = 0;
      for (const p of clipped()) problems.push(`${where}: ${p} cortado`);
      if (sel.includes('"Círculo X,"') || sel.includes('Círculo X,')) await page.screenshot({ path: `../../art/raw/piso/destino-x-${tela}.png` });
    }

    // Assert
    expect([...new Set(problems)]).toEqual([]);
  });
});
