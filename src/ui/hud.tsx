import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { StateSnapshot } from '../bridge/snapshots';
import { fmt, lang, names, t, tn } from '../i18n';
import { Bar, Button } from './kit';
import { itemTitle, roman } from './format';
import { useAct, useRuntime } from './runtime';
import type { Toast } from '../sim/game';
import { shortcutLabel } from './hotkeys';
import { TAB_ORDER, openWindow, selectTab, type TabId } from './nav';
import { pickTool } from './panels/bench';
import { merchantFocus } from './panels/merchant';
import { prefs } from './prefs';
import { isTouch } from './touch';

export function Objective({ state }: { state: StateSnapshot }) {
  const o = state.objective;
  const params: Record<string, string | number> = { ...o.params };
  if (typeof params.zone === 'string') params.zone = names.zone(params.zone);
  if (typeof params.boss === 'string') params.boss = names.mon(params.boss);
  if (typeof params.slot === 'string') params.slot = t(`slot.${params.slot}`);
  if (o.key.startsWith('obj.circle') && typeof params.n === 'number') params.n = roman(params.n);
  if (o.key === 'obj.zoneHeld' && typeof o.params.zone === 'string') params.to = t(`zone.to.${o.params.zone}`);
  // A dica vem pronta do worker (o que fazer para passar nos checks); aqui só os nomes do espaço e da resistência.
  const hintParams: Record<string, string | number> = { ...o.hint?.params };
  if (typeof hintParams.slot === 'string') hintParams.slot = t(`slot.${hintParams.slot}`);
  if (typeof hintParams.res === 'string') hintParams.res = t(`resName.${hintParams.res}`);
  const hint = o.hint ? ` — ${t(o.hint.key, hintParams)}` : '';
  return (
    <>
    <div class={`objective ${o.short ? 'objective-curta' : ''}`} aria-live="polite">
      <span class="objective-label">{t(o.short ? 'hud.shortGoal' : 'hud.objective')}:</span> {t(o.key, params)}
      {o.missing.length ? (
        <span class="objective-falta">
          {t('hud.missing')}: {o.missing.map((m) => t(`maps.check.${m.key}`, { have: fmt(m.have), need: fmt(m.need) })).join(' · ')}{hint}
        </span>
      ) : null}
      {o.bar ? <Bar value={o.bar.have} max={o.bar.need} color="var(--violet)" segments={4} glowAt={0.9} slim /> : null}
    </div>
    {o.paths && (o.paths.bench || o.paths.shop) ? <ObjectivePaths paths={o.paths} /> : null}
    </>
  );
}

/** Os caminhos para ficar mais forte, prontos do worker; o toque abre a Bancada na peça ou o Mercador na oferta. */
function ObjectivePaths({ paths }: { paths: NonNullable<StateSnapshot['objective']['paths']> }) {
  const act = useAct();
  const { bench, shop, best } = paths;
  const mark = (path: 'bench' | 'shop') => (best === path ? ' melhor' : '');
  const openBench = (tool: 'reforge' | 'temper' | 'ascension', itemId: string) => {
    pickTool(tool);
    void act({ type: 'benchSelect', itemId });
    selectTab('bench');
  };
  const openShop = (s: NonNullable<typeof shop>) => {
    if (s.src === 'stock') void act({ type: 'shopView', area: s.area });
    merchantFocus.value = { src: s.src, index: s.index };
    selectTab('merchant');
  };
  // O texto inteiro vale para o nome do botão; no celular em pé a tela mostra o curto (a altura é pouca).
  const benchText = bench?.tool ? t('hint.bench', { tool: t(`recipe.${bench.tool}`), slot: t(`slot.${bench.slot}`), mat: t(`hint.mat.${bench.tool}`), n: fmt(bench.have) }) : '';
  const shopText = shop ? t('hint.shop', { item: itemTitle(shop.item), n: fmt(shop.gain), stat: t(`hint.stat.${shop.stat}`), price: fmt(shop.price) }) : '';
  return (
    <div class="objetivo-caminhos">
      {bench && bench.tool ? (
        <button type="button" class={`objetivo-caminho${mark('bench')}`} aria-label={benchText} onClick={() => openBench(bench.tool, bench.itemId)}>
          <span class="caminho-longo">{benchText}</span>
          <span class="caminho-curto">{t('hint.bench.short', { tool: t(`recipe.${bench.tool}`) })}</span>
        </button>
      ) : bench ? <span class={`objetivo-fonte${mark('bench')}`}>{t('hint.bench.none')}</span> : null}
      {shop ? (
        <button type="button" class={`objetivo-caminho${mark('shop')}`} aria-label={shopText} onClick={() => openShop(shop)}>
          <span class="caminho-longo">{shopText}</span>
          <span class="caminho-curto">{t('hint.shop.short', { n: fmt(shop.gain), stat: t(`hint.stat.${shop.stat}`) })}</span>
        </button>
      ) : null}
    </div>
  );
}

/** Resumo da morte: o que matou, tipo de dano e qual check falhou. Não bloqueia o jogo. */
export function DeathCard({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const d = state.death;
  if (!d) return null;
  return (
    <div class="death-card" role="alertdialog" aria-label={t('death.title')}>
      <h3>{t('death.title')}</h3>
      <p>{t('death.by', { killer: names.mon(d.killer), amount: fmt(d.amount), dmg: t(`dmg.${d.dmgType}`) })}</p>
      {d.potions === 0
        ? <p class="death-potion"><b>{t('death.potion.empty', { max: d.potionsMax })}</b></p>
        : <p class="death-potion">{t('death.potion.left', { n: d.potions, max: d.potionsMax })}</p>}
      {d.tips.map((k) => <p key={k} class="small">{t(k)}</p>)}
      {d.failed.length ? (
        <>
          <p>{t('death.failed')}</p>
          <ul>{d.failed.map((c) => <li key={c.key}>{t(`maps.check.${c.key}`, { have: fmt(c.have), need: fmt(c.need) })}</li>)}</ul>
        </>
      ) : <p class="muted">{t('death.none')}</p>}
      <p class="muted small">{t('death.hint')}</p>
      <Button small onClick={() => void act({ type: 'dismissDeath' })}>{t('act.close')}</Button>
    </div>
  );
}

/** Resumo do último mapa com o melhor drop em destaque; some sozinho (bom ponto de parada, sem empurrar). */
export function MapReportCard({ state }: { state: StateSnapshot }) {
  const r = state.report;
  const key = r ? `${r.content}:${r.ticks}:${r.kills}` : '';
  const [shownKey, setShownKey] = useState('');
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!key || key === shownKey) return;
    setShownKey(key);
    setVisible(true);
    const id = setTimeout(() => setVisible(false), 5000);
    return () => clearTimeout(id);
  }, [key]);
  if (!r || !visible) return null;
  return (
    <div class="report-card" role="status">
      <b>{t('report.title')}</b>
      <div>{t('report.line', { content: names.zone(r.content.split('@')[0] ?? r.content), secs: Math.round(r.ticks / 10), kills: r.kills, xp: fmt(r.xp), gold: fmt(r.gold), items: r.items })}</div>
      {r.best ? (
        <div class={`report-best rarity-${r.best.rarity}`}>
          {t('hud.best')}: <b>{itemTitle({ rarity: r.best.rarity, baseId: r.best.baseId, name: r.best.name, affixes: [], unique: r.best.unique ? { id: r.best.unique, level: 0 } : null })}</b>
          {r.best.better ? <span class="pos"> ▲ {t('item.better')}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

// ─────────────────────────────── avisos no canto ───────────────────────────────

import { TIP_MS, toastList, type ShownToast } from './toasts';
export { pushToasts, toastList } from './toasts';

/**
 * O aviso da vez. Com a Tela do Herói aberta, ele vai para a faixa dela embaixo da tela (`inWindow`, ver HeroScreen) e
 * o de cima do altar some: no alto ele cobria o título, o subtítulo e o começo da tela (o aviso nunca fica sobre uma
 * janela aberta). Lá dentro ele também fica na região viva do diálogo, que o leitor de tela anuncia.
 */
/** `lead`: o que vai no alto da pilha, antes dos avisos (a pergunta do modo de jogo e o lembrete dele). */
export function Toasts({ inWindow = false, lead }: { inWindow?: boolean; lead?: ComponentChildren }) {
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      if (toastList.value.some((x) => x.until <= now)) toastList.value = toastList.value.filter((x) => x.until > now);
      force((n) => n + 1);
    }, 1000);
    return () => clearInterval(id);
  }, []);
  const list = toastList.value;
  if (!inWindow && openWindow.value) return null;
  return (
    <div class={inWindow ? 'toasts toasts-tela' : 'toasts'} aria-live="polite">
      {inWindow ? null : lead}
      {list.map((x) => <ToastItem key={x.id} x={x} />)}
    </div>
  );
}

/**
 * Um aviso. Em pé ele fica em duas linhas (CSS, `.retrato`): o texto cortado vira um botão que abre o resto num toque e
 * segura o aviso na tela pelo tempo de uma dica (a Crônica, onde todos ficam guardados, não aparece em pé). O corte é
 * medido, não adivinhado: fora do arranjo em pé, ou com o texto curto, fica só o texto.
 */
function ToastItem({ x }: { x: ShownToast }) {
  const linhas = useRef<HTMLSpanElement | null>(null);
  const [aberto, setAberto] = useState(false);
  const [cortado, setCortado] = useState(false);
  const fechado = useRef(true);
  fechado.current = !aberto;
  // aberto, não mede: o botão fica (fechar não troca o elemento nem tira o foco dele). Meia linha de folga: as letras
  // de Alegreya passam um pouco da linha de 1,2 e o texto inteiro já mede uns px a mais que a caixa.
  const medir = () => {
    const el = linhas.current;
    if (el && fechado.current) setCortado(el.scrollHeight > el.clientHeight + (parseFloat(getComputedStyle(el).lineHeight) || 16) / 2);
  };
  useLayoutEffect(medir);
  // a letra que chega depois e a tela que gira mudam as linhas sem mudar o aviso
  useEffect(() => {
    document.fonts?.addEventListener('loadingdone', medir);
    addEventListener('resize', medir);
    return () => { document.fonts?.removeEventListener('loadingdone', medir); removeEventListener('resize', medir); };
  }, []);
  const text = <span ref={linhas} class="toast-linhas">{toastText(x.key, x.params)}</span>;
  const abrir = () => {
    if (!aberto) toastList.value = toastList.value.map((y) => (y.id === x.id ? { ...y, until: Math.max(y.until, Date.now() + TIP_MS) } : y));
    setAberto(!aberto);
  };
  return (
    <div class={`toast toast-${x.kind}`}>
      {cortado || aberto
        ? <button type="button" class="toast-texto" aria-expanded={aberto} onClick={abrir}>{text}</button>
        : <span class="toast-texto">{text}</span>}
      {x.kind === 'tip' ? <TipOk id={x.id} tip={x.key} /> : null}
    </div>
  );
}

/**
 * "Entendi" de uma dica: só ela manda comando (a Tela do Herói monta os avisos sem precisar do cliente). Em pé, "OK": o
 * botão curto deixa o aviso em duas linhas. A classe do arranjo é lida a cada desenho (a lista redesenha a cada segundo).
 */
function TipOk({ id, tip }: { id: number; tip: string }) {
  const act = useAct();
  const curto = document.documentElement.classList.contains('retrato');
  return (
    <Button small onClick={() => {
      toastList.value = toastList.value.filter((y) => y.id !== id);
      void act({ type: 'markTip', id: tip.replace('tip.', '') });
    }}>{t(curto ? 'ui.tip.okShort' : 'ui.tip.ok')}</Button>
  );
}

/** Parâmetros de um aviso com os nomes traduzidos (chefe, zona, aba...); também para o histórico na Crônica. */
export function toastParams(params: Toast['params']): Record<string, string | number> {
  const p: Record<string, string | number> = { ...params };
  if (typeof p.boss === 'string') p.boss = names.mon(p.boss);
  if (typeof p.killer === 'string') p.killer = names.mon(p.killer);
  if (typeof p.tab === 'string') p.tab = t(`tab.${p.tab}`);
  if (typeof p.id === 'string') p.id = names.ins(p.id);
  if (typeof p.skill === 'string') p.skill = names.skill(p.skill);
  if (typeof p.zone === 'string') p.zone = names.zone(p.zone);
  if (typeof p.rarity === 'number') p.rarity = t(`rarity.${p.rarity}`);
  if (typeof p.base === 'string') p.base = names.base(p.base);
  if (typeof p.unique === 'string') p.unique = t(`unique.${p.unique}.name`);
  // atalho de uma tela (ex.: "V" ou "Shift+V"), pela preferência de teclas do jogador
  if (typeof p.shortcut === 'string' && (TAB_ORDER as readonly string[]).includes(p.shortcut)) p.shortcut = shortcutLabel(p.shortcut as TabId, prefs.peek().singleKey);
  if (typeof p.mat === 'string') p.mat = t(`mat.${p.mat}`);
  if (typeof p.goal === 'string') p.goal = t(`goal.${p.goal}`);
  return p;
}

/** Ordens de forja: só o que foi feito, cada um com plural de verdade ("1 Têmpera, 2 Afinar e 1 Reforja na bolsa"). */
function forgeOrdersText(params: Toast['params']): string {
  const parts = (['tempers', 'refines', 'kindles', 'reforges'] as const)
    .map((k) => ({ k, n: Number(params?.[k] ?? 0) }))
    .filter((x) => x.n > 0)
    .map((x) => tn(`toast.forgeOrders.${x.k}`, x.n));
  const list = new Intl.ListFormat(lang.value, { type: 'conjunction' }).format(parts);
  return t('toast.forgeOrders', { list, gold: fmt(Number(params?.gold ?? 0)) });
}

/** Texto de um aviso (e da linha dele na Crônica): no toque, a variante `<chave>.touch` quando existe (sem tecla). */
export function toastText(key: string, params: Toast['params']): string {
  if (key === 'toast.forgeOrders') return forgeOrdersText(params);
  const touch = `${key}.touch`;
  return t(isTouch() && t(touch) !== touch ? touch : key, toastParams(params));
}

/**
 * Save com problema ao abrir: o jogador fica sabendo e pode baixar a cópia guardada na quarentena (ela nunca é
 * apagada pelo jogo). Antes, a criação abria sem aviso e o save antigo sumia dois saves depois (auditoria P8.1/P8.2).
 */
export function SaveNoticeCard() {
  const { client } = useRuntime();
  const n = client.saveNotice?.value;
  if (!n) return null;
  const close = () => { if (client.saveNotice) client.saveNotice.value = null; };
  if (n.kind === 'restorable') {
    const copies = n.copies ?? [];
    return (
      <div class="save-aviso" role="alertdialog" aria-labelledby="save-aviso-titulo" aria-describedby="save-aviso-texto">
        <h3 id="save-aviso-titulo">{t('saveNotice.restorable.title')}</h3>
        <p id="save-aviso-texto">{t('saveNotice.restorable.body')}</p>
        <ul class="save-copias">
          {copies.map((c) => (
            <li key={c.key}>
              <span>{t('saveNotice.copy', { name: c.name, level: c.level })}</span>
              <Button primary small onClick={() => { client.restoreSave?.(c.key); close(); }}>{t('saveNotice.restore', { name: c.name })}</Button>
            </li>
          ))}
        </ul>
        <Button onClick={() => { client.archiveSaves?.(copies.map((c) => c.key)); close(); }}>{t('saveNotice.keep')}</Button>
      </div>
    );
  }
  const download = () => {
    const url = URL.createObjectURL(new Blob([n.text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'oathbrand-save-guardado.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  return (
    <div class="save-aviso" role="alertdialog" aria-labelledby="save-aviso-titulo" aria-describedby="save-aviso-texto">
      <h3 id="save-aviso-titulo">{t(`saveNotice.${n.kind}.title`)}</h3>
      <p id="save-aviso-texto">{t(`saveNotice.${n.kind}.body`)}</p>
      <p class="muted small">{n.detail}</p>
      <div class="row wrap gap">
        <Button primary onClick={download}>{t('saveNotice.download')}</Button>
        <Button onClick={close}>{t('saveNotice.ok')}</Button>
      </div>
    </div>
  );
}

/** Aviso persistente quando o save falha (o jogador precisa saber). */
export function SaveWarning() {
  const { client } = useRuntime();
  const err = client.saveError.value;
  if (!err) return null;
  return <div class="save-warning" role="alert">{t('hud.saveFailed', { msg: err })}</div>;
}
