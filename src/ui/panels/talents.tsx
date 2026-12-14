import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { StateSnapshot, TreeEntryView, TreeView } from '../../bridge/snapshots';
import { fmt, names, t } from '../../i18n';
import { ActionButton, Button, Modal, Numero } from '../kit';
import { dims, glyphIcon, itemIcon, skillIcon, talentIcon } from '../icons';
import { attrHintText, numParams } from '../format';
import { askConfirm, useAct, useRuntime } from '../runtime';
import { canHover, isTouch } from '../touch';
import { focusSibling, rovingIndex } from '../roving';
import { BRANCHES, MESA, MESA_UM, bandOf, nodeXY, radiusOf, ringLines, type Branch } from '../talentLayout';
import { AiPanel, paramText } from './skills';
import emberUrl from '../../assets/fx/ember.png';

/**
 * Talentos (Tela do Herói), no desenho do esqueleto aprovado (docs/auditoria/2026-12-10-ui/prototipo-talentos-2): os
 * três ramos lado a lado com os anéis por ramo, os Votos em losango no topo, os três números e os Votos feitos à direita
 * e "A árvore dá" embaixo. Clique põe 1 ponto (o Voto pede confirmação), o "−" e o clique direito tiram 1, grátis.
 * No toque e no celular, um ramo por vez, e o toque prende a carta com "+1" e "−1". Regra, motivo, preço e prévia vêm
 * prontos do worker (TreeView); a tela só desenha e manda comandos.
 */
type Entry = TreeEntryView;
type Preview = { dps: number; life: number; ehp: number };
/** O que está sob o mouse (ou no foco): um nó, o "−" de um nó, a marca de um anel ou o Redistribuir. */
type Hover = { kind: 'node' | 'minus'; id: string; at: DOMRect } | { kind: 'ring'; b: Branch; i: number; at: DOMRect } | { kind: 'reset'; at: DOMRect };
type Line = { text: string; cls?: 'ganho' | 'falta' | 'nota' };
interface Card { color: string; title: string; base?: string; lines: Line[]; preview: Preview | null; actions?: ComponentChildren }

const COLOR: Record<Branch, string> = { blood: '#e0483a', iron: '#8ab8ff', fury: '#f07a24' };
const GOLD = '#ffc04a';
/** Ícone próprio do talento (src/assets/talents); sem ele, um glifo pelo 1º efeito (raio e fogo) ou pelo sub-ramo, e os Votos pelo tema. */
const SUB_GLYPH: Record<string, string> = { root: 'power', bleed: 'blood', sustain: 'blood', gore: 'area', wall: 'shield', thorns: 'power', quake: 'stun', crit: 'crit', rhythm: 'speed', rage: 'fury' };
const MOD_GLYPH: Record<string, string> = { lightInc: 'light', fireInc: 'fire', shockChance: 'light', igniteChance: 'fire' };
const VOW_GLYPH: Record<string, string> = { vow_blood_pact: 'blood', vow_fuse: 'area', vow_bastion: 'shield', vow_steady_hand: 'power', vow_banked_ember: 'fire' };
function iconOf(e: Entry): string | undefined {
  const own = talentIcon(e.id);
  if (own) return own;
  if (e.nodeKind === 'vow') return glyphIcon(VOW_GLYPH[e.id] ?? 'boss');
  return glyphIcon(MOD_GLYPH[e.mods[0]?.stat ?? ''] ?? SUB_GLYPH[e.sub ?? 'root'] ?? 'power');
}

/** O texto de um motivo do worker (`{ key, params }`), com os ids de talento trocados pelos nomes. */
function reasonText(r: { key: string; params: Record<string, string | number> } | null | undefined): string | null {
  if (!r) return null;
  const p = { ...r.params };
  if (typeof p.node === 'string') p.node = names.entry(p.node);
  if (typeof p.branch === 'string') p.branch = t(`tree.branch.${p.branch}`);
  if (typeof p.ids === 'string') {
    const list = p.ids.split(',').filter(Boolean).map((id) => names.entry(id));
    p.name = list[0] ?? '';
    p.names = list.join(` ${t('tal.or')} `);
  }
  return r.key === 'err.noPoints' ? t('tal.noPoints') : t(r.key, p);
}

export function TalentsScreen({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const { sfx } = useRuntime();
  const tree = state.tree;
  const [hover, setHover] = useState<Hover | null>(null);
  const [pinned, setPinned] = useState<{ id: string; at: DOMRect } | null>(null);
  const [vow, setVow] = useState<string | null>(null);
  const [view, setView] = useState<'tree' | 'ai'>('tree');
  const [branch, setBranch] = useState<Branch>('blood');
  const [fit, setFit] = useState<{ single: boolean; k: number }>({ single: false, k: 1 });
  const [shake, setShake] = useState<{ id: string; n: number } | null>(null);
  const [flash, setFlash] = useState<{ id: string; cls: 'recebe' | 'sai'; n: number } | null>(null);
  const palco = useRef<HTMLDivElement | null>(null);

  // Um ramo por vez no celular em pé e no toque (README do esqueleto); a mesa encolhe para caber, nunca cresce.
  useLayoutEffect(() => {
    const el = palco.current;
    if (!el) return;
    const measure = () => {
      const single = document.documentElement.classList.contains('retrato') || isTouch();
      const m = single ? MESA_UM : MESA;
      const r = el.getBoundingClientRect();
      const byW = (r.width - 8) / m.w;
      const k = Math.max(0.3, Math.min(1, single ? byW : Math.min(byW, (r.height - 8) / m.h)));
      setFit((f) => (f.single === single && Math.abs(f.k - k) < 0.002 ? f : { single, k }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [view]);
  useEffect(() => { setHover(null); setPinned(null); }, [branch, fit.single]);
  // a confirmação do Voto (o Esc fecha só ela pela pilha do kit): o foco vai para "Voltar" e volta ao Voto ao fechar
  useEffect(() => {
    if (!vow) return;
    const back = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const raf = requestAnimationFrame(() => document.querySelector<HTMLElement>('.modal .modal-actions button')?.focus());
    return () => { cancelAnimationFrame(raf); if (back?.isConnected) back.focus(); };
  }, [vow]);

  if (!tree || !state.stats) return null;
  const s = state.stats;
  const nodes = tree.entries.filter((e) => !e.isSkill && e.branch && e.pos);
  const byId = new Map(nodes.map((e) => [e.id, e]));
  const points = tree.talentPoints;
  const touch = !canHover();
  const warnFor = (id: string) => tree.vowWarnings.filter((w) => w.vow === id && !w.bought);
  /** Nós que um Voto feito apaga (crítico com a Mão Firme, gatilho de abate com a Pira Adormecida). */
  const voided = new Set(tree.vowWarnings.filter((w) => w.bought).flatMap((w) => w.ids.map((x) => x.replace(/^node:/, ''))));

  const nope = (id: string) => setShake((x) => ({ id, n: (x?.n ?? 0) + 1 }));
  const lit = (id: string, cls: 'recebe' | 'sai') => setFlash((x) => ({ id, cls, n: (x?.n ?? 0) + 1 }));
  const buy = async (e: Entry) => {
    if ((await act({ type: 'allocNode', nodeId: e.id })).ok) { lit(e.id, 'recebe'); sfx?.play(e.nodeKind === 'small' ? 'material' : 'unlock'); }
  };
  const refund = async (e: Entry) => {
    if (!e.canRefund) { nope(`minus:${e.id}`); return; }
    if ((await act({ type: 'refundTalent', nodeId: e.id })).ok) {
      lit(e.id, 'sai');
      sfx?.play('material');
      if (e.rank <= 1) setHover((h) => (h && h.kind === 'minus' && h.id === e.id ? null : h));
    }
  };
  /** Clique no nó: põe 1 ponto (o Voto abre a confirmação); sem poder, sacode (a carta já diz o motivo). */
  const press = (e: Entry) => {
    if (!e.available) { nope(e.id); return; }
    setPinned(null);
    if (e.nodeKind === 'vow') { setHover(null); setVow(e.id); return; }
    void buy(e);
  };
  const reset = () => {
    setHover(null);
    const price = tree.freeReset ? t('attr.reset.free.long') : t('attr.reset.cost.long', { v: fmt(tree.resetCost) });
    askConfirm(t('tal.reset.confirm', { n: tree.talentSpent, price }), () => void act({ type: 'resetTree', part: 'talents' }).then((r) => { if (r.ok) sfx?.play('material'); }));
  };
  const enter = (h: Hover) => { if (canHover()) setHover(h); };
  const tip = (make: (at: DOMRect) => Hover) => ({
    onMouseEnter: (ev: Event) => enter(make(anchorOf(ev.currentTarget as Element))),
    onFocus: (ev: Event) => enter(make(anchorOf(ev.currentTarget as Element))),
    onMouseLeave: () => setHover(null), onBlur: () => setHover(null),
  });

  // ─────────────── cartas ───────────────
  const nodeCard = (e: Entry, withActions: boolean): Card => {
    const b = e.branch as Branch;
    const isVow = e.nodeKind === 'vow';
    const lines: Line[] = [];
    if (isVow) {
      const vp = paramText(e.vowParams ?? {});
      lines.push({ text: t('tal.gain', { v: t(`vow.${e.id}.gain`, vp) }), cls: 'ganho' });
      for (const g of e.trigs ?? []) lines.push({ text: t(`trig.${g.id}`, numParams(g.params)), cls: 'ganho' });
      if (e.mods.length) lines.push({ text: t('tal.also', { v: attrHintText(e.mods) }), cls: 'ganho' });
      lines.push({ text: t('tal.weak', { v: t(`vow.${e.id}.weak`, vp) }), cls: 'falta' });
      for (const w of warnFor(e.id)) lines.push({ text: warnText(w), cls: 'falta' });
    } else {
      if (e.mods.length) lines.push({ text: t(e.max > 1 ? 'tree.perPoint' : 'tree.effect', { v: attrHintText(e.mods) }) });
      for (const g of e.trigs ?? []) lines.push({ text: t(`trig.${g.id}`, numParams(g.params)) });
      if (voided.has(e.id) && e.rank > 0) lines.push({ text: t('tal.warn.off'), cls: 'falta' });
    }
    // `available`: dá para pôr 1 ponto agora (o nó aceso também, até o máximo); senão o motivo do worker
    const why = !e.available && e.rank < e.max ? reasonText(e.lock) : null;
    if (why) lines.push({ text: why, cls: 'falta' });
    if (e.rank >= e.max && !isVow) lines.push({ text: t('tal.maxed'), cls: 'nota' });
    if (!touch && e.available) lines.push({ text: t(isVow ? 'tal.clickVow' : 'tal.clickBuy'), cls: 'nota' });
    if (!touch && e.rank > 0) lines.push({ text: t('tal.refundHint'), cls: 'nota' });
    if (touch && e.rank > 0 && !e.canRefund) lines.push({ text: reasonText(e.refundLock) ?? '', cls: 'falta' });
    const sub = t(`tree.sub.${e.sub ?? 'root'}`);
    const base = isVow ? t(e.rank > 0 ? 'tal.node.vowDone' : 'tal.node.vow', { branch: t(`tree.branch.${b}`) })
      : t(e.nodeKind === 'notable' ? 'tal.node.notable' : 'tal.node.small', { branch: t(`tree.branch.${b}`), sub, r: e.rank, max: e.max });
    const actions = withActions && (e.available || e.rank > 0) ? (
      <>
        {e.available ? <ActionButton onClick={() => press(e)}>{t(isVow ? 'tal.act.vow' : 'tal.act.add')}</ActionButton> : null}
        {e.rank > 0 ? <ActionButton disabled={!e.canRefund} onClick={() => void refund(e)}>{t('tal.act.remove')}</ActionButton> : null}
      </>
    ) : undefined;
    return { color: isVow ? GOLD : COLOR[b], title: names.entry(e.id), base, lines, preview: e.buyPreview ?? null, actions };
  };
  const cardOf = (h: Hover): Card | null => {
    if (h.kind === 'reset') return { color: '#c4894a', title: t('attr.reset'), base: tree.freeReset ? t('attr.reset.free') : t('attr.reset.cost', { v: fmt(tree.resetCost) }), lines: [{ text: t(isTouch() ? 'tal.reset.help.touch' : 'tal.reset.help') }], preview: null };
    if (h.kind === 'ring') {
      const bp = tree.branches.find((x) => x.id === h.b);
      const need = tree.tiers[h.i] ?? 0;
      const have = bp?.spent ?? 0;
      return { color: COLOR[h.b], title: t('tal.ring.title', { i: h.i }), base: t('tal.ring.base', { branch: t(`tree.branch.${h.b}`), need }), preview: null,
        lines: [{ text: t('tal.ring.have', { n: have }) }, have >= need ? { text: t('tal.ring.open'), cls: 'ganho' } : { text: t('tal.ring.missing', { n: need - have }), cls: 'falta' },
          ...(h.i === tree.tiers.length - 1 ? [{ text: t('tal.ring.vows'), cls: 'nota' as const }] : [])] };
    }
    const e = byId.get(h.id);
    if (!e) return null;
    if (h.kind === 'node') return nodeCard(e, false);
    const why = reasonText(e.refundLock);
    return { color: why ? '#ff7a6a' : '#c4894a', title: t('tal.refund.title', { name: names.entry(e.id) }), base: t('tal.refund.base'), preview: e.refundPreview ?? null,
      lines: why ? [{ text: why, cls: 'falta' }] : [{ text: t('tal.refund.ok') }, ...(e.nodeKind === 'vow' ? [{ text: t('tal.refund.vow'), cls: 'ganho' as const }] : [])] };
  };
  const pinnedEntry = pinned ? byId.get(pinned.id) ?? null : null;
  const card = pinnedEntry && pinned ? { ...nodeCard(pinnedEntry, true), at: pinned.at } : hover ? (() => { const c = cardOf(hover); return c ? { ...c, at: hover.at } : null; })() : null;
  const preview = card?.preview ?? null;

  const vowEntry = vow ? byId.get(vow) ?? null : null;
  const shown = fit.single ? [branch] : BRANCHES;
  const mesa = fit.single ? MESA_UM : MESA;

  return (
    <div class={`tal ${fit.single ? 'um-ramo' : ''}`}>
      <div class="tal-topo">
        <div class={`poco ${points > 0 ? 'tem' : ''}`}>
          <span class="brasas" aria-hidden="true">{Array.from({ length: Math.min(points, 5) }, (_, i) => <img key={i} src={emberUrl} alt="" {...dims(emberUrl)} />)}</span>
          <span class={`conta ${points === 0 ? 'zero' : ''}`} aria-live="polite">
            {t('tal.pocket', { points: points === 0 ? t('attr.points0') : points === 1 ? t('attr.points1') : t('attr.points', { n: points }) })}
            <small>{t('tal.pocket.spent', { n: tree.talentSpent })}</small>
          </span>
          <ActionButton disabled={tree.talentSpent <= 0} onClick={reset} {...tip((at) => ({ kind: 'reset', at }))}>
            {glyphIcon('time') ? <img src={glyphIcon('time')} alt="" {...dims(glyphIcon('time'))} /> : null}
            {t('act.redistribute', { price: tree.freeReset ? t('attr.reset.free') : t('attr.reset.cost', { v: fmt(tree.resetCost) }) })}
          </ActionButton>
        </div>
        <p class="tal-dica">{t(touch ? 'tal.hint.touch' : 'tal.hint')}</p>
        <Button small onClick={() => { setHover(null); setPinned(null); setView(view === 'tree' ? 'ai' : 'tree'); }}>{t(view === 'tree' ? 'tal.ai' : 'tal.backToTree')}</Button>
      </div>

      {view === 'ai' ? <div class="tal-ia"><AiPanel state={state} /></div> : (
        <>
          {fit.single ? (
            <div class="tal-abas" role="tablist" aria-label={t('tal.branches')}>
              {BRANCHES.map((b, i) => (
                <button key={b} type="button" role="tab" aria-selected={branch === b} tabIndex={branch === b ? 0 : -1} class={branch === b ? 'on' : ''}
                  style={{ '--cor': COLOR[b] }} onClick={() => setBranch(b)}
                  onKeyDown={(e) => {
                    const next = rovingIndex(e.key, i, BRANCHES.length);
                    const to = next === null ? undefined : BRANCHES[next];
                    if (next === null || !to) return;
                    e.preventDefault();
                    setBranch(to);
                    focusSibling(e.currentTarget, next);
                  }}>
                  {t(`tree.branch.${b}`)}
                </button>
              ))}
            </div>
          ) : null}
          <div class="tal-palco" ref={palco}>
            <div class="tal-caixa" style={{ width: `${mesa.w * fit.k}px`, height: `${mesa.h * fit.k}px` }}>
              <div class="tal-mesa" style={{ width: `${mesa.w}px`, height: `${mesa.h}px`, transform: fit.k < 1 ? `scale(${fit.k})` : undefined }}>
                <Lines nodes={nodes} shown={shown} single={fit.single} mesa={mesa} />
                {shown.map((b) => (
                  <BranchView key={b} b={b} tree={tree} nodes={nodes.filter((e) => e.branch === b)} single={fit.single} points={points}
                    voided={voided} warnFor={warnFor} shake={shake} flash={flash} selected={pinned?.id ?? null} tip={tip}
                    described={pinned ? `node:${pinned.id}` : hover && (hover.kind === 'node' || hover.kind === 'minus') ? `${hover.kind}:${hover.id}` : null}
                    onPress={(e, el) => {
                      if (touch) { setPinned((p) => (p?.id === e.id ? null : { id: e.id, at: el.getBoundingClientRect() })); return; }
                      press(e);
                    }}
                    onRefund={(e, el) => {
                      if (e.canRefund) { void refund(e); return; }
                      nope(`minus:${e.id}`);
                      if (canHover()) setHover({ kind: 'minus', id: e.id, at: anchorOf(el) });
                      else setPinned({ id: e.id, at: anchorOf(el) });
                    }} />
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      <section class="numeros" aria-label={t('tal.numbers')}>
        <Numero k="dano" icon={skillIcon('cleave')} label={t('equip.dps')} value={Math.round(s.dps)} delta={preview?.dps ?? 0} />
        <Numero k="vida" icon={glyphIcon('blood')} label={t('equip.life')} value={Math.round(s.life)} delta={preview?.life ?? 0} />
        <Numero k="defesa" icon={itemIcon('tower_shield')} label={t('equip.defense')} value={s.ehp.total} delta={preview?.ehp ?? 0} hint={t('equip.defense.hint')} />
        <VowList tree={tree} />
      </section>

      <Sum tree={tree} />

      {card ? <TalentCard card={card} pinned={!!pinnedEntry} onClose={() => setPinned(null)} /> : null}
      {vowEntry ? (
        <Modal title={t('tal.vow.title', { name: names.entry(vowEntry.id) })} onClose={() => setVow(null)} actions={<>
          <Button onClick={() => setVow(null)}>{t('tal.vow.back')}</Button>
          <ActionButton onClick={() => { setVow(null); void buy(vowEntry); }}>{t('tal.act.vow')}</ActionButton>
        </>}>
          <ul class="tal-voto">
            {nodeCard(vowEntry, false).lines.filter((l) => l.cls !== 'nota').map((l, i) => <li key={i} class={l.cls ?? ''}>{l.text}</li>)}
            <li class="nota">{t('tal.vow.undo')}</li>
          </ul>
        </Modal>
      ) : null}
    </div>
  );
}

/** Texto do aviso de um Voto que se anula com a build (os números vêm do worker). */
function warnText(w: TreeView['vowWarnings'][number]): string {
  if (w.key === 'tree.warn.noCrit') return t('tal.warn.noCrit', { n: w.pts });
  if (w.key === 'tree.warn.bank') return t('tal.warn.bank', { n: w.ids.length });
  return t(w.key);
}

/** As linhas entre os nós (acesas quando os dois têm ponto; tracejadas no "basta um"). */
function Lines({ nodes, shown, single, mesa }: { nodes: Entry[]; shown: readonly Branch[]; single: boolean; mesa: { w: number; h: number } }) {
  const byId = new Map(nodes.map((e) => [e.id, e]));
  const out: ComponentChildren[] = [];
  for (const n of nodes) {
    const b = n.branch as Branch;
    if (!shown.includes(b)) continue;
    const to = nodeXY(b, n.pos!, single);
    const parents: [string, boolean][] = [...Object.keys(n.req ?? {}).map((id): [string, boolean] => [id, false]), ...(n.reqAny ?? []).map((id): [string, boolean] => [id, true])];
    for (const [id, any] of parents) {
      const p = byId.get(id);
      if (!p) continue;
      const from = nodeXY(b, p.pos!, single);
      out.push(<line key={`${id}-${n.id}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} class={`${p.rank > 0 && n.rank > 0 ? 'acesa' : ''} ${any ? 'ou' : ''}`} style={{ '--cor': COLOR[b] }} />);
    }
  }
  return <svg class="tal-linhas" viewBox={`0 0 ${mesa.w} ${mesa.h}`} aria-hidden="true">{out}</svg>;
}

type Tip = (make: (at: DOMRect) => Hover) => { onMouseEnter: (e: Event) => void; onFocus: (e: Event) => void; onMouseLeave: () => void; onBlur: () => void };

/** Um ramo: a faixa, os anéis, o nome com os pontos, os nós e o "−" dos comprados. */
function BranchView(p: {
  b: Branch; tree: TreeView; nodes: Entry[]; single: boolean; points: number; voided: Set<string>; warnFor: (id: string) => TreeView['vowWarnings'];
  shake: { id: string; n: number } | null; flash: { id: string; cls: string; n: number } | null; selected: string | null; tip: Tip;
  /** Quem a carta aberta descreve (`node:id` ou `minus:id`), para o leitor de tela ler o efeito junto do nome. */
  described: string | null;
  onPress: (e: Entry, el: HTMLElement) => void; onRefund: (e: Entry, el: HTMLElement) => void;
}) {
  const { b, tree } = p;
  const band = bandOf(b, p.single);
  const bp = tree.branches.find((x) => x.id === b);
  const spent = bp?.spent ?? 0;
  const lines = ringLines(p.nodes.map((e) => ({ tier: e.tier, pos: e.pos! })), tree.tiers.length);
  const last = tree.tiers.length - 1;
  const next = !bp || bp.nextRing === null ? t('tal.branch.done') : bp.nextRing === last ? t('tal.branch.nextVow', { n: bp.need }) : t('tal.branch.nextRing', { i: bp.nextRing, n: bp.need });
  const status = `${spent === 1 ? t('tal.branch.points1') : t('tal.branch.points', { n: spent })} · ${next}`;
  // ordem do teclado: das raízes para o Voto, da esquerda para a direita
  const order = p.nodes.toSorted((x, y) => x.pos![1] - y.pos![1] || x.pos![0] - y.pos![0]);
  return (
    <section class={`tal-ramo ramo-${b}`} style={{ '--cor': COLOR[b] }} aria-label={`${t(`tree.branch.${b}`)}: ${status}`}>
      <div class="faixa-ramo" aria-hidden="true" style={{ left: `${band.left}px`, width: `${band.width}px` }} />
      {lines.map((y, i) => (y === null ? null : (
        <div key={i} class={`anel ${spent >= (tree.tiers[i] ?? 0) ? 'aberto' : ''}`} style={{ left: `${band.left}px`, width: `${band.width}px`, top: `${y}px` }}>
          <span aria-hidden="true" {...p.tip((at) => ({ kind: 'ring', b, i, at }))}>{tree.tiers[i]}</span>
        </div>
      )))}
      <div class="nome-ramo" style={{ left: `${band.center}px` }}>
        <b>{t(`tree.branch.${b}`)}</b>
        <small>{status}</small>
      </div>
      {order.map((e) => {
        const at = nodeXY(b, e.pos!, p.single);
        const kind = e.nodeKind ?? 'small';
        const isVow = kind === 'vow';
        const warned = isVow && p.warnFor(e.id).length > 0;
        const off = p.voided.has(e.id) && e.rank > 0;
        const cls = ['tal-no', kind === 'notable' ? 'notavel' : '', isVow ? 'voto' : '', e.rank > 0 ? 'aceso' : '', e.rank >= e.max ? 'cheio' : '',
          e.available ? 'livre' : '', e.rank === 0 && !e.available && e.lock?.key === 'tree.lock.ring' ? 'trancado' : e.rank === 0 && e.lock?.key.startsWith('tree.lock.req') ? 'semreq' : '',
          warned || off ? 'anula' : '', p.selected === e.id ? 'foco' : '',
          p.shake?.id === e.id ? `nega b${p.shake.n % 2}` : '', p.flash?.id === e.id ? `${p.flash.cls} b${p.flash.n % 2}` : ''].filter(Boolean).join(' ');
        const state = isVow ? t(e.rank > 0 ? 'tal.aria.vowDone' : 'tal.aria.vow') : t(kind === 'notable' ? 'tal.aria.notable' : 'tal.aria.rank', { r: e.rank, max: e.max });
        const label = `${t('tal.aria.node', { name: names.entry(e.id), state })}${e.available ? `. ${t('tal.aria.buy')}` : ''}`;
        const r = radiusOf(kind);
        const why = reasonText(e.refundLock);
        const icon = iconOf(e);
        return (
          <span key={e.id}>
            <button type="button" class={cls} data-no={e.id} aria-label={label} aria-disabled={!e.available}
              aria-describedby={p.described === `node:${e.id}` ? 'carta-talento' : undefined}
              style={{ left: `${at.x}px`, top: `${at.y}px` }}
              onClick={(ev) => p.onPress(e, ev.currentTarget)}
              onContextMenu={(ev) => { ev.preventDefault(); if (e.rank > 0) p.onRefund(e, ev.currentTarget); }}
              onKeyDown={(ev) => { if (e.rank > 0 && (ev.key === 'Delete' || ev.key === 'Backspace')) { ev.preventDefault(); p.onRefund(e, ev.currentTarget); } }}
              {...p.tip((rect) => ({ kind: 'node', id: e.id, at: rect }))}>
              {icon ? <img src={icon} alt="" {...dims(icon)} /> : null}
              {isVow ? null : <b class="num" aria-hidden="true">{e.rank}/{e.max}</b>}
            </button>
            {e.rank > 0 ? (
              <button type="button" class={`tal-tira ${e.canRefund ? '' : 'nao'} ${p.shake?.id === `minus:${e.id}` ? `nega b${p.shake.n % 2}` : ''}`}
                style={{ left: `${at.x + r * 0.72}px`, top: `${at.y - r * 0.72}px` }}
                aria-label={why ? t('tal.refund.labelNo', { name: names.entry(e.id), why }) : t('tal.refund.label', { name: names.entry(e.id) })}
                aria-describedby={p.described === `minus:${e.id}` ? 'carta-talento' : undefined}
                onClick={(ev) => p.onRefund(e, ev.currentTarget)}
                {...p.tip((rect) => ({ kind: 'minus', id: e.id, at: rect }))}>−</button>
            ) : null}
          </span>
        );
      })}
    </section>
  );
}

/** Os Votos feitos, com a fraqueza de cada um sempre à vista; sem nenhum, quanto falta no ramo mais perto. */
function VowList({ tree }: { tree: TreeView }) {
  const vows = tree.taken.vows;
  const near = tree.branches.toSorted((a, b) => a.vowIn - b.vowIn)[0];
  const entry = (id: string) => tree.entries.find((e) => e.id === id);
  return (
    <div class="tal-votos">
      <h3>{t('tal.vows')}</h3>
      {vows.length ? vows.map((id) => (
        <div key={id}>
          <p class="v">{names.entry(id)}</p>
          <p class="fraq">{t(`vow.${id}.weak`, paramText(entry(id)?.vowParams ?? {}))}</p>
        </div>
      )) : near ? (
        <p>{near.vowIn === 0 ? t('tal.vows.open', { branch: t(`tree.branch.${near.id}`) })
          : t('tal.vows.none', { ring: tree.tiers.at(-1) ?? 0, branch: t(`tree.branch.${near.id}`), n: near.vowIn })}</p>
      ) : null}
    </div>
  );
}

/** "A árvore dá": a soma por estatística (riscada quando um Voto apaga) e os notáveis e Votos comprados. */
function Sum({ tree }: { tree: TreeView }) {
  const exact = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',');
  const empty = tree.statTotals.length === 0 && tree.taken.notables.length === 0 && tree.taken.vows.length === 0;
  return (
    <section class="tal-soma" aria-label={t('tal.sum')}>
      <h3>{t('tal.sum')}</h3>
      <ul class="chips">
        {empty ? <li class="vazia">{t('tal.sum.none')}</li> : null}
        {tree.statTotals.map((x) => (
          <li key={x.stat} class={`chip ${x.off ? 'off' : ''}`}>
            {t(`stat.${x.stat}`, { v: exact(x.v) })}
            {x.off ? <span class="so-leitor"> ({t('tal.sum.off')})</span> : null}
          </li>
        ))}
        {tree.taken.notables.map((id) => <li key={id} class="chip regra">◆ {names.entry(id)}</li>)}
        {tree.taken.vows.map((id) => <li key={id} class="chip voto">◆ {names.entry(id)}</li>)}
      </ul>
    </section>
  );
}

/** A carta (mesma pele da carta de Skills): título, base, linhas, prévia nas fichas quando presa, ações. */
function TalentCard({ card, pinned, onClose }: { card: Card & { at: DOMRect }; pinned: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const pos = place(card.at);
  // dentro da tela pela altura medida (a carta muda de tamanho conforme as linhas), antes de pintar; a cada desenho
  // volta à posição pedida e só então corrige, para uma correção antiga não ficar presa numa carta menor
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof innerHeight !== 'number') return;
    el.style.top = pos.top ?? 'auto';
    el.style.bottom = pos.bottom ?? 'auto';
    const r = el.getBoundingClientRect();
    if (r.height <= 0) return;
    if (r.bottom > innerHeight - 8 || r.top < 8) { el.style.top = `${Math.max(8, Math.min(r.top, innerHeight - 8 - r.height))}px`; el.style.bottom = 'auto'; }
  });
  const chip = (label: string, v: number) => <span class={v > 0 ? 'sobe' : v < 0 ? 'desce' : 'nada'}>{label} {v > 0 ? `+${fmt(v)}` : v < 0 ? `−${fmt(-v)}` : '—'}</span>;
  return (
    <div ref={ref} id="carta-talento" class={`carta tingida ${pinned ? 'presa' : ''}`} role={pinned ? 'dialog' : 'tooltip'} aria-label={card.title} style={{ '--cor': card.color, ...pos }}>
      <div class="faixa">
        <div class="carta-nome">{card.title}</div>
        {card.base ? <div class="carta-base">{card.base}</div> : null}
        {pinned ? <button type="button" class="fechar carta-fechar" aria-label={t('act.close')} onClick={onClose}>×</button> : null}
      </div>
      {card.lines.length ? <ul class="carta-afixos">{card.lines.filter((l) => l.text).map((l, i) => <li key={i} class={l.cls ?? ''}>{l.text}</li>)}</ul> : null}
      {pinned && card.preview ? <div class="comparar">{chip(t('equip.cmp.dps'), card.preview.dps)}{chip(t('equip.cmp.life'), card.preview.life)}{chip(t('equip.cmp.def'), card.preview.ehp)}</div> : null}
      {card.actions ? <div class="carta-acoes">{card.actions}</div> : null}
    </div>
  );
}

/** Onde a carta se apoia: o próprio alvo; o "−" junto com o nó dele, para a carta não cobrir o nó. */
function anchorOf(el: Element): DOMRect {
  const r = el.getBoundingClientRect();
  const node = el.classList.contains('tal-tira') ? el.previousElementSibling : null;
  if (!node) return r;
  const n = node.getBoundingClientRect();
  const left = Math.min(r.left, n.left);
  const top = Math.min(r.top, n.top);
  return new DOMRect(left, top, Math.max(r.right, n.right) - left, Math.max(r.bottom, n.bottom) - top);
}

/**
 * Carta ao lado do alvo, dentro da tela, sem cobrir os três números (para à esquerda deles) nem o próprio alvo. Na tela
 * estreita (celular), embaixo do alvo, ou em cima dele perto do pé da tela, como a carta de Skills.
 */
function place(b: DOMRect): { left: string; top?: string; bottom?: string } {
  const w = typeof innerWidth === 'number' ? innerWidth : 1440;
  const h = typeof innerHeight === 'number' ? innerHeight : 900;
  if (w < 700) {
    const left = Math.max(8, Math.min(b.left + b.width / 2 - CARD_W / 2, w - CARD_W - 8));
    return b.bottom + 8 + CARD_H <= h ? { left: `${left}px`, top: `${b.bottom + 8}px` } : { left: `${left}px`, bottom: `${Math.max(8, h - b.top + 8)}px` };
  }
  const nums = typeof document !== 'undefined' ? document.querySelector('.tal .numeros')?.getBoundingClientRect() : undefined;
  const limit = nums && nums.width > 0 && nums.left > w / 2 ? nums.left - 8 : w - 8;
  const right = b.right + 12;
  const left = right + CARD_W <= limit ? right : Math.max(8, Math.min(b.left - 12 - CARD_W, limit - CARD_W));
  // a altura de verdade só se sabe depois de desenhar: a TalentCard sobe a carta se passar do pé da tela
  return { left: `${left}px`, top: `${Math.max(8, Math.min(b.top, h - 8))}px` };
}
const CARD_W = 320;
/** Altura de uma carta comum, para não passar do pé da tela. */
const CARD_H = 240;
