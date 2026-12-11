import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'preact';
import '../../src/ui/styles.css';
import { setLang } from '../../src/i18n';
import type { InsigniaGain } from '../../src/sim/insigniaPreview';
import { PrateleiraInsignias, PreviaTres, type MedalItem } from '../../src/ui/insigniaKit';

/**
 * Base da tela de Insígnias (F10) no Chromium, com o CSS de verdade: a prateleira por família e a prévia em três números,
 * ainda fora de qualquer tela. Capturas em art/raw/telas2/insignias-base-*.png (as revisadas vão para docs/auditoria).
 */
setLang('pt-BR');

let host: HTMLElement | null = null;
afterEach(() => {
  if (host) { render(null, host); host.remove(); host = null; }
  document.documentElement.classList.remove('retrato');
});

const gain = (single: number, clear: number, defense: number): InsigniaGain => ({ single, clear, defense });
const item = (o: Partial<MedalItem> & Pick<MedalItem, 'id' | 'family'>): MedalItem => ({ count: 1, reason: null, gain: null, swaps: null, ...o });
/** Uma sacola de meio de jogo: as três famílias, uma que não cabe, uma sem ganho, pilhas de 2 e 3. */
const ITEMS: MedalItem[] = [
  item({ id: 'brutality', family: 'force', count: 3, gain: gain(0.12, 0.12, 0) }),
  item({ id: 'wide', family: 'force', reason: 'ins.no.area' }),
  item({ id: 'execute', family: 'force', count: 2, gain: gain(0.08, 0.02, 0) }),
  item({ id: 'vamp', family: 'force', gain: gain(0, 0, 0.04) }),
  item({ id: 'conv_fire', family: 'element', gain: gain(0.05, 0.05, 0), swaps: 'conv_cold' }),
  item({ id: 'conv_light', family: 'element', gain: gain(0.02, 0.02, 0) }),
  item({ id: 'fuse', family: 'trigger', gain: gain(0, 0.31, 0) }),
  item({ id: 'spark', family: 'trigger', gain: gain(0, 0, 0) }),
  item({ id: 'shatter', family: 'trigger', count: 2, gain: gain(0.03, 0.06, 0) }),
];

const raf = () => new Promise((r) => requestAnimationFrame(() => r(null)));
/** Caixa de cada elemento, arredondada: escolher um medalhão não pode mudar nenhuma. */
const boxes = (root: HTMLElement) => [...root.querySelectorAll('*')].map((e) => {
  const r = e.getBoundingClientRect();
  return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(',');
});

describe('Base da tela de Insígnias no navegador (kit, ainda sem tela)', () => {
  it.each([
    { tela: '360', w: 360, h: 780, retrato: true },
    { tela: '1440', w: 1440, h: 900, retrato: false },
  ])('prateleira e prévia cabem na tela, os medalhões têm alvo de toque e escolher não mexe em nada ($tela)', async ({ tela, w, h, retrato }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', retrato);
    host = document.createElement('div');
    host.style.cssText = 'padding: 16px; max-width: 640px; display: grid; gap: 20px; background: var(--bg);';
    document.body.append(host);
    const draw = (selected: string | null) => render(<>
      <PrateleiraInsignias label="Insígnias na bolsa" items={ITEMS} selected={selected} />
      <PreviaTres label="O que muda no Golpe" gain={gain(0.12, 0.31, -0.05)} />
    </>, host!);
    draw(null);
    await document.fonts.ready;
    await Promise.all([...host.querySelectorAll('img')].map((i) => i.decode().catch(() => undefined)));
    await raf();
    const before = boxes(host);

    // Act
    draw('conv_fire');
    await raf();

    // Assert
    expect(document.documentElement.scrollWidth, 'nada mais largo que a tela').toBeLessThanOrEqual(w);
    const small = [...host.querySelectorAll('.ins-medalhao')].filter((b) => { const r = b.getBoundingClientRect(); return r.width < 44 || r.height < 44; });
    expect(small.map((b) => b.getAttribute('data-ins')), 'medalhão menor que 44 px').toEqual([]);
    const broken = [...host.querySelectorAll('img')].filter((i) => !(i.complete && i.naturalWidth > 0));
    expect(broken.map((i) => i.getAttribute('src')), 'arte provisória ou ícone que não carregou').toEqual([]);
    const pv = host.querySelector('.ins-previa')!.getBoundingClientRect();
    const out = [...host.querySelectorAll('.ins-linha .v')].filter((v) => v.getBoundingClientRect().right > pv.right + 0.5);
    expect(out.map((v) => v.textContent), 'valor da prévia saindo da caixa').toEqual([]);
    expect(boxes(host), 'escolher um medalhão mudou o tamanho ou o lugar de alguma coisa').toEqual(before);
    expect(host.querySelector('[data-ins="conv_fire"]')?.getAttribute('aria-pressed')).toBe('true');
    await page.screenshot({ path: `../../art/raw/telas2/insignias-base-${tela}.png` });
  });
});
