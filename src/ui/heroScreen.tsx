import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { t, tn } from '../i18n';
import { dims, menuIcon } from './icons';
import { WindowBoundary } from './kit';
import { Toasts } from './hud';
import { closeWindow, openWindow, selectTab, type TabId } from './nav';
import { prefs } from './prefs';
import { shortcutLabel } from './hotkeys';

/**
 * Tela do Herói: o menu de tela cheia que substitui as janelas soltas (decisão de 2026-12-10, "estrutura de jogo, não
 * de site"; esqueleto em docs/auditoria/2026-12-10-ui/prototipo-equipamento). O jogo segue rodando atrás, escurecido.
 * À esquerda, o trilho de ícones grandes (embaixo, no celular em pé); no alto, o nome da tela; o resto é a tela.
 * Esc fecha (App), os atalhos de teclado trocam de tela, as setas andam pelo trilho.
 */
/** Telas já refeitas na linguagem nova: usam a área toda, sem a coluna de ferro das antigas. */
const FULL: ReadonlySet<TabId> = new Set(['inventory', 'character', 'skills', 'talents', 'bench', 'merchant', 'maps', 'filter', 'settings']);

export function HeroScreen({ tabs, dots, children, subtitle, counts = {} }: {
  tabs: readonly TabId[];
  dots: Partial<Record<TabId, 'dot' | 'good' | 'warn'>>;
  children: (id: TabId) => ComponentChildren;
  /** Ao lado do nome da tela (ex.: o nível em Atributos, os materiais na Bancada). */
  subtitle?: (id: TabId) => ComponentChildren;
  /** Marca acesa com um número no botão da tela (ex.: as ofertas do Mercador Errante). */
  counts?: Partial<Record<TabId, number>>;
}) {
  const id = openWindow.value;
  if (!id) return null;
  return <Open id={id} tabs={tabs} dots={dots} counts={counts} sub={subtitle?.(id) ?? null}>{children(id)}</Open>;
}

function Open({ id, tabs, dots, counts, sub, children }: {
  id: TabId; tabs: readonly TabId[]; dots: Partial<Record<TabId, 'dot' | 'good' | 'warn'>>; counts: Partial<Record<TabId, number>>; sub: ComponentChildren; children: ComponentChildren;
}) {
  const refs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});
  const single = prefs.value.singleKey;

  // O foco entra na tela ao abrir (na aba ativa) e volta para quem abriu ao fechar (aria-modal: o resto fica inerte).
  useLayoutEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    refs.current[id]?.focus();
    return () => { if (opener?.isConnected) opener.focus(); };
  }, []);
  useEffect(() => {
    const el = refs.current[id];
    if (el && !el.contains(document.activeElement) && document.activeElement?.closest('.trilho')) el.focus();
  }, [id]);

  const move = (from: TabId, dir: number) => {
    const i = tabs.indexOf(from);
    const next = tabs[(i + dir + tabs.length) % tabs.length];
    if (!next) return;
    selectTab(next);
    refs.current[next]?.focus();
  };

  return (
    <section class={`tela-heroi tela-${id}`} role="dialog" aria-modal="true" aria-labelledby="tela-titulo">
      <nav class="trilho" aria-label={t('hero.screens')}>
        <div role="tablist" aria-orientation="vertical" aria-label={t('hero.screens')} data-abas={tabs.length} style={{ '--abas': String(tabs.length) }}>
          {tabs.map((tab) => {
            const icon = menuIcon(tab);
            const on = tab === id;
            return (
              <button key={tab} ref={(el) => { refs.current[tab] = el; }} type="button" role="tab" aria-selected={on} aria-controls="tela-painel"
                aria-label={tabLabel(tab, counts[tab] ?? 0)} title={`${t(`tab.${tab}`)} (${shortcutLabel(tab, single)})`} tabIndex={on ? 0 : -1} class={on ? 'ativo' : ''}
                onClick={() => selectTab(tab)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); move(tab, 1); }
                  else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); move(tab, -1); }
                }}>
                {icon ? <img src={icon} alt="" {...dims(icon)} /> : <span class="menu-sigla">{t(`tab.${tab}`).slice(0, 2)}</span>}
                <span class="rotulo" aria-hidden="true">{t(`tab.${tab}`)}</span>
                {dots[tab] ? <span class={`ponto ponto-${dots[tab]}`} title={t(`hud.attention.${tab}.${dots[tab]}`)} /> : null}
                {counts[tab] ? <span class="selo num" aria-hidden="true">{counts[tab]}</span> : null}
              </button>
            );
          })}
        </div>
      </nav>
      <header class="tela-topo">
        <h2 id="tela-titulo">{t(`tab.${id}`)}</h2>
        {typeof sub === 'string' ? <span class="tela-sub">{sub}</span> : sub ?? null}
        <button type="button" class="fechar" aria-label={t('act.close')} title={`${t('act.close')} (Esc)`} onClick={closeWindow}>×</button>
      </header>
      <div class={`tela-corpo janela janela-${id} ${FULL.has(id) ? 'tela-cheia' : ''}`} role="tabpanel" id="tela-painel" aria-labelledby="tela-titulo">
        <div class="janela-corpo"><WindowBoundary resetKey={id}>{children}</WindowBoundary></div>
      </div>
      {/* o aviso numa faixa só dele embaixo da tela, fora do título e do corpo (vazia, ela não ocupa altura) */}
      <Toasts inWindow />
    </section>
  );
}

/** Nome do botão de uma tela; com marca acesa, diz o número (ex.: "Mercador, 2 ofertas do Mercador Errante"). */
export function tabLabel(tab: TabId, count: number): string {
  return count > 0 ? `${t(`tab.${tab}`)}, ${tn(`hud.count.${tab}`, count)}` : t(`tab.${tab}`);
}
