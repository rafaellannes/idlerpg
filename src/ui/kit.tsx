import { Component, type ButtonHTMLAttributes, type ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ItemView } from '../bridge/snapshots';
import { fmt, names, t } from '../i18n';
import { RARITY_SHAPE, affixRange, affixText, dec1, itemSubtitle, itemTitle, rarityLabel, signedPct } from './format';
import emberUrl from '../assets/fx/ember.png';

/** UI kit pixel: todo painel usa só estes componentes + tokens de `styles.css`. */

export function Button(p: {
  onClick?: () => void; primary?: boolean; small?: boolean; danger?: boolean; disabled?: boolean;
  title?: string; badge?: string | number | null; children: ComponentChildren; type?: 'button' | 'submit';
  /** Botão que liga e desliga (aria-pressed). */ pressed?: boolean;
  /** Classe a mais, para o lugar onde o botão mora. */ cls?: string;
  /** A tecla do botão, para quem usa leitor de tela (aria-keyshortcuts). */ keys?: string;
}) {
  const cls = ['btn', p.primary ? 'btn-primary' : '', p.small ? 'btn-small' : '', p.danger ? 'btn-danger' : '', p.cls ?? ''].filter(Boolean).join(' ');
  return (
    <button type={p.type ?? 'button'} class={cls} onClick={p.onClick} disabled={p.disabled} title={p.title} aria-pressed={p.pressed} aria-keyshortcuts={p.keys}>
      {p.children}
      {p.badge !== undefined && p.badge !== null && p.badge !== 0 ? <span class="btn-badge">{p.badge}</span> : null}
    </button>
  );
}

/**
 * Janela que quebra mostra "esta janela falhou" no lugar dela, e o HUD e a arena seguem (auditoria P8.3).
 * `resetKey` (a janela aberta) zera o erro ao trocar de janela.
 */
export class WindowBoundary extends Component<{ resetKey: string; children: ComponentChildren }, { error: string | null }> {
  override state: { error: string | null } = { error: null };

  static override getDerivedStateFromError(e: unknown): { error: string } {
    return { error: e instanceof Error ? e.message : String(e) };
  }

  override componentDidCatch(e: unknown): void {
    console.error('janela falhou', e);
  }

  override componentDidUpdate(prev: { resetKey: string }): void {
    if (prev.resetKey !== this.props.resetKey && this.state.error !== null) this.setState({ error: null });
  }

  override render(): ComponentChildren {
    if (this.state.error === null) return this.props.children;
    return (
      <div class="janela-falhou" role="alert">
        <p>{t('ui.windowFailed')}</p>
        <small>{this.state.error}</small>
        <Button small onClick={() => this.setState({ error: null })}>{t('ui.retry')}</Button>
      </div>
    );
  }
}

/**
 * Escolha única numa fileira de botões de ferro (no lugar do <select> nativo, que aparece azul de navegador).
 * Teclado como um grupo de rádio: setas mudam a escolha, Tab entra só no escolhido.
 */
export function Choice<K extends string>(p: { label: string; value: K; options: readonly K[]; text: (k: K) => ComponentChildren; onChange: (k: K) => void; name?: (k: K) => string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (i: number, dir: number) => {
    const n = p.options.length;
    const next = (i + dir + n) % n;
    const k = p.options[next];
    if (k === undefined) return;
    p.onChange(k);
    refs.current[next]?.focus();
  };
  // nenhuma marcada (o modo de jogo "do seu jeito"): a primeira recebe o Tab, senão o grupo ficava fora do teclado
  const none = !p.options.includes(p.value);
  return (
    <div class="escolha" role="radiogroup" aria-label={p.label}>
      {p.options.map((k, i) => (
        <button key={k} ref={(el) => { refs.current[i] = el; }} type="button" role="radio" aria-checked={p.value === k}
          tabIndex={p.value === k || (none && i === 0) ? 0 : -1} class={`${p.value === k ? 'on' : ''} escolha-${k}`} aria-label={p.name?.(k)} title={p.name?.(k)} onClick={() => p.onChange(k)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); move(i, 1); }
            else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); move(i, -1); }
          }}>
          {p.text(k)}
        </button>
      ))}
    </div>
  );
}

/** Liga/desliga: chave de ferro com a brasa acesa (no lugar da caixa de marcar). */
export function Toggle(p: { label: ComponentChildren; checked: boolean; disabled?: boolean; hint?: ComponentChildren; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={p.checked} disabled={p.disabled}
      class={`chave ${p.checked ? 'on' : ''}`} onClick={() => p.onChange(!p.checked)}>
      <span class="chave-trilho" aria-hidden="true"><i /></span>
      <span class="chave-texto">{p.label}{p.hint ? <small class="chave-dica"> · {p.hint}</small> : null}</span>
    </button>
  );
}

/**
 * Volume e afins: trilho de corrente com um losango de bronze (no lugar do <input type=range>).
 * Teclado: setas de 5 em 5, Home e End; mouse ou dedo: clicar ou arrastar no trilho.
 */
export function Slider(p: { label: string; value: number; min: number; max: number; step?: number; text?: string; onChange: (v: number) => void }) {
  const step = p.step ?? 5;
  const clamp = (v: number) => Math.max(p.min, Math.min(p.max, Math.round(v)));
  const frac = (p.value - p.min) / Math.max(1, p.max - p.min);
  const fromPointer = (e: PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    p.onChange(clamp(p.min + ((e.clientX - r.left) / Math.max(1, r.width)) * (p.max - p.min)));
  };
  return (
    <div class="corrente" role="slider" tabIndex={0} aria-label={p.label} aria-valuemin={p.min} aria-valuemax={p.max} aria-valuenow={p.value}
      aria-valuetext={p.text}
      onKeyDown={(e) => {
        const next = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? p.value + step : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? p.value - step
          : e.key === 'Home' ? p.min : e.key === 'End' ? p.max : null;
        if (next === null) return;
        e.preventDefault();
        p.onChange(clamp(next));
      }}
      onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); fromPointer(e); }}
      onPointerMove={(e) => { if (e.buttons & 1) fromPointer(e); }}>
      <span class="corrente-cheia" style={{ width: `${(frac * 100).toFixed(1)}%` }} aria-hidden="true" />
      <i class="corrente-pino" style={{ left: `${(frac * 100).toFixed(1)}%` }} aria-hidden="true" />
    </div>
  );
}

/** Número pequeno: "−  valor  +" (no lugar do <input type=number>). */
export function Stepper(p: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <span class="passo" role="group" aria-label={p.label}>
      <button type="button" aria-label={t('ui.less', { what: p.label })} disabled={p.value <= p.min} onClick={() => p.onChange(Math.max(p.min, p.value - 1))}>−</button>
      <output aria-live="polite">{p.value}</output>
      <button type="button" aria-label={t('ui.more', { what: p.label })} disabled={p.value >= p.max} onClick={() => p.onChange(Math.min(p.max, p.value + 1))}>+</button>
    </span>
  );
}

export function Panel(p: { title?: ComponentChildren; children: ComponentChildren; class?: string; actions?: ComponentChildren }) {
  return (
    <section class={`panel ${p.class ?? ''}`}>
      {p.title || p.actions ? (
        <header class="panel-head">
          {p.title ? <h2>{p.title}</h2> : <span />}
          {p.actions ? <div class="panel-actions">{p.actions}</div> : null}
        </header>
      ) : null}
      <div class="panel-body">{p.children}</div>
    </section>
  );
}

/** Barra com segmentos (progresso perto do fim brilha: efeito de gradiente de meta). */
export function Bar(p: { value: number; max: number; color: string; segments?: number; label?: ComponentChildren; glowAt?: number; slim?: boolean; name?: string }) {
  const frac = p.max > 0 ? Math.max(0, Math.min(1, p.value / p.max)) : 0;
  const glow = p.glowAt !== undefined && frac >= p.glowAt;
  return (
    <div class={`bar ${glow ? 'bar-glow' : ''} ${p.slim ? 'bar-slim' : ''}`} role="progressbar" aria-label={p.name} aria-valuenow={Math.round(frac * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div class="bar-fill" style={{ width: `${(frac * 100).toFixed(1)}%`, background: p.color }} />
      {p.segments ? (
        <div class="bar-segs">{Array.from({ length: p.segments - 1 }, (_, i) => <span key={i} style={{ left: `${((i + 1) / p.segments!) * 100}%` }} />)}</div>
      ) : null}
      {p.label !== undefined ? <div class="bar-label">{p.label}</div> : null}
    </div>
  );
}

export function Orb(p: { value: number; max: number; color: string; label: string }) {
  const frac = p.max > 0 ? Math.max(0, Math.min(1, p.value / p.max)) : 0;
  return (
    <div class="orb" title={p.label} aria-label={`${p.label} ${Math.round(p.value)}/${Math.round(p.max)}`}>
      <div class="orb-fill" style={{ height: `${(frac * 100).toFixed(1)}%`, background: p.color }} />
      <div class="orb-text">{fmt(p.value)}<small>/{fmt(p.max)}</small></div>
    </div>
  );
}

export function TierBadge({ tier }: { tier: number }) {
  return <span class={`tier tier-${tier}`}>T{tier}</span>;
}

/** Número que rola até o novo valor (DPS/vida subindo depois de "Equipar melhorias"). */
export function Num({ value, format = fmt }: { value: number; format?: (v: number) => string }) {
  const [shown, setShown] = useState(value);
  const [dir, setDir] = useState<'up' | 'down' | ''>('');
  const from = useRef(value);
  useEffect(() => {
    if (value === from.current) return;
    const start = from.current;
    const t0 = performance.now();
    setDir(value > start ? 'up' : 'down');
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 450);
      setShown(start + (value - start) * (1 - (1 - k) * (1 - k)));
      if (k < 1) raf = requestAnimationFrame(step);
      else { from.current = value; setTimeout(() => setDir(''), 600); }
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); from.current = value; };
  }, [value]);
  return <span class={`num ${dir ? `num-${dir}` : ''}`}>{format(shown)}</span>;
}

/**
 * Janelas do kit abertas por cima da tela (Modal): uma pilha. Esc e o × fecham só a de cima. O Esc é tratado num lugar
 * só (`onGameKey`, registrado pelo App): antes, o App e cada Modal escutavam o Esc no window, o do App rodava primeiro e
 * fechava também a Tela do Herói (achado da F10b).
 */
const layers: { close: () => void }[] = [];

/** Fecha a janela do kit de cima, se houver; devolve se fechou (aí o Esc não fecha mais nada). */
export function closeTopLayer(): boolean {
  const top = layers.at(-1);
  if (!top) return false;
  top.close();
  return true;
}

/**
 * Põe uma camada na pilha do Esc enquanto `active` (uma janela do kit, o modo Marcar da bolsa): o Esc fecha ela antes da
 * tela. A camada entra ao ligar e sai ao desligar; o fechamento usa sempre o `onClose` mais recente.
 */
export function useEscLayer(active: boolean, onClose: () => void): void {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!active) return;
    const layer = { close: () => close.current() };
    layers.push(layer);
    return () => { const i = layers.indexOf(layer); if (i >= 0) layers.splice(i, 1); };
  }, [active]);
}

/**
 * Janela de confirmação. Teclado (WCAG 2.4.3 e 2.1.2, tests/browser/modal-foco): guarda quem tinha o foco ao abrir, leva
 * o foco para dentro (o campo que já se focou, como o do APAGAR, ou o ×, nunca a ação perigosa), prende Tab e Shift+Tab
 * dentro da janela, não deixa o clique em texto solto levar o foco para fora e devolve o foco a quem abriu ao fechar.
 */
export function Modal(p: { title: string; children: ComponentChildren; onClose: () => void; actions?: ComponentChildren }) {
  useEscLayer(true, p.onClose);
  const box = useRef<HTMLDivElement>(null);
  const [opener] = useState(() => document.activeElement);
  useEffect(() => {
    // os filhos se focam antes (efeitos de filho rodam primeiro), então só foca o × se o foco ainda estiver fora
    if (!box.current?.contains(document.activeElement)) box.current?.querySelector<HTMLElement>('.modal-fechar')?.focus();
    return () => { if (opener instanceof HTMLElement && opener.isConnected) opener.focus(); };
  }, []);
  const trapTab = (e: KeyboardEvent) => {
    if (e.key !== 'Tab' || !box.current) return;
    const list = [...box.current.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')]
      .filter((el) => el.getClientRects().length > 0);
    if (list.length === 0) { e.preventDefault(); return; }
    const first = list[0]!;
    const last = list[list.length - 1]!;
    const at = document.activeElement;
    const inside = !!at && list.includes(at as HTMLElement);
    if (e.shiftKey && (at === first || !inside)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (at === last || !inside)) { e.preventDefault(); first.focus(); }
  };
  // clique em texto solto ou na moldura não tira o foco da janela (sem isso o foco ia para o body e o Tab escapava)
  const keepFocus = (e: MouseEvent) => {
    if (!(e.target instanceof Element) || !e.target.closest('button, a[href], input, select, textarea, label, [tabindex]:not([tabindex="-1"])')) e.preventDefault();
  };
  return (
    <div class="modal-backdrop" onClick={p.onClose}>
      <div ref={box} class="modal" role="dialog" aria-modal="true" aria-label={p.title} onClick={(e) => e.stopPropagation()} onKeyDown={trapTab} onMouseDown={keepFocus}>
        <button type="button" class="fechar modal-fechar" aria-label={t('act.closeWhat', { what: p.title })} onClick={p.onClose}>×</button>
        <h2>{p.title}</h2>
        <div class="modal-body">{p.children}</div>
        {p.actions ? <div class="modal-actions">{p.actions}</div> : null}
      </div>
    </div>
  );
}

/** Números da mecânica com vírgula e o tier traduzido (só apresentação: os valores vêm prontos do worker). */
function mechParams(p: Record<string, number | string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(p)) out[k] = typeof v === 'number' ? dec1(v) : k === 'tier' ? t(`tier.${v}`) : v;
  return out;
}

/** Abrasado na carta: a mecânica (números dos dados, prontos do worker), a desvantagem em vermelho e a barra do despertar. */
export function UniqueBlock({ u }: { u: NonNullable<ItemView['unique']> }) {
  const span = u.next === null ? 1 : Math.max(1, u.next - u.prev);
  const frac = u.next === null ? 1 : Math.min(1, Math.max(0, (u.kills - u.prev) / span));
  return (
    <div class="item-unique">
      <ul class="unique-mech">
        {u.mech.map((l) => <li key={l.key}>{t(l.key, mechParams(l.params))}</li>)}
      </ul>
      {u.drawback.length || u.rules.length ? (
        <ul class="unique-drawback" aria-label={t('unique.drawback')}>
          {u.drawback.map((d) => <li key={d.stat}>{t(`statNeg.${d.stat}`, { v: dec1(Math.abs(d.value)) })}</li>)}
          {u.rules.map((r) => <li key={r}>{t(`unique.rule.${r}`)}</li>)}
        </ul>
      ) : null}
      <div class="unique-awaken">
        <span>{u.next === null ? t('unique.awakenMax', { level: u.level }) : t('unique.awaken', { level: u.level, kills: u.kills, next: u.next })}</span>
        <span class="unique-awaken-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(frac * 100)}>
          <i style={{ width: `${Math.round(frac * 100)}%` }} />
        </span>
      </div>
    </div>
  );
}

/** Tooltip/cartão de item: nome na cor da raridade, tier e faixa de cada afixo, diferença contra o equipado. */
export function ItemCard({ item, compact, equipped }: { item: ItemView; compact?: boolean; equipped?: boolean }) {
  const sub = itemSubtitle(item);
  const b = item.base;
  return (
    <div class={`item-card rarity-${item.rarity} ${compact ? 'item-card-compact' : ''}`}>
      <div class="item-name">
        <span class="slot-shape">{RARITY_SHAPE[item.rarity]}</span> {itemTitle(item)}
        {item.temper > 0 ? <span class="item-temper"> {t('item.temper', { n: item.temper })}</span> : null}
      </div>
      {sub ? <div class="item-sub">{sub}</div> : null}
      <div class="item-meta">
        {rarityLabel(item)} · {t(`slot.${item.slot}`)} · {t('item.ilvl', { ilvl: item.ilvl })}{item.unique ? null : <> · {t('item.tierCap', { tier: item.bestTier })}</>}
        {equipped ? <> · <b>{t('item.equipped')}</b></> : null}
      </div>
      <div class="item-base">
        {b.dmg ? <div>{t('item.damage', { lo: dec1(b.dmg[0]), hi: dec1(b.dmg[1]) })} · {t('item.aps', { v: String(b.aps ?? 0).replace('.', ',') })} · {t('item.crit', { v: String(b.crit ?? 0).replace('.', ',') })}</div> : null}
        {b.armor ? <div>{t('item.armor', { v: dec1(b.armor) })}</div> : null}
        {b.block ? <div>{t('item.block', { v: b.block })}</div> : null}
        {b.life ? <div>{t('item.lifeBase', { v: dec1(b.life) })}</div> : null}
      </div>
      {item.implicits.length ? (
        <ul class="affixes implicits">
          {item.implicits.map((a) => (
            <li key={a.id}>
              {a.fixed ? <span class="tier tier-fx">★</span> : <TierBadge tier={a.tier} />} {affixText(a)} <span class="range">{affixRange(a)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {item.affixes.length ? (
        <ul class="affixes">
          {item.affixes.map((a, i) => (
            <li key={`${a.id}-${a.tier}-${a.value}`} class="affix-new" style={{ animationDelay: `${i * 110}ms` }}>
              {item.unique ? <span class="tier tier-fx">★</span> : <TierBadge tier={a.tier} />} {affixText(a)} <span class="range">{affixRange(a)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {item.unique ? <UniqueBlock u={item.unique} /> : null}
      {item.cmp ? (
        <div class={`item-cmp ${item.cmp.better ? 'cmp-better' : ''}`}>
          {item.cmp.better ? <b>▲ {t('item.better')} · </b> : null}
          <span class={item.cmp.dps >= 0 ? 'pos' : 'neg'}>{t('item.cmpDps', { v: signedPct(item.cmp.dps) })}</span>
          {' · '}
          <span class={item.cmp.ehp >= 0 ? 'pos' : 'neg'}>{t('item.cmpEhp', { v: signedPct(item.cmp.ehp) })}</span>
          {' '}<small>({t(`slot.${item.cmp.slot}`)})</small>
        </div>
      ) : null}
      {!compact ? (
        <div class="item-foot">
          {t('item.sell', { v: fmt(item.sell) })} · {t('item.ash', { v: fmt(item.ash) })} · {t('item.heat', { h: item.heat, m: item.heatMax })}
          {item.reforgeCount > 0 ? <> · {t('item.reforged', { n: item.reforgeCount })}</> : null}
          {item.locked ? <> · {t('item.locked')}</> : null}
        </div>
      ) : null}
    </div>
  );
}

export function MaterialList({ wallet }: { wallet: Record<string, number> }) {
  const keys = Object.keys(wallet).filter((k) => (wallet[k] ?? 0) > 0).toSorted((a, b) => order(a) - order(b) || a.localeCompare(b));
  if (keys.length === 0) return <p class="muted">{t('ui.empty')}</p>;
  return (
    <ul class="materials">
      {keys.map((k) => (
        <li key={k} class={`mat mat-${k.startsWith('ins:') ? 'ins' : k}`}>
          <span class="mat-name">{names.mat(k)}</span>
          <b>{fmt(wallet[k] ?? 0)}</b>
        </li>
      ))}
    </ul>
  );
}

function order(k: string): number {
  return ['gold', 'ash', 'ascension', 'reforge', 'polish', 'shard', 'heart'].indexOf(k) + (k.startsWith('ins:') ? 100 : 0);
}

/**
 * Carta do item (a dica mais trabalhada da tela, UI.md): faixa com a cor da raridade, nome com a forma da raridade,
 * linha de base, números da base, afixos com o tier e a faixa, e a comparação pronta do worker (`cmp.delta`) em
 * Dano, Vida e Defesa. `children`: ações da peça (só na carta presa). Presa = fica aberta até fechar; solta = segue o mouse.
 */
export function ItemCarta(p: {
  item: ItemView; equipped?: boolean; compare?: boolean; pinned?: boolean; style?: Record<string, string>; keys?: string;
  /** Linha "vende por · desmancha em" (padrão: sim); sai quando as ações já mostram os valores nos ícones. */
  value?: boolean; onClose?: () => void; children?: ComponentChildren;
}) {
  const it = p.item;
  const b = it.base;
  const d = p.compare && !p.equipped ? it.cmp?.delta : undefined;
  const chip = (label: string, v: number) => (v === 0 ? null
    : <span class={v > 0 ? 'sobe' : 'desce'}>{label} {v > 0 ? '+' : '−'}{fmt(Math.abs(v))}</span>);
  return (
    <div id="carta-item" class={`carta r${it.rarity} ${p.pinned ? 'presa' : ''}`} role={p.pinned ? 'dialog' : 'tooltip'} aria-label={itemTitle(it)} style={p.style}>
      <div class="faixa">
        <div class="carta-nome"><span aria-hidden="true">{RARITY_SHAPE[it.rarity]}</span> {itemTitle(it)}
          {it.temper > 0 ? <span class="item-temper"> {t('item.temper', { n: it.temper })}</span> : null}</div>
        <div class="carta-base">{rarityLabel(it)}{itemSubtitle(it) && it.unique ? <> · {itemSubtitle(it)}</> : null} · {t(`slot.${it.slot}`)} · {t('item.ilvl', { ilvl: it.ilvl })}
          {p.equipped ? <> · <b>{t('item.equipped')}</b></> : null}{it.locked ? <> · {t('item.locked')}</> : null}</div>
        {p.pinned && p.onClose ? <button type="button" class="fechar carta-fechar" aria-label={t('inv.closeHint')} onClick={p.onClose}>×</button> : null}
      </div>
      <ul class="carta-afixos">
        {b.dmg ? <li>{t('item.damage', { lo: dec1(b.dmg[0]), hi: dec1(b.dmg[1]) })} · {t('item.aps', { v: String(b.aps ?? 0).replace('.', ',') })}</li> : null}
        {b.armor ? <li>{t('item.armor', { v: dec1(b.armor) })}</li> : null}
        {b.block ? <li>{t('item.block', { v: b.block })}</li> : null}
        {b.life ? <li>{t('item.lifeBase', { v: dec1(b.life) })}</li> : null}
        {[...it.implicits, ...it.affixes].map((a) => (
          <li key={`${a.id}-${a.tier}-${a.value}`} class="carta-afixo">
            {a.fixed || it.unique ? <span class="tier tier-fx">★</span> : <TierBadge tier={a.tier} />} {affixText(a)} <span class="range">{affixRange(a)}</span>
          </li>
        ))}
      </ul>
      {it.unique ? <UniqueBlock u={it.unique} /> : null}
      {d ? (
        <div class={`comparar ${it.cmp?.better ? 'melhor' : ''}`}>
          {it.cmp?.better ? <b>▲ {t('item.better')}</b> : null}
          {chip(t('equip.cmp.dps'), d.dps)}{chip(t('equip.cmp.life'), d.life)}{chip(t('equip.cmp.def'), d.ehp)}
          {d.dps === 0 && d.life === 0 && d.ehp === 0 ? <span>{t('equip.cmp.same')}</span> : null}
        </div>
      ) : null}
      {p.value !== false ? <div class="carta-pe">{t('item.sell', { v: fmt(it.sell) })} · {t('item.ash', { v: fmt(it.ash) })}</div> : null}
      {p.children ? <div class="carta-acoes">{p.children}</div> : null}
      {p.keys ? <div class="carta-teclas">{p.keys}</div> : null}
    </div>
  );
}

/**
 * Um dos três números grandes das telas do herói (Dano, Vida, Defesa), com a diferença da prévia num lugar fixo
 * (invisível sem prévia: ligar a prévia não muda a altura de nada; achado R1 da reauditoria).
 */
export function Numero({ k, icon, label, value, delta, hint }: { k: string; icon: string | undefined; label: string; value: number; delta: number; hint?: string }) {
  return (
    <div class={`numero n-${k}`} title={hint}>
      {icon ? <img src={icon} alt="" /> : <span />}
      <div>
        <small>{label}</small>
        {/* a diferença tem lugar fixo (invisível sem prévia): ligar a prévia não pode mudar a altura de nada (R1) */}
        <b class="num"><Num value={value} /><span class={`delta ${delta > 0 ? 'sobe' : delta < 0 ? 'desce' : 'vazia'}`} aria-hidden={delta === 0}>
          {delta !== 0 ? `${delta > 0 ? '▲' : '▼'}${fmt(Math.abs(delta))}` : '▲0'}</span></b>
      </div>
    </div>
  );
}

/**
 * Botão de ação de uma tela (pôr a skill na barra, aprender, ir para os Talentos): ferro com borda de brasa e texto em
 * ouro, 44 px de alto (alvo de toque). Os botões pequenos do kit (`Button small`) ficam para ações secundárias.
 */
export function ActionButton({ label, children, ...rest }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'className' | 'type'> & { label?: string; children: ComponentChildren }) {
  return <button type="button" {...rest} class="acao-btn" aria-label={label}>{children}</button>;
}

/**
 * Escala em brasas (o Fervor dos Mapas): de 0 a `max`, uma brasa por ponto, acesas até o valor. Papel de slider: setas
 * de 1 em 1, Home e End; clicar numa brasa escolhe aquele ponto, e clicar na última acesa apaga uma. `marks`: classes
 * extras e a dica de cada ponto (recorde, limite dos checks...), desenhadas pelo CSS de quem usa.
 */
export function Brasas(p: { label: string; value: number; max: number; text?: string; marks?: Record<number, { cls: string; title: string }[]>; onChange: (v: number) => void }) {
  const clamp = (v: number) => Math.max(0, Math.min(p.max, v));
  return (
    <div class="brasas-escala" role="slider" tabIndex={0} aria-label={p.label} aria-valuemin={0} aria-valuemax={p.max} aria-valuenow={p.value}
      aria-valuetext={p.text}
      onKeyDown={(e) => {
        const next = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? p.value + 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? p.value - 1
          : e.key === 'Home' ? 0 : e.key === 'End' ? p.max : null;
        if (next === null) return;
        e.preventDefault();
        if (clamp(next) !== p.value) p.onChange(clamp(next));
      }}>
      {Array.from({ length: p.max }, (_, i) => {
        const n = i + 1;
        const marks = p.marks?.[n] ?? [];
        return (
          <span key={n} class={['brasa', n <= p.value ? 'acesa' : '', ...marks.map((m) => m.cls)].filter(Boolean).join(' ')} data-n={n}
            title={marks.length ? `${n}: ${marks.map((m) => m.title).join(', ')}` : String(n)} aria-hidden="true"
            onClick={() => p.onChange(p.value === n ? n - 1 : n)}>
            <img src={emberUrl} alt="" />
          </span>
        );
      })}
    </div>
  );
}

/**
 * Campo de texto do kit (moldura de ferro, rótulo acessível, foco visível), para o pouco que precisa de digitação: a
 * palavra de confirmação de apagar a Era. Enter chama `onEnter`.
 */
export function Campo(p: { label: string; value: string; onInput: (v: string) => void; onEnter?: () => void; autoFocus?: boolean; maxLength?: number; placeholder?: string }) {
  // o atributo autofocus só vale ao carregar a página; numa janela que abre depois, o foco vem daqui
  const ref = useRef<HTMLInputElement>(null);
  const focus = p.autoFocus === true;
  useEffect(() => { if (focus) ref.current?.focus(); }, [focus]);
  return (
    <label class="campo">
      <span class="campo-rotulo">{p.label}</span>
      <input ref={ref} type="text" value={p.value} maxLength={p.maxLength ?? 24} autoComplete="off" spellcheck={false} placeholder={p.placeholder}
        onInput={(e) => p.onInput((e.currentTarget as HTMLInputElement).value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); p.onEnter?.(); } }} />
    </label>
  );
}
