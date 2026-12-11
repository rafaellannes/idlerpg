import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { OriginLine, StateSnapshot, StatsView } from '../../bridge/snapshots';
import type { OriginPart } from '../../sim/origin';
import { fmt, names, t } from '../../i18n';
import { Num, Numero, ActionButton } from '../kit';
import { itemTitle, roman } from '../format';
import { dims, attrIcon, glyphIcon, itemIcon, matIcon, skillIcon } from '../icons';
import { HeroSprite, HERO_H, HERO_W } from '../heroSprite';
import { prefs } from '../prefs';
import { askConfirm, useAct, useRuntime } from '../runtime';
import { canHover, isTouch } from '../touch';
import emberUrl from '../../assets/fx/ember.png';

/**
 * Atributos (Tela do Herói), no desenho do esqueleto aprovado (docs/auditoria/2026-12-10-ui/prototipo-atributos): a
 * heroína no centro com os 4 emblemas em volta (número grande; pulsam quando há ponto livre), o poço de brasas aos pés
 * dela com a sugestão e o Redistribuir, os três números grandes com a prévia de +1 ponto e, embaixo, a ficha (Ataque,
 * Defesa, Outros) em que cada linha abre a carta com a origem do número. Tudo vem pronto do worker (`stats.attrPreview`,
 * `attrSplit`, `origin`, `tree.attrSuggest`...); a tela só desenha e manda comandos.
 */
type Attr = 'str' | 'dex' | 'int' | 'vit';
const ATTRS: Attr[] = ['str', 'dex', 'int', 'vit'];
/** Cor de cada atributo (faixa da carta, brilho do emblema, aura da heroína). */
const COLOR: Record<Attr, string> = { str: '#f07a24', dex: '#c07af0', int: '#8ab8ff', vit: '#e0483a' };

type Hover =
  | { kind: 'attr'; k: Attr; at: DOMRect }
  | { kind: 'suggest'; at: DOMRect }
  | { kind: 'reset'; at: DOMRect }
  | { kind: 'line'; id: string; at: DOMRect };

interface Flight { id: number; x: number; y: number; dx: number; dy: number; delay: number }

export function AttributesPanel({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const { sfx } = useRuntime();
  const s = state.stats;
  const tree = state.tree;
  const [hover, setHover] = useState<Hover | null>(null);
  const [pinned, setPinned] = useState<Hover | null>(null);
  const [flash, setFlash] = useState<{ k: Attr; n: number } | null>(null);
  const [shake, setShake] = useState<{ k: Attr; n: number } | null>(null);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [used, setUsed] = useState(false);
  const centro = useRef<HTMLDivElement | null>(null);
  const poco = useRef<HTMLSpanElement | null>(null);
  const [scale, setScale] = useState(1);
  const seq = useRef(0);
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  /** Temporizadores das brasas e da sugestão: limpos ao sair da tela (nada de setState depois de desmontar). */
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const later = (fn: () => void, ms: number) => {
    const id = setTimeout(() => { timers.current.delete(id); fn(); }, ms);
    timers.current.add(id);
  };
  useEffect(() => () => { for (const id of timers.current) clearTimeout(id); if (hold.current) clearTimeout(hold.current); }, []);

  // A heroína em escala inteira, no miolo da roda (até 4×, como no esqueleto).
  useEffect(() => {
    const el = centro.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    // cabe na altura e na largura do miolo (no celular em pé o miolo é estreito)
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setScale(Math.max(1, Math.min(4, Math.floor(r.height / HERO_H), Math.floor(r.width / HERO_W))));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (!s || !tree) return null;
  const points = tree.attrPoints;
  const touch = isTouch();

  const enter = (h: Hover) => { if (canHover()) setHover(h); };
  const leave = () => setHover(null);
  const pin = (h: Hover) => setPinned((cur) => (cur && sameTarget(cur, h) ? null : h));

  /** Brasas voando do poço até o emblema (só aparência; com "Reduzir tremidas" não voam). */
  const fly = (k: Attr, n: number) => {
    const from = poco.current?.getBoundingClientRect();
    const to = document.querySelector(`.emblema[data-attr="${k}"]`)?.getBoundingClientRect();
    const land = () => { sfx?.play('material'); setFlash((f) => ({ k, n: (f?.n ?? 0) + 1 })); };
    if (!from || !to || prefs.peek().reduceFx) { land(); return; }
    const add: Flight[] = Array.from({ length: Math.min(n, 6) }, (_, i) => ({
      id: ++seq.current, x: from.left + from.width / 2, y: from.top + from.height / 2,
      dx: to.left + to.width / 2 - (from.left + from.width / 2), dy: to.top + to.height / 2 - (from.top + from.height / 2), delay: i * 70,
    }));
    setFlights((f) => [...f, ...add]);
    later(() => { land(); setFlights((f) => f.filter((x) => !add.includes(x))); }, 380 + (add.length - 1) * 70);
  };

  const spend = async (k: Attr, all: boolean) => {
    if (points <= 0) { setShake((x) => ({ k, n: (x?.n ?? 0) + 1 })); return; }
    const n = all ? points : 1;
    setUsed(true);
    const r = await act({ type: 'allocAttr', attr: k, n });
    if (r.ok) fly(k, n);
  };

  const suggest = async () => {
    setHover(null);
    const r = await act({ type: 'suggest', only: 'attrs' });
    if (!r.ok) return;
    setUsed(true);
    ATTRS.forEach((k, i) => { const v = tree.attrSuggest[k]; if (v > 0) later(() => fly(k, v), i * 120); });
  };

  const reset = () => {
    setHover(null);
    const price = tree.freeReset ? t('attr.reset.free.long') : t('attr.reset.cost.long', { v: fmt(tree.resetCost) });
    askConfirm(t('attr.reset.confirm', { n: tree.attrSpent, price }), () => void act({ type: 'resetAttrs' }));
  };

  const shown = pinned ?? hover;
  const preview = shown?.kind === 'attr' && points > 0 ? s.attrPreview[shown.k] : shown?.kind === 'suggest' && points > 0 ? tree.attrSuggestPreview : null;
  const ghosts = shown?.kind === 'suggest' && points > 0;
  const lines = fichaLines(s, state);

  return (
    <div class="atributos">
      <section class="palco-attr" aria-label={t('attr.stage')}>
        <div class={`roda ${points > 0 ? 'com-pontos' : ''}`}>
          {ATTRS.map((k, i) => {
            const cls = ['emblema', `e-${k}`, flash?.k === k ? `recebe b${flash.n % 2}` : '', shake?.k === k ? `nega b${shake.n % 2}` : '',
              ghosts && tree.attrSuggest[k] > 0 ? 'sugerido' : ''].filter(Boolean).join(' ');
            return (
              <button key={k} type="button" class={cls} data-attr={k} style={{ '--cor': COLOR[k], gridArea: ['a1', 'a2', 'a3', 'a4'][i] }}
                aria-label={`${t(`char.attr.${k}`)} ${s.attrs[k]}. ${t(points > 0 ? 'attr.emblem.help' : 'attr.emblem.noPoints')}`}
                aria-describedby={shown?.kind === 'attr' && shown.k === k ? 'carta-atributo' : undefined}
                onClick={(e) => { if (held.current) { held.current = false; return; } void spend(k, e.shiftKey); }}
                onKeyDown={(e) => { if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); void spend(k, true); } }}
                onPointerDown={(e) => {
                  if (e.pointerType === 'mouse') return;
                  hold.current = setTimeout(() => { hold.current = null; held.current = true; void spend(k, true); }, 500);
                }}
                onPointerUp={() => { if (hold.current) clearTimeout(hold.current); hold.current = null; }}
                onPointerLeave={() => { if (hold.current) clearTimeout(hold.current); hold.current = null; }}
                onContextMenu={(e) => { if (!canHover()) e.preventDefault(); }}
                onMouseEnter={(e) => enter({ kind: 'attr', k, at: e.currentTarget.getBoundingClientRect() })}
                onMouseLeave={leave}
                onFocus={(e) => enter({ kind: 'attr', k, at: e.currentTarget.getBoundingClientRect() })}
                onBlur={leave}>
                <img class="faisca" src={emberUrl} alt="" {...dims(emberUrl)} aria-hidden="true" />
                <span class="fantasma" aria-hidden="true">{ghosts && tree.attrSuggest[k] > 0 ? `+${tree.attrSuggest[k]}` : ''}</span>
                <span class="icone">{attrIcon(k) ? <img src={attrIcon(k)} alt="" {...dims(attrIcon(k))} /> : null}</span>
                <b class="num"><Num value={s.attrs[k]} /></b>
                <small>{t(`char.attr.${k}`)}</small>
              </button>
            );
          })}
          <div class="centro" ref={centro} style={{ gridArea: 'h', '--aura': flash ? COLOR[flash.k] : 'transparent' }} aria-hidden="true">
            <div class="plataforma" />
            <div class={`heroi-attr ${flash ? `brilho b${flash.n % 2}` : ''} ${shown?.kind === 'attr' ? 'aura' : ''}`}
              style={{ '--aura': shown?.kind === 'attr' ? COLOR[shown.k] : flash ? COLOR[flash.k] : 'transparent' }}>
              <HeroSprite scale={scale} />
            </div>
          </div>
        </div>
        <div class="poco">
          <button type="button" class="acao" aria-label={t('attr.suggest')} disabled={points <= 0}
            aria-describedby={shown?.kind === 'suggest' ? 'carta-atributo' : undefined}
            onClick={() => void suggest()}
            onMouseEnter={(e) => enter({ kind: 'suggest', at: e.currentTarget.getBoundingClientRect() })} onMouseLeave={leave}
            onFocus={(e) => enter({ kind: 'suggest', at: e.currentTarget.getBoundingClientRect() })} onBlur={leave}>
            {glyphIcon('stun') ? <img src={glyphIcon('stun')} alt="" {...dims(glyphIcon('stun'))} /> : null}
          </button>
          <span class="brasas" aria-hidden="true">{Array.from({ length: Math.min(points, 5) }, (_, i) => <img key={i} src={emberUrl} alt="" {...dims(emberUrl)} />)}</span>
          <span class={`conta ${points === 0 ? 'zero' : ''}`} ref={poco} aria-live="polite">{pointsText(points)}</span>
          {/* com nome e preço (o usuário não achou a ampulheta sozinha) */}
          <ActionButton disabled={tree.attrSpent <= 0} aria-describedby={shown?.kind === 'reset' ? 'carta-atributo' : undefined} onClick={reset}
            onMouseEnter={(e) => enter({ kind: 'reset', at: e.currentTarget.getBoundingClientRect() })} onMouseLeave={leave}
            onFocus={(e) => enter({ kind: 'reset', at: e.currentTarget.getBoundingClientRect() })} onBlur={leave}>
            {glyphIcon('time') ? <img src={glyphIcon('time')} alt="" {...dims(glyphIcon('time'))} /> : null}
            {t('act.redistribute', { price: tree.freeReset ? t('attr.reset.free') : t('attr.reset.cost', { v: fmt(tree.resetCost) }) })}
          </ActionButton>
        </div>
        <p class={`dica-unica ${points > 0 && !used ? '' : 'oculta'}`}>{t(touch ? 'attr.hint.touch' : 'attr.hint')}</p>
      </section>

      <section class="numeros" aria-label={t('equip.numbers')}>
        <Numero k="dano" icon={skillIcon('cleave')} label={t('equip.dps')} value={Math.round(s.dps)} delta={preview?.dps ?? 0} />
        <Numero k="vida" icon={glyphIcon('blood')} label={t('equip.life')} value={Math.round(s.life)} delta={preview?.life ?? 0} />
        <Numero k="defesa" icon={itemIcon('tower_shield')} label={t('equip.defense')} value={s.ehp.total} delta={preview?.ehp ?? 0} hint={t('equip.defense.hint')} />
      </section>

      <section class="ficha" aria-label={t('attr.sheet')}>
        {(['attack', 'defense', 'other'] as const).map((g) => (
          <div key={g} class={`grupo g-${g}`}>
            <h3>{t(`attr.group.${g}`)}</h3>
            <div class="linhas">
              {lines.filter((l) => l.group === g).map((l) => (
                <button key={l.id} type="button" class={`linha l-${l.id} ${l.bar ? 'res' : ''}`} aria-label={l.aria}
                  aria-describedby={shown?.kind === 'line' && shown.id === l.id ? 'carta-atributo' : undefined}
                  onClick={(e) => pin({ kind: 'line', id: l.id, at: e.currentTarget.getBoundingClientRect() })}
                  onMouseEnter={(e) => enter({ kind: 'line', id: l.id, at: e.currentTarget.getBoundingClientRect() })} onMouseLeave={leave}
                  onFocus={(e) => enter({ kind: 'line', id: l.id, at: e.currentTarget.getBoundingClientRect() })} onBlur={leave}>
                  <span class="ic">{l.icon ? <img src={l.icon} alt="" {...dims(l.icon)} /> : null}</span>
                  {l.bar ? <Bar {...l.bar} /> : null}
                  <b class={`num ${l.weak ? 'buraco' : ''}`}>{l.value}</b>
                  {l.bar ? null : <small>{l.label}</small>}
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>

      {shown ? <AttrCard h={shown} pinned={!!pinned} state={state} lines={lines} onClose={() => setPinned(null)} /> : null}
      {flights.map((f) => (
        <img key={f.id} class="voo" src={emberUrl} alt="" {...dims(emberUrl)} aria-hidden="true"
          style={{ left: `${f.x}px`, top: `${f.y}px`, '--dx': `${f.dx}px`, '--dy': `${f.dy}px`, animationDelay: `${f.delay}ms` }} />
      ))}
    </div>
  );
}

function sameTarget(a: Hover, b: Hover): boolean {
  return a.kind === b.kind && (a.kind !== 'attr' || b.kind !== 'attr' || a.k === b.k) && (a.kind !== 'line' || b.kind !== 'line' || a.id === b.id);
}

function pointsText(n: number): string {
  return n === 0 ? t('attr.points0') : n === 1 ? t('attr.points1') : t('attr.points', { n });
}

/** Barra de resistência: 15 gomos de 5% até o teto; a parte comida pela penalidade da área fica listrada. */
function Bar({ eff, raw, cap }: { eff: number; raw: number; cap: number }) {
  const n = Math.round(cap / 5);
  return (
    <span class="barra" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const a = i * 5;
        return <i key={i} class={`gomo ${a < eff ? 'cheio' : a < raw ? 'comido' : ''}`} />;
      })}
    </span>
  );
}

interface Line {
  id: OriginLine | 'resFire' | 'resCold' | 'resLight';
  group: 'attack' | 'defense' | 'other';
  icon: string | undefined;
  value: string;
  label: string;
  aria: string;
  weak?: boolean;
  bar?: { eff: number; raw: number; cap: number };
  /** Carta: título, linhas de origem e nota. */
  title: string;
  rows: string[];
  note?: string;
  color: string;
}

const dec = (v: number, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString('pt-BR', { maximumFractionDigits: d });

/** Texto de uma parte da origem: "Destreza: +16% de chance de crítico aumentada". */
function partText(p: OriginPart): string {
  const src = p.src === 'items' || p.src === 'talents' || p.src === 'auras' ? t(`attr.src.${p.src}`) : t(`char.attr.${p.src}`);
  return `${src}: ${t(`stat.${p.stat}`, { v: dec(p.v, 2) })}`;
}

function zoneText(z: StatsView['resZone']): string {
  return `${names.zone(z.zone)}${z.circle > 0 ? `, ${t('maps.circle', { n: roman(z.circle) })}` : ''}`;
}

/** As linhas da ficha, com o valor, o ícone e a carta de origem de cada uma (tudo do snapshot). */
function fichaLines(s: StatsView, state: StateSnapshot): Line[] {
  const o = s.origin;
  const parts = (id: OriginLine) => (o[id].length ? o[id].map(partText) : [t('attr.origin.none')]);
  const weapon = state.equipment.weapon;
  const res = (id: 'resFire' | 'resCold' | 'resLight', el: 'fire' | 'cold' | 'light', icon: string): Line => {
    const eff = s.resEff[el];
    const raw = s.res[el];
    const rows = [...parts(id)];
    if (s.resZone.penalty > 0) rows.push(t('attr.origin.zone', { zone: zoneText(s.resZone), v: s.resZone.penalty }));
    rows.push(t('attr.origin.cap', { v: s.caps.res }));
    return {
      id, group: 'defense', icon: glyphIcon(icon), value: `${eff}%`, label: t(`dmg.${el}`), aria: t('attr.res.aria', { el: t(`dmg.${el}`).toLowerCase(), v: eff }),
      weak: eff < 20, bar: { eff: Math.max(0, eff), raw: Math.max(0, raw), cap: s.caps.res }, title: `${t(`dmg.${el}`)} ${eff}%`, rows,
      note: eff < 20 ? t('attr.res.weak') : undefined, color: el === 'fire' ? '#f07a24' : el === 'cold' ? '#8ab8ff' : '#ffd84a',
    };
  };
  const line = (id: OriginLine, group: Line['group'], icon: string | undefined, value: string, label: string, rows: string[], color: string, note?: string): Line => ({
    id, group, icon, value, label, aria: `${label}: ${value}`, title: `${label} ${value}`, rows, color, note,
  });
  return [
    line('crit', 'attack', glyphIcon('crit'), `${dec(s.critChance)}%`, t('attr.line.crit', { m: s.critMulti }),
      [t('attr.origin.base', { v: `${dec(s.bases.crit)}%` }), ...parts('crit'), t('attr.line.critMulti', { v: s.critMulti }), t('attr.origin.cap', { v: s.caps.crit })], '#f07a24'),
    line('aps', 'attack', glyphIcon('targets'), dec(s.aps, 2), t('attr.line.aps'),
      [t('attr.origin.base', { v: dec(s.bases.aps, 2) }), ...parts('aps')], '#f07a24'),
    line('weapon', 'attack', weapon ? itemIcon(weapon.baseId) : itemIcon('short_sword'), `${s.weapon.min}–${s.weapon.max}`, t('attr.line.weapon'),
      [weapon ? itemTitle(weapon) : t('attr.origin.unarmed'), ...parts('weapon')], '#f07a24'),
    res('resFire', 'fire', 'fire'),
    res('resCold', 'cold', 'cold'),
    res('resLight', 'light', 'light'),
    line('armor', 'defense', glyphIcon('shield'), `${s.armorReduction}%`, t('attr.line.armor'),
      [t('attr.origin.armor', { armor: fmt(s.armor), v: s.armorReduction }), ...parts('armor')], '#c4894a'),
    line('evade', 'defense', glyphIcon('speed'), `${dec(s.evade)}%`, t('attr.line.evade'), [...parts('evade'), t('attr.origin.cap', { v: s.caps.evade })], '#c4894a'),
    line('block', 'defense', itemIcon('buckler'), `${dec(s.block)}%`, t('attr.line.block'), [...parts('block'), t('attr.origin.cap', { v: s.caps.block })], '#c4894a'),
    line('regen', 'defense', glyphIcon('blood'), t('attr.perSecond', { v: dec(s.lifeRegen, 2) }), t('attr.line.regen'),
      [t('attr.origin.base', { v: t('attr.perSecond', { v: dec(s.bases.regen, 2) }) }), ...parts('regen')], '#c4894a'),
    line('move', 'other', itemIcon('leather_boots'), dec(s.moveSpeed), t('attr.line.move'), [t('attr.origin.base', { v: dec(s.bases.move) }), ...parts('move')], '#9a8aa6'),
    line('itemFind', 'other', matIcon('gold'), `+${s.itemFind}%`, t('attr.line.itemFind'),
      [...parts('itemFind'), t('attr.origin.gold', { v: s.goldFind }), t('attr.origin.cap', { v: s.caps.itemFind })], '#9a8aa6'),
    line('cdr', 'other', glyphIcon('time'), `${s.cdr}%`, t('attr.line.cdr'), [...parts('cdr'), t('attr.origin.cap', { v: s.caps.cdr })], '#9a8aa6'),
  ];
}

/** A carta da tela: emblema (pontos, o que cada ponto dá e a prévia), sugestão, Redistribuir ou linha da ficha. */
function AttrCard({ h, pinned, state, lines, onClose }: { h: Hover; pinned: boolean; state: StateSnapshot; lines: Line[]; onClose: () => void }) {
  const s = state.stats!;
  const tree = state.tree!;
  const points = tree.attrPoints;
  let color = '#c4894a';
  let title = '';
  let base: string | null = null;
  let rows: string[] = [];
  let chips: ComponentChildren = null;
  let note: string | undefined;
  const chip = (label: string, v: number) => <span class={v > 0 ? 'sobe' : 'nada'}>{label} {v > 0 ? `+${fmt(v)}` : '—'}</span>;
  if (h.kind === 'attr') {
    const k = h.k;
    color = COLOR[k];
    title = `${t(`char.attr.${k}`)} ${s.attrs[k]}`;
    const sp = s.attrSplit[k];
    base = sp.bonus !== 0 ? t('attr.card.split', { own: sp.own, bonus: sp.bonus }) : t('attr.card.own', { own: sp.own });
    rows = s.attrPerPoint[k].map((e) => t(`stat.${e.stat}`, { v: dec(e.v, 2) }));
    const d = s.attrPreview[k];
    if (points > 0) chips = <>{chip(t('equip.cmp.dps'), d.dps)}{chip(t('equip.cmp.life'), d.life)}{chip(t('equip.cmp.def'), d.ehp)}</>;
    // o aviso só faz sentido para quem dá dano (Força, Inteligência): "dá dano elemental, mas a build é física"
    const givesDamage = s.attrPerPoint[k].some((e) => e.stat === 'physInc' || e.stat === 'eleInc' || e.stat === 'damageInc');
    note = points <= 0 ? t('attr.card.noPoints') : d.dps === 0 && givesDamage ? t('attr.card.noDps') : undefined;
  } else if (h.kind === 'suggest') {
    color = '#ffc04a';
    title = t('attr.suggest');
    base = t('attr.suggest.by', { preset: t(`preset.${tree.preset}`) });
    rows = (['str', 'dex', 'int', 'vit'] as const).filter((k) => tree.attrSuggest[k] > 0).map((k) => `${t(`char.attr.${k}`)} +${tree.attrSuggest[k]}`);
    if (points <= 0) note = t('attr.card.noPoints');
  } else if (h.kind === 'reset') {
    title = t('attr.reset');
    base = tree.freeReset ? t('attr.reset.free') : t('attr.reset.cost', { v: fmt(tree.resetCost) });
    note = tree.attrSpent <= 0 ? t('attr.reset.none') : undefined;
  } else {
    const l = lines.find((x) => x.id === h.id);
    if (!l) return null;
    color = l.color;
    title = l.title;
    rows = l.rows;
    note = l.note;
  }
  return (
    <div id="carta-atributo" class={`carta tingida ${pinned ? 'presa' : ''}`} role={pinned ? 'dialog' : 'tooltip'} aria-label={title}
      style={{ '--cor': color, ...placeCard(h.at, h.kind === 'attr' && (h.k === 'int' || h.k === 'vit') ? 'left' : 'right') }}>
      <div class="faixa">
        <div class="carta-nome">{title}</div>
        {base ? <div class="carta-base">{base}</div> : null}
        {pinned ? <button type="button" class="fechar carta-fechar" aria-label={t('act.close')} onClick={onClose}>×</button> : null}
      </div>
      {rows.length ? <ul class="carta-afixos">{rows.map((r) => <li key={r}>{r}</li>)}</ul> : null}
      {chips ? <div class="comparar">{chips}</div> : null}
      {note ? <div class="carta-teclas">{note}</div> : null}
    </div>
  );
}

/**
 * Carta ao lado do alvo, dentro da tela, sem cobri-lo; na metade de baixo, cresce para cima. Os emblemas da direita
 * abrem a carta à esquerda (por cima da heroína), para não cobrir os três números e a prévia.
 */
function placeCard(b: DOMRect, prefer: 'left' | 'right'): Record<string, string> {
  const w = typeof innerWidth === 'number' ? innerWidth : 1440;
  const h = typeof innerHeight === 'number' ? innerHeight : 900;
  const fitsRight = b.right + 12 + 320 <= w - 8;
  const fitsLeft = b.left - 332 >= 8;
  const left = (prefer === 'left' && fitsLeft) || !fitsRight ? Math.max(8, b.left - 332) : b.right + 12;
  return b.top > h * 0.55 ? { left: `${left}px`, bottom: `${Math.max(8, h - b.bottom)}px` } : { left: `${left}px`, top: `${Math.max(8, b.top)}px` };
}
