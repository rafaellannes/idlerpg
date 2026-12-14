import { signal } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Command } from '../../bridge/protocol';
import type { BagMarkedView, ItemView, StateSnapshot } from '../../bridge/snapshots';
import type { EquipSlot } from '../../sim/state';
import { fmt, names, t, tn } from '../../i18n';
import { Button, Choice, ItemCarta, MaterialList, Modal, Num, Numero, useEscLayer } from '../kit';
import { itemSubtitle, itemTitle } from '../format';
import { isMarkKey, markKeyLabel } from '../hotkeys';
import { dims, LOCK_ICON, MARK_ICON, eventIcon, glyphIcon, itemIcon, matIcon, menuIcon, skillIcon } from '../icons';
import { ComparePanel } from './compare';
import { HeroSprite, heroScale } from '../heroSprite';
import { selectTab } from '../nav';
import { prefs } from '../prefs';
import { askConfirm, confirmRequest, useAct, useRuntime } from '../runtime';
import { isFresh, markSeen } from '../seen';
import { focusSibling, rovingIndex } from '../roving';
import { canHover, isTouch } from '../touch';

/**
 * Equipamento (Tela do Herói), no desenho do esqueleto aprovado (docs/auditoria/2026-12-10-ui/prototipo-equipamento):
 * a heroína grande no centro com os 10 espaços em volta do corpo (silhueta da peça no espaço vazio), os três números
 * grandes à direita (Dano, Vida e Defesa, com a prévia pronta do worker em `cmp.delta`), a bolsa embaixo com o brilho
 * da raridade e a marca de "melhor" (seta verde) ou de "parece melhor, mas piora a build" (gema de alerta), e a fornalha
 * e o ouro para soltar peças. Ação direta: arrastar até a heroína ou até o espaço, dois cliques, botão direito; Enter e
 * Delete no teclado. A peça da bolsa abre a comparação lado a lado com a vestida (`ComparePanel`): passar o mouse abre,
 * clicar fixa com as ações, Esc fecha; em pé e no toque é uma folha embaixo. A peça vestida e a do baú abrem a carta.
 *
 * Modo Marcar (esqueleto aprovado: docs/auditoria/2026-12-10-ui/prototipo-marcar): botão "Marcar" ou tecla X; no toque,
 * segurar uma peça meio segundo parado entra no modo já com ela marcada (mexer o dedo antes continua sendo o arrasto).
 * Marcando, o clique marca e desmarca; a marca, o ouro, a Cinza e as peças de risco vêm prontos do worker (`bagMarked`).
 */

/** Espaços em volta do corpo, em % da caixa do boneco (600 × 560 no esqueleto); a ordem é a do Tab. */
const SLOTS: { slot: EquipSlot; x: number; y: number; tall?: boolean; sil: string }[] = [
  { slot: 'helm', x: 262, y: 0, sil: 'iron_helm' },
  { slot: 'weapon', x: 40, y: 92, tall: true, sil: 'short_sword' },
  { slot: 'chest', x: 40, y: 244, sil: 'chainmail' },
  { slot: 'gloves', x: 40, y: 340, sil: 'leather_gloves' },
  { slot: 'shield', x: 484, y: 92, tall: true, sil: 'tower_shield' },
  { slot: 'amulet', x: 484, y: 244, sil: 'bone_amulet' },
  { slot: 'belt', x: 484, y: 340, sil: 'leather_belt' },
  { slot: 'ring1', x: 150, y: 470, sil: 'iron_ring' },
  { slot: 'boots', x: 262, y: 470, sil: 'leather_boots' },
  { slot: 'ring2', x: 374, y: 470, sil: 'iron_ring' },
];
const BOX_W = 600;
const BOX_H = 560;

type View = 'bag' | 'chest' | 'trash' | 'materials';
const VIEWS: View[] = ['bag', 'chest', 'trash', 'materials'];
type Rarity = 'all' | '0' | '1' | '2' | '3';
const RARITIES: Rarity[] = ['all', '0', '1', '2', '3'];
const SHAPE: Record<Rarity, string> = { all: '✦', '0': '■', '1': '◆', '2': '★', '3': '⬟' };

/** Em que espaços do boneco cabe cada tipo de peça (anel nos dois). */
function fits(slot: ItemView['slot'], target: EquipSlot): boolean {
  return slot === 'ring' ? target === 'ring1' || target === 'ring2' : slot === target;
}

/** O que se arrasta: a peça, o tipo dela e de onde vem (null = bolsa). */
export interface DragPayload { id: string; slot: ItemView['slot']; from: EquipSlot | 'chest' | null }

/** Soltar uma peça num lugar → o comando (ou nada). Lugares: hero, slot:<espaço>, forja, ouro, bau, bag. */
export function dropCommand(target: string, p: DragPayload, chestTab: number): Command | null {
  if (p.from === 'chest') return target === 'bag' ? { type: 'fromChest', itemId: p.id } : null;
  if (p.from) return target === 'bag' ? { type: 'unequip', slot: p.from } : null;
  if (target === 'hero') return { type: 'equip', itemId: p.id };
  if (target.startsWith('slot:')) {
    const slot = target.slice(5) as EquipSlot;
    return fits(p.slot, slot) ? { type: 'equip', itemId: p.id, slot } : null;
  }
  if (target === 'forja') return { type: 'disenchant', itemId: p.id };
  if (target === 'ouro') return { type: 'sell', itemId: p.id };
  if (target === 'bau') return { type: 'toChest', itemId: p.id, tab: chestTab };
  return null;
}

/** A dica "arraste até a heroína" some depois do primeiro equipar da sessão. */
const equippedOnce = signal(false);

/** Segurar uma peça da bolsa parado por este tempo (ms) entra no modo Marcar (decisão do usuário, 2026-12-11). */
const MARK_HOLD_MS = 500;
type BatchAction = 'sell' | 'disenchant';

/** A peça sob o mouse (ou em foco, ou presa) e o retângulo dela na tela: a carta abre ao lado, sem cobri-la. */
interface Box { left: number; top: number; right: number; bottom: number }
interface Hover { item: ItemView; from: EquipSlot | 'chest' | null; at: Box }

export function EquipmentPanel({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const { sfx, client } = useRuntime();
  const [view, setView] = useState<View>('bag');
  const [rarity, setRarity] = useState<Rarity>('all');
  const [chestTab, setChestTab] = useState(0);
  const [hover, setHover] = useState<Hover | null>(null);
  const [pinned, setPinned] = useState<Hover | null>(null);
  /** A comparação foi fixada pelo teclado (o foco vai para "Equipar"), e o anel escolhido para a peça comparada. */
  const [pinKey, setPinKey] = useState(false);
  const [cmpPick, setCmpPick] = useState<{ id: string; slot: EquipSlot } | null>(null);
  /** O que o worker está comparando (`id|espaço`), para pedir só quando muda e fechar ao sair. */
  const cmpSent = useRef<string | null>(null);
  /** O foco volta para a peça ao fechar a comparação fixa: esse foco não reabre a prévia. */
  const quietFocus = useRef<string | null>(null);
  const [flash, setFlash] = useState<{ slot: EquipSlot | 'forja' | 'ouro'; n: number } | null>(null);
  const [ghost, setGhost] = useState<{ icon: string; x: number; y: number; target: string | null; payload: DragPayload } | null>(null);
  const boneco = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(4);
  /**
   * Arrasto em curso. No toque, segurar 350 ms só arma o arrasto (`armed`); ele começa quando o dedo anda. Segurar e
   * soltar sem andar é um toque lento e escolhe a peça: antes, o arrasto começava sozinho aos 350 ms e o toque lento
   * (de quem toca devagar, ou o do teste com a máquina carregada) não fazia nada.
   */
  const drag = useRef<{ payload: DragPayload; icon: string; x0: number; y0: number; started: boolean; touch: boolean; armed: boolean; timer: ReturnType<typeof setTimeout> | null; hold: ReturnType<typeof setTimeout> | null; held: () => void } | null>(null);
  const suppressClick = useRef(false);
  /** O último aperto foi de dedo: no toque, segurar abre o menu de contexto, que aqui não pode equipar. */
  const touchPress = useRef(false);
  /** Depois de equipar pelo teclado, o foco vai para o espaço (a peça sai da bolsa e o foco cairia no nada). */
  const focusSlot = useRef<EquipSlot | null>(null);
  const st = state.stats;
  // ─── modo Marcar: a marca mora no worker; aqui só o modo, o aviso da barra e a confirmação ───
  const [marking, setMarking] = useState(false);
  const [note, setNote] = useState<{ text: string; kind: 'feito' | 'nao' } | null>(null);
  const [ask, setAsk] = useState<BatchAction | null>(null);
  const [shake, setShake] = useState<{ id: string; n: number } | null>(null);
  const markingNow = useRef(false);
  markingNow.current = marking;
  const marked = new Set(state.bagMarked?.ids ?? []);
  const enterMarking = () => {
    if (markingNow.current) return;
    markingNow.current = true;
    setMarking(true); setRarity('all'); setPinned(null); setHover(null); setNote(null);
  };
  const exitMarking = () => {
    if (!markingNow.current) return;
    markingNow.current = false;
    setMarking(false); setNote(null); setAsk(null);
    void client.send({ type: 'bagMark', itemIds: [] });
  };
  /** Trocar de vista (bolsa, baú, lixeira, materiais) sai do modo Marcar, que só vale na bolsa. */
  const pickView = (v: View) => {
    if (v !== 'bag') exitMarking();
    setView(v);
  };
  const toggleMark = (it: ItemView) => {
    if (it.locked) {
      setShake((s) => ({ id: it.id, n: (s?.n ?? 0) + 1 }));
      setNote({ text: t('bag.locked', { name: itemTitle(it) }), kind: 'nao' });
      return;
    }
    setNote(null);
    void act({ type: 'bagMark', toggle: it.id });
  };
  useEscLayer(marking, exitMarking);
  // fechar a tela marcando desmarca tudo (a marca é da sessão, mas não pode sobrar para a próxima vez)
  useLayoutEffect(() => () => { if (markingNow.current) void client.send({ type: 'bagMark', itemIds: [] }); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (view !== 'bag' || ask || confirmRequest.peek()) return;
      const tag = (e.target as HTMLElement | null)?.tagName ?? '';
      if (!isMarkKey({ key: e.key, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, altKey: e.altKey, metaKey: e.metaKey, tag }, prefs.peek().singleKey)) return;
      e.preventDefault();
      if (markingNow.current) exitMarking(); else enterMarking();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [view, ask]);

  /**
   * Vender ou desmanchar o lote. Com peça de risco na prévia, abre a confirmação; `how` é a escolha dela ("só as outras"
   * ou todas). O aviso da barra usa a prévia que estava na tela (a do worker), não uma conta da UI.
   */
  const batch = async (action: BatchAction, how?: 'safe' | 'all') => {
    const prev = state.bagMarked;
    if (!prev) return;
    if (!how && prev.risky.length > 0) { setAsk(action); return; }
    setAsk(null);
    const lot = how === 'safe' ? prev.safe : { count: prev.ids.length, gold: prev.gold, ash: prev.ash };
    const cmd: Command = how === 'safe' ? { type: 'bagBatch', action, only: 'safe' } : how === 'all' ? { type: 'bagBatch', action, confirm: true } : { type: 'bagBatch', action };
    const r = await act(cmd);
    if (!r.ok) { if (r.needsConfirm) setAsk(action); return; }
    sfx?.play('material');
    setFlash((f) => ({ slot: action === 'sell' ? 'ouro' : 'forja', n: (f?.n ?? 0) + 1 }));
    setNote({ text: tn(`bag.done.${action}`, lot.count, { v: fmt(action === 'sell' ? lot.gold : lot.ash) }), kind: 'feito' });
  };

  useEffect(() => {
    const slot = focusSlot.current;
    if (!slot) return;
    focusSlot.current = null;
    if (document.activeElement === document.body || !document.activeElement?.isConnected) {
      document.querySelector<HTMLElement>(`.espaco[data-slot="${slot}"]`)?.focus();
    }
  }, [state.rev]);

  // A heroína ocupa ~64% da altura do boneco, em escala inteira (pixel nítido).
  useEffect(() => {
    const el = boneco.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setScale(heroScale(el.getBoundingClientRect().height)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const byId = new Map<string, { item: ItemView; from: EquipSlot | 'chest' | null }>();
  for (const it of state.inventory) byId.set(it.id, { item: it, from: null });
  for (const [s, it] of Object.entries(state.equipment)) if (it) byId.set(it.id, { item: it, from: s as EquipSlot });
  for (const it of state.chest.flat()) byId.set(it.id, { item: it, from: 'chest' });
  // a carta presa acompanha o item quando o estado muda (travar, temperar...) e some quando o item sai
  const pin = pinned ? byId.get(pinned.item.id) : undefined;
  const pinShown = pin && pinned ? { ...pinned, item: pin.item, from: pin.from } : null;

  /** Manda o comando; se der certo, o retorno de equipar (som, brilho no espaço e na heroína) ou de queimar/vender. */
  const run = async (cmd: Command, byKey = false): Promise<void> => {
    const r = await act(cmd);
    if (!r.ok) return;
    setHover(null);
    if (cmd.type === 'equip') {
      const slot = cmd.slot ?? state.inventory.find((i) => i.id === cmd.itemId)?.cmp?.slot;
      sfx?.play('unlock');
      equippedOnce.value = true;
      if (slot) setFlash((f) => ({ slot, n: (f?.n ?? 0) + 1 }));
      if (slot && byKey) focusSlot.current = slot;
    } else if (cmd.type === 'disenchant' || cmd.type === 'sell') {
      sfx?.play('material');
      setFlash((f) => ({ slot: cmd.type === 'sell' ? 'ouro' : 'forja', n: (f?.n ?? 0) + 1 }));
    }
    if (cmd.type !== 'lock') setPinned(null);
  };

  // ─── arrastar (ponteiro: mouse e toque; no toque, segurar antes de arrastar para a bolsa continuar rolando) ───
  const targetAt = (x: number, y: number): string | null => {
    const el = document.elementFromPoint(x, y);
    return el instanceof Element ? el.closest<HTMLElement>('[data-drop]')?.dataset.drop ?? null : null;
  };
  const begin = (x: number, y: number) => {
    const d = drag.current;
    if (!d) return;
    d.started = true;
    if (d.hold) clearTimeout(d.hold);
    setHover(null);
    setGhost({ icon: d.icon, x, y, target: targetAt(x, y), payload: d.payload });
  };
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const far = Math.hypot(e.clientX - d.x0, e.clientY - d.y0);
      if (!d.started) {
        // no toque, andar antes de armar é rolar a bolsa; depois de armar, é arrastar
        if (d.touch && !d.armed) { if (far > 8) { stopTimers(d); drag.current = null; } return; }
        if (far > 6) begin(e.clientX, e.clientY);
        return;
      }
      setGhost((g) => (g ? { ...g, x: e.clientX, y: e.clientY, target: targetAt(e.clientX, e.clientY) } : g));
    };
    const up = (e: PointerEvent) => {
      const d = drag.current;
      drag.current = null;
      if (!d) return;
      stopTimers(d);
      if (!d.started) {
        // toque lento (segurou e soltou sem andar): escolhe a peça aqui, porque depois de segurar o navegador nem
        // sempre manda o clique. Quando manda, ele cai sob o dedo, que agora pode estar na carta recém-aberta (no ×
        // ou num ícone de ação: equipava a peça sem querer); por isso o próximo clique é engolido em qualquer lugar
        if (d.touch && d.armed) {
          swallowNextClick(600);
          d.held();
        }
        return;
      }
      suppressClick.current = true;
      setTimeout(() => { suppressClick.current = false; }, 0);
      setGhost(null);
      const target = targetAt(e.clientX, e.clientY);
      const cmd = target ? dropCommand(target, d.payload, chestTab) : null;
      if (cmd) void run(cmd);
    };
    const cancel = () => { if (drag.current) stopTimers(drag.current); drag.current = null; setGhost(null); };
    // com o arrasto do toque começado, a página não rola
    const touchMove = (e: TouchEvent) => { if (drag.current?.started) e.preventDefault(); };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', cancel);
    addEventListener('touchmove', touchMove, { passive: false });
    return () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel);
      removeEventListener('touchmove', touchMove);
    };
  }, [chestTab, state.rev]);

  const startDrag = (e: PointerEvent, item: ItemView, from: EquipSlot | 'chest' | null) => {
    touchPress.current = e.pointerType === 'touch';
    if (e.button !== 0 || markingNow.current) return; // marcando, nada se arrasta: o toque marca
    const touch = e.pointerType === 'touch';
    const el = e.currentTarget instanceof Element ? e.currentTarget : null;
    const held = () => { markSeen(item.id); if (el) setPinned((cur) => (cur?.item.id === item.id ? null : { item, from, at: boxOf(el) })); };
    const d = { payload: { id: item.id, slot: item.slot, from }, icon: itemIcon(item.baseId) ?? '', x0: e.clientX, y0: e.clientY, started: false, touch, armed: false,
      timer: null as ReturnType<typeof setTimeout> | null, hold: null as ReturnType<typeof setTimeout> | null, held };
    if (touch) d.timer = setTimeout(() => { d.armed = true; }, 350);
    // segurar parado meio segundo numa peça da bolsa entra no modo Marcar com ela marcada; o clique atrasado do toque é
    // engolido (senão desmarcava na hora)
    if (touch && from === null) {
      d.hold = setTimeout(() => {
        if (drag.current !== d || d.started) return;
        stopTimers(d);
        drag.current = null;
        swallowNextClick(600);
        enterMarking();
        toggleMark(item);
      }, MARK_HOLD_MS);
    }
    drag.current = d;
  };

  // ─── carta do item: segue o mouse; com o teclado, abre ao lado da peça em foco ───
  const show = (item: ItemView, from: EquipSlot | 'chest' | null, el: Element) => {
    markSeen(item.id);
    if (quietFocus.current === item.id) { quietFocus.current = null; return; }
    if (!canHover()) return;
    if (!drag.current?.started) setHover({ item, from, at: boxOf(el) });
  };
  const toggle = (item: ItemView, from: EquipSlot | 'chest' | null, el: Element, byKey = false) => {
    if (suppressClick.current) return;
    markSeen(item.id);
    setPinKey(byKey);
    setPinned((cur) => (cur?.item.id === item.id ? null : { item, from, at: boxOf(el) }));
  };

  // ─── comparação lado a lado (peça da bolsa): o worker faz a conta a pedido (`compareItem`); a tela só desenha ───
  // Marcando, a peça da bolsa mostra a carta pequena (o clique marca, e o painel grande piscaria a cada peça).
  const cmpOn = !marking;
  const sheet = !canHover();
  const pinBag = cmpOn && pinShown?.from === null ? pinShown.item.id : null;
  const hoverBag = cmpOn && !pinShown && !ghost && hover?.from === null ? hover.item.id : null;
  const cmpId = pinBag ?? hoverBag;
  const cmpSlot = cmpPick && cmpPick.id === cmpId ? cmpPick.slot : null;
  // passando de peça em peça, a anterior fica até a nova chegar (um quadro), para o painel não piscar; fixa, só a dela
  const cv = cmpId && state.compare && (state.compare.itemId === cmpId || !pinBag) ? state.compare : null;
  useEffect(() => {
    const key = cmpId ? `${cmpId}|${cmpSlot ?? ''}` : null;
    if (key === cmpSent.current) return undefined;
    if (!cmpId) {
      // sair de uma peça para a vizinha não fecha e reabre no worker: o pedido de fechar espera um instante
      const timer = setTimeout(() => { cmpSent.current = null; void client.send({ type: 'compareItem', itemId: null }); }, 150);
      return () => clearTimeout(timer);
    }
    cmpSent.current = key;
    void client.send(cmpSlot ? { type: 'compareItem', itemId: cmpId, slot: cmpSlot } : { type: 'compareItem', itemId: cmpId });
    return undefined;
  }, [cmpId, cmpSlot]);
  useLayoutEffect(() => () => { if (cmpSent.current) void client.send({ type: 'compareItem', itemId: null }); }, []);
  const closeCmp = () => {
    const id = pinBag;
    setPinned(null);
    setHover(null);
    // fixa e com o foco dentro dela (teclado, ou o × clicado): o foco volta para a peça, sem reabrir a prévia
    if (id && document.activeElement?.closest('#cmp-painel')) {
      quietFocus.current = id;
      document.querySelector<HTMLElement>(`.bolsa-grade .item[data-item="${id}"]`)?.focus({ preventScroll: true });
      quietFocus.current = null;
    }
  };
  useEscLayer(!!cv, closeCmp);
  // fixa no computador: clicar fora (nem no painel nem numa peça da bolsa) fecha
  useEffect(() => {
    if (!pinBag || sheet) return undefined;
    const down = (e: PointerEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      if (el?.closest('#cmp-painel, .bolsa-grade .item, .modal')) return;
      setPinned(null);
    };
    addEventListener('pointerdown', down, true);
    return () => removeEventListener('pointerdown', down, true);
  }, [pinBag, sheet]);

  // prévia dos três números: a peça da bolsa arrastada, sob o mouse (ou em foco) ou escolhida (no toque, a escolha é a prévia);
  // com a comparação aberta, o espaço escolhido nela (o anel I ou o II)
  const previewId = ghost?.payload.from === null ? ghost.payload.id : hover?.from === null ? hover.item.id : pinShown?.from === null ? pinShown.item.id : null;
  const cmpView = cv && cv.itemId === previewId ? cv.slots.find((x) => x.slot === cv.slot) : undefined;
  const preview: { delta: { dps: number; life: number; ehp: number }; slot: EquipSlot } | null = cmpView
    ? { delta: cmpView.delta, slot: cmpView.slot }
    : previewId ? state.inventory.find((i) => i.id === previewId)?.cmp ?? null : null;
  const aim = preview?.slot ?? null;

  const bag = state.inventory.filter((i) => rarity === 'all' || String(i.rarity) === rarity);
  const full = state.inventory.length >= state.inventorySize;
  const touch = isTouch();

  return (
    <div class={`equip ${ghost ? 'arrastando' : ''} ${marking && view === 'bag' ? 'marcando' : ''}`}>
      <section class="palco" aria-label={t('equip.stage')}>
        <div class="boneco" ref={boneco}>
          <div class="plataforma" aria-hidden="true" />
          <div class={`heroi-grande ${flash && flash.slot !== 'forja' && flash.slot !== 'ouro' ? `brilho b${flash.n % 2}` : ''} ${ghost?.payload.from === null ? 'alvo-possivel' : ''} ${ghost?.target === 'hero' ? 'alvo' : ''}`}
            data-drop="hero" role="img" aria-label={t('equip.hero', { name: state.char?.name ?? '' })}>
            <HeroSprite scale={scale} />
          </div>
          {SLOTS.map((s) => {
            const it = state.equipment[s.slot];
            const icon = it ? itemIcon(it.baseId) : undefined;
            const cls = ['espaco', s.tall ? 'alto' : '', it ? `r${it.rarity}` : 'vazio', aim === s.slot ? 'mira' : '',
              ghost?.target === `slot:${s.slot}` ? 'alvo' : '', flash?.slot === s.slot ? `pisca b${flash.n % 2}` : ''].filter(Boolean).join(' ');
            return (
              <button key={s.slot} type="button" class={cls} data-slot={s.slot} data-drop={`slot:${s.slot}`}
                style={{ left: `${(s.x / BOX_W) * 100}%`, top: `${(s.y / BOX_H) * 100}%` }}
                aria-label={it ? `${t(`slot.${s.slot}`)}: ${itemTitle(it)} (${t(`rarity.${it.rarity}`)})` : t('equip.slotEmpty', { slot: t(`slot.${s.slot}`) })}
                aria-describedby={it && (hover?.item.id === it.id || pinShown?.item.id === it.id) ? 'carta-item' : undefined}
                onClick={(e) => { if (it) toggle(it, s.slot, e.currentTarget); }}
                onDblClick={() => { if (it) void run({ type: 'unequip', slot: s.slot }); }}
                onContextMenu={(e) => { e.preventDefault(); if (it && !touchPress.current) void run({ type: 'unequip', slot: s.slot }); }}
                onPointerDown={(e) => { if (it) startDrag(e, it, s.slot); }}
                onMouseEnter={(e) => { if (it) show(it, s.slot, e.currentTarget); }}
                onMouseLeave={() => setHover(null)}
                onFocus={(e) => { if (it) show(it, s.slot, e.currentTarget); }}
                onBlur={() => setHover(null)}>
                {icon ? <img class="peca" src={icon} alt="" {...dims(icon)} draggable={false} />
                  : <img class="silhueta" src={itemIcon(s.sil)} alt="" {...dims(itemIcon(s.sil))} draggable={false} />}
              </button>
            );
          })}
        </div>
      </section>

      {st ? (
        <section class="numeros" aria-label={t('equip.numbers')}>
          <Numero k="dano" icon={skillIcon('cleave')} label={t('equip.dps')} value={Math.round(st.dps)} delta={preview?.delta.dps ?? 0} />
          <Numero k="vida" icon={glyphIcon('blood')} label={t('equip.life')} value={Math.round(st.life)} delta={preview?.delta.life ?? 0} />
          <Numero k="defesa" icon={itemIcon('tower_shield')} label={t('equip.defense')} value={st.ehp.total} delta={preview?.delta.ehp ?? 0} hint={t('equip.defense.hint')} />
        </section>
      ) : null}

      <section class="bolsa" aria-label={t('equip.bag')} data-drop="bag">
        <div class="bolsa-topo">
          <div class="bolsa-vistas" role="tablist" aria-label={t('equip.views')}>
            {VIEWS.map((v, i) => (
              <button key={v} type="button" role="tab" aria-selected={view === v} tabIndex={view === v ? 0 : -1}
                class={`vista ${view === v ? 'on' : ''} ${v === 'chest' && ghost?.target === 'bau' ? 'alvo' : ''}`}
                data-drop={v === 'chest' ? 'bau' : undefined} onClick={() => pickView(v)}
                onKeyDown={(e) => {
                  const next = rovingIndex(e.key, i, VIEWS.length);
                  const to = next === null ? undefined : VIEWS[next];
                  if (next === null || !to) return;
                  e.preventDefault();
                  pickView(to);
                  focusSibling(e.currentTarget, next);
                }}>
                {v === 'bag' ? t('inv.bag', { n: state.inventory.length, max: state.inventorySize }) : t(`inv.tab.${v}`)}
              </button>
            ))}
          </div>
          {view === 'bag' && state.char && state.char.bagSold > 0 && full
            ? <span class="vendidos num" title={t('inv.bagSold.hint')}>{t('inv.bagSold', { n: fmt(state.char.bagSold) })}</span> : null}
          {view === 'bag' && !marking && !equippedOnce.value ? <span class="dica-unica">{t(touch ? 'equip.hint.touch' : 'equip.hint')}</span> : null}
          {view === 'bag' && marking ? (
            <div class="lote-atalhos" role="group" aria-label={t('bag.shortcuts')}>
              <small aria-hidden="true">{t('bag.shortcuts.lead')}</small>
              <Button small onClick={() => { setNote(null); void act({ type: 'bagMark', rule: 'common' }); }}>{t('bag.rule.common')}</Button>
              <Button small onClick={() => { setNote(null); void act({ type: 'bagMark', rule: 'worse' }); }}>{t('bag.rule.worse')}</Button>
              <Button small onClick={() => { setNote(null); void act({ type: 'bagMark', itemIds: [] }); }}>{t('bag.clear')}</Button>
            </div>
          ) : null}
          {view === 'bag' ? (
            <div class="bolsa-direita">
              {!marking ? (
                <div class="filtros">
                  <Choice label={t('equip.filter')} value={rarity} options={RARITIES} text={(k) => SHAPE[k]} name={(k) => (k === 'all' ? t('equip.filter.all') : t(`rarity.${k}`))} onChange={setRarity} />
                </div>
              ) : null}
              <Button cls={`marcar ${marking ? 'on' : ''}`} pressed={marking} keys={markKeyLabel(prefs.value.singleKey)}
                title={t('bag.mark.title', { key: markKeyLabel(prefs.value.singleKey) })}
                onClick={() => (marking ? exitMarking() : enterMarking())}>
                {t('bag.mark')} <kbd aria-hidden="true">{markKeyLabel(prefs.value.singleKey)}</kbd>
              </Button>
            </div>
          ) : null}
          {view === 'chest' && state.chest.length > 1 ? (
            <div class="filtros">
              <Choice label={t('inv.tab.chest')} value={String(chestTab)} options={state.chest.map((_, i) => String(i))} text={(k) => t('inv.chestTab', { n: Number(k) + 1 })} onChange={(k) => setChestTab(Number(k))} />
            </div>
          ) : null}
        </div>
        <div class="bolsa-corpo">
          {view === 'bag' ? (
            <div class="bolsa-grade">
              {bag.map((it) => (
                <ItemTile key={it.id} item={it} from={null} fresh={isFresh(it.id)} dragging={ghost?.payload.id === it.id} open={cv?.itemId === it.id}
                  describedBy={cv?.itemId === it.id ? 'cmp-veredito' : hover?.item.id === it.id || pinShown?.item.id === it.id ? 'carta-item' : undefined} touchPress={touchPress}
                  onShow={show} onHide={() => setHover(null)}
                  onToggle={toggle} onDrag={startDrag}
                  mark={marking ? { on: marked.has(it.id), shake: shake?.id === it.id ? shake.n : null, toggle: () => toggleMark(it) } : null}
                  onEquip={(byKey) => void run({ type: 'equip', itemId: it.id }, byKey)} onBurn={() => void run({ type: 'disenchant', itemId: it.id })} />
              ))}
              {/* as vagas livres à vista, apagadas: a bolsa é uma grade de 60, não uma faixa com o que caiu (teste do usuário) */}
              {Array.from({ length: Math.max(0, state.inventorySize - bag.length) }, (_, i) => <i key={`v${i}`} class="vaga-vazia" aria-hidden="true" />)}
            </div>
          ) : null}
          {view === 'chest' ? (
            <div class="bolsa-grade">
              {(state.chest[chestTab] ?? []).map((it) => (
                <ItemTile key={it.id} item={it} from="chest" fresh={false} dragging={ghost?.payload.id === it.id} open={false}
                  describedBy={hover?.item.id === it.id || pinShown?.item.id === it.id ? 'carta-item' : undefined} touchPress={touchPress}
                  onShow={show} onHide={() => setHover(null)}
                  onToggle={toggle} onDrag={startDrag}
                  mark={null} onEquip={() => void run({ type: 'fromChest', itemId: it.id })} onBurn={() => undefined} />
              ))}
              {(state.chest[chestTab] ?? []).length === 0 ? <p class="bolsa-vazia">{t('equip.chestEmpty')}</p> : null}
            </div>
          ) : null}
          {view === 'trash' ? (
            state.trash.length === 0 ? <p class="bolsa-vazia">{t('inv.trashEmpty')}</p> : (
              <ul class="trash">
                {state.trash.map((e) => (
                  <li key={e.items[0]!.id} class={`rarity-${Math.max(...e.items.map((i) => i.rarity))}`}>
                    <span class="trash-name">{e.items.length === 1 ? itemTitle(e.items[0]!) : t('inv.trash.lot', { n: e.items.length })}</span>
                    <span class="small">{t(e.action === 'sell' ? 'act.sell' : 'act.disenchant')} → {fmt(e.got.amount)} {names.mat(e.got.kind)}</span>
                    <Button small onClick={() => void act({ type: 'undoTrash', index: e.index })}>{t('act.undo')}</Button>
                  </li>
                ))}
              </ul>
            )
          ) : null}
          {view === 'materials' ? <MaterialList wallet={state.wallet} /> : null}
        </div>
        <div class="alvos">
          <button type="button" class={`fornalha ${ghost?.target === 'forja' ? 'alvo' : ''} ${flash?.slot === 'forja' ? `queima b${flash.n % 2}` : ''}`} data-drop="forja"
            disabled={marking && view === 'bag'} aria-label={t('equip.forge', { n: fmt(state.wallet.ash ?? 0) })}
            onClick={() => askConfirm(t('equip.forge.all'), () => void act({ type: 'disenchantAll', rarityMax: 1 }))}>
            {matIcon('ash') ? <img src={matIcon('ash')} alt="" {...dims(matIcon('ash'))} draggable={false} /> : null}
            <b class="num"><Num value={state.wallet.ash ?? 0} /></b>
            <small>{t('equip.forge.small')}</small>
          </button>
          <button type="button" class={`ouro ${ghost?.target === 'ouro' ? 'alvo' : ''} ${flash?.slot === 'ouro' ? `queima b${flash.n % 2}` : ''}`} data-drop="ouro"
            disabled={marking && view === 'bag'} aria-label={t('equip.gold', { n: fmt(state.wallet.gold ?? 0) })}
            onClick={() => askConfirm(t('equip.gold.all'), () => void act({ type: 'sellAll', rarityMax: 0 }))}>
            {matIcon('gold') ? <img src={matIcon('gold')} alt="" {...dims(matIcon('gold'))} draggable={false} /> : null}
            <b class="num"><Num value={state.wallet.gold ?? 0} /></b>
            <small>{t('equip.gold.small')}</small>
          </button>
        </div>
        {view === 'bag' && marking ? (
          <LoteBarra view={state.bagMarked} note={note} onBatch={(a) => void batch(a)} onExit={exitMarking} />
        ) : null}
      </section>
      {ask && state.bagMarked ? (
        <LoteConfirma action={ask} view={state.bagMarked} items={state.inventory} onClose={() => setAsk(null)}
          onSafe={() => void batch(ask, 'safe')} onAll={() => void batch(ask, 'all')} />
      ) : null}

      {cv ? (
        <ComparePanel view={cv} pinned={!!pinBag} sheet={sheet} focusFirst={pinKey} onClose={closeCmp}
          onSlot={(slot) => { if (cmpId) setCmpPick({ id: cmpId, slot }); }}
          onEquip={(slot) => void run({ type: 'equip', itemId: cv.itemId, slot })}
          onLockWorn={(w) => void run({ type: 'lock', itemId: w.id, locked: !w.locked })}>
          {pinShown && pinBag ? <Actions item={pinShown.item} from={null} chestTab={chestTab} run={run} skipEquip bagLock /> : null}
        </ComparePanel>
      ) : pinShown && !pinBag ? (
        <ItemCarta item={pinShown.item} equipped={!!pinShown.from && pinShown.from !== 'chest'} compare pinned style={place(pinShown.at)}
          onClose={() => setPinned(null)} value={!!pinShown.from}>
          <Actions item={pinShown.item} from={pinShown.from} chestTab={chestTab} run={run} />
        </ItemCarta>
      ) : hover && !ghost && !hoverBag && !pinShown ? (
        <ItemCarta item={hover.item} equipped={!!hover.from && hover.from !== 'chest'} compare style={place(hover.at)} />
      ) : null}
      {ghost?.icon ? <img class="arrasto" src={ghost.icon} alt="" {...dims(ghost.icon)} style={{ left: `${ghost.x}px`, top: `${ghost.y}px` }} /> : null}
    </div>
  );
}

/**
 * Engole o próximo clique da página (em qualquer elemento) por até `ms`: o clique atrasado de um toque lento. Se o
 * navegador não mandar esse clique, o próximo toque não pode ser engolido: o clique atrasado sempre chega antes de outro
 * toque começar, então o engolidor sai no próximo pointerdown.
 */
function swallowNextClick(ms: number): void {
  const done = () => { removeEventListener('click', eat, true); removeEventListener('pointerdown', done, true); };
  const eat = (e: Event) => { e.stopPropagation(); e.preventDefault(); done(); };
  addEventListener('click', eat, true);
  addEventListener('pointerdown', done, true);
  setTimeout(done, ms);
}

function stopTimers(d: { timer: ReturnType<typeof setTimeout> | null; hold: ReturnType<typeof setTimeout> | null }): void {
  if (d.timer) clearTimeout(d.timer);
  if (d.hold) clearTimeout(d.hold);
}

function boxOf(el: Element): Box {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
}

/**
 * Carta ao lado da peça, dentro da tela, sem cobri-la: à direita (ou à esquerda, perto da borda); na metade de baixo da
 * tela (a bolsa) ela cresce para cima a partir da peça. Largura da carta: 320 px; no celular em pé vira folha (CSS).
 */
function place(b: Box): Record<string, string> {
  const w = typeof innerWidth === 'number' ? innerWidth : 1440;
  const h = typeof innerHeight === 'number' ? innerHeight : 900;
  const left = b.right + 10 + 320 <= w - 8 ? b.right + 10 : Math.max(8, b.left - 330);
  return b.top > h * 0.55 ? { left: `${left}px`, bottom: `${Math.max(8, h - b.bottom)}px` } : { left: `${left}px`, top: `${Math.max(8, b.top)}px` };
}

function ItemTile(p: {
  item: ItemView; from: 'chest' | null; fresh: boolean; dragging: boolean;
  /** A comparação desta peça está aberta (moldura acesa). */ open: boolean;
  onShow: (it: ItemView, from: 'chest' | null, el: Element) => void; onHide: () => void;
  onToggle: (it: ItemView, from: 'chest' | null, el: Element, byKey: boolean) => void; onDrag: (e: PointerEvent, it: ItemView, from: 'chest' | null) => void;
  onEquip: (byKey: boolean) => void; onBurn: () => void; describedBy: string | undefined; touchPress: { current: boolean };
  /** Modo Marcar ligado: se a peça está marcada, o balanço da travada recusada (contador) e alternar a marca. */
  mark: { on: boolean; shake: number | null; toggle: () => void } | null;
}) {
  const it = p.item;
  const icon = itemIcon(it.baseId);
  const sub = itemSubtitle(it);
  const m = p.mark;
  const verdict = it.cmp?.better ? ` · ${t('cmp.betterLabel')}` : it.cmp?.warn ? ` · ${t('cmp.warnLabel')}` : '';
  const label = `${p.fresh ? `${t('inv.new')}: ` : ''}${itemTitle(it)}${sub ? ` · ${sub}` : ''} (${t(`rarity.${it.rarity}`)})${verdict}${it.locked ? ` · ${t('item.locked')}` : ''}`;
  const cls = ['item', `r${it.rarity}`, p.dragging ? 'levado' : '', it.locked ? 'travado' : '', p.open ? 'aberto' : '', m?.on ? 'marcado' : '', m && m.shake !== null ? `nega n${m.shake % 2}` : ''];
  return (
    <button type="button" class={cls.filter(Boolean).join(' ')} data-item={it.id} aria-label={label} aria-pressed={m ? m.on : undefined}
      aria-describedby={p.describedBy}
      onClick={(e) => (m ? m.toggle() : p.onToggle(it, p.from, e.currentTarget, e.detail === 0))}
      onDblClick={() => { if (!m) p.onEquip(false); }}
      onContextMenu={(e) => { e.preventDefault(); if (!m && !p.touchPress.current) p.onEquip(false); }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (m) m.toggle(); else p.onEquip(true); }
        else if ((e.key === 'Delete' || e.key === 'Backspace') && p.from === null && !m) { e.preventDefault(); e.stopPropagation(); p.onBurn(); }
      }}
      onPointerDown={(e) => p.onDrag(e, it, p.from)}
      onMouseEnter={(e) => p.onShow(it, p.from, e.currentTarget)}
      onMouseLeave={p.onHide}
      onFocus={(e) => p.onShow(it, p.from, e.currentTarget)}
      onBlur={p.onHide}>
      {m?.on ? <span class="selo-marca" aria-hidden="true" /> : null}
      {icon ? <img src={icon} alt="" {...dims(icon)} draggable={false} /> : <span class="item-sigla" aria-hidden="true">{names.base(it.baseId).slice(0, 2)}</span>}
      {it.cmp?.better ? <img class="melhor" src={MARK_ICON.better} alt="" {...dims(MARK_ICON.better)} draggable={false} />
        : it.cmp?.warn ? <img class="alerta" src={MARK_ICON.warn} alt="" {...dims(MARK_ICON.warn)} draggable={false} /> : null}
      {it.temper > 0 ? <span class="tempera num" aria-hidden="true">+{it.temper}</span> : null}
      {p.fresh ? <span class="novo" aria-hidden="true" /> : null}
      {it.locked ? <img class="cadeado" src={LOCK_ICON} alt="" {...dims(LOCK_ICON)} draggable={false} /> : null}
    </button>
  );
}

/** Ações da carta presa: o caminho no toque e as ações raras (travar, baú, bancada). */
/**
 * Ações da peça presa: uma fileira de ícones no pé da carta (não uma pilha de botões de texto). Cada ícone tem o nome
 * acessível completo; o rótulo curto aparece ao passar o mouse ou focar e, no toque, fica escrito embaixo. Ouro e Cinza
 * mostram quanto a peça rende.
 */
function Actions({ item, from, chestTab, run, skipEquip = false, bagLock = false }: {
  item: ItemView; from: EquipSlot | 'chest' | null; chestTab: number; run: (c: Command) => Promise<void>; skipEquip?: boolean;
  /** Na comparação há dois cadeados: este diz que é o da peça da bolsa ("Travar a da bolsa"), não o da vestida. */
  bagLock?: boolean;
}) {
  const bench = () => { void run({ type: 'benchSelect', itemId: item.id }); selectTab('bench'); };
  const toBench = <ActionIcon key="bench" icon={matIcon('anvil')} short={t('act.toBench')} onClick={bench} />;
  if (from === 'chest') return <ActionIcon icon={menuIcon('inventory')} short={t('act.fromChest')} primary onClick={() => void run({ type: 'fromChest', itemId: item.id })} />;
  if (from) {
    return (
      <>
        <ActionIcon icon={menuIcon('inventory')} short={t('act.unequip')} onClick={() => void run({ type: 'unequip', slot: from })} />
        {toBench}
      </>
    );
  }
  return (
    <>
      {/* na comparação, "Equipar no espaço" já é o botão principal */}
      {skipEquip ? null : <ActionIcon icon={menuIcon('character')} short={t('act.equip')} primary onClick={() => void run({ type: 'equip', itemId: item.id })} />}
      <ActionIcon icon={matIcon('gold')} short={t('act.sell')} label={t('equip.act.sell', { v: fmt(item.sell) })} value={fmt(item.sell)} disabled={item.locked}
        onClick={() => void run({ type: 'sell', itemId: item.id })} />
      <ActionIcon icon={matIcon('ash')} short={t('act.disenchant')} label={t('equip.act.ash', { v: fmt(item.ash) })} value={fmt(item.ash)} disabled={item.locked}
        onClick={() => void run({ type: 'disenchant', itemId: item.id })} />
      <ActionIcon icon={LOCK_ICON} pressed={item.locked}
        short={bagLock ? t(item.locked ? 'cmp.unlockBag' : 'cmp.lockBag') : t(item.locked ? 'act.unlock' : 'act.lock')}
        label={bagLock ? t(item.locked ? 'cmp.unlockBag.full' : 'cmp.lockBag.full') : undefined}
        onClick={() => void run({ type: 'lock', itemId: item.id, locked: !item.locked })} />
      <ActionIcon icon={eventIcon('coffer')} short={t('act.toChest')} half onClick={() => void run({ type: 'toChest', itemId: item.id, tab: chestTab })} />
      {toBench}
    </>
  );
}

function ActionIcon(p: { icon: string | undefined; short: string; label?: string; value?: string; disabled?: boolean; primary?: boolean; pressed?: boolean; half?: boolean; onClick: () => void }) {
  return (
    <button type="button" class={`acao-ic ${p.primary ? 'primaria' : ''} ${p.pressed ? 'on' : ''}`} aria-label={p.label ?? p.short} aria-pressed={p.pressed}
      disabled={p.disabled} onClick={p.onClick}>
      {p.icon ? <img class={p.half ? 'metade' : ''} src={p.icon} alt="" {...dims(p.icon)} draggable={false} /> : null}
      {p.value ? <b class="num">{p.value}</b> : null}
      <span class="rotulo" aria-hidden="true">{p.short}</span>
    </button>
  );
}

/**
 * A barra do modo Marcar, embaixo da bolsa (no celular em pé, no lugar do menu): quantas, o ouro da venda e a Cinza do
 * desmanche (prontos do worker), o aviso e as ações. O aviso fala com o leitor de tela (aria-live).
 */
function LoteBarra(p: { view: BagMarkedView | null; note: { text: string; kind: 'feito' | 'nao' } | null; onBatch: (a: BatchAction) => void; onExit: () => void }) {
  const n = p.view?.ids.length ?? 0;
  return (
    <div class="lote-barra" role="region" aria-label={t('bag.bar')}>
      <div class="lote-conta"><b class="num">{n}</b><span>{tn('bag.count', n)}</span></div>
      <div class={`lote-rende ${n ? '' : 'vazia'}`}>
        <span class="lote-ouro">{matIcon('gold') ? <img src={matIcon('gold')} alt="" {...dims(matIcon('gold'))} draggable={false} /> : null}{t('bag.gold', { v: fmt(p.view?.gold ?? 0) })}</span>
        <span class="lote-cinza">{matIcon('ash') ? <img src={matIcon('ash')} alt="" {...dims(matIcon('ash'))} draggable={false} /> : null}{t('bag.ash', { v: fmt(p.view?.ash ?? 0) })}</span>
      </div>
      <span class={`lote-msg ${p.note?.kind ?? ''}`} aria-live="polite">{p.note?.text ?? (n ? '' : t('bag.empty'))}</span>
      <div class="lote-acoes">
        <Button cls="lote-vender" disabled={!n} onClick={() => p.onBatch('sell')}>{t('bag.sell', { n })}</Button>
        <Button cls="lote-desmanchar" disabled={!n} onClick={() => p.onBatch('disenchant')}>{t('bag.disenchant', { n })}</Button>
        <Button cls="lote-sair" keys="Escape" onClick={p.onExit}>{t('bag.exit')}<kbd class="sai-tecla" aria-hidden="true">Esc</kbd></Button>
      </div>
    </div>
  );
}

/**
 * Confirmação do lote com peça de risco (Primoroso, Abrasado, melhor que a equipada ou temperada): a lista com o motivo
 * e três saídas, "Voltar", "só as outras N" (a principal; some quando não há outras) e "as N" (em vermelho).
 */
function LoteConfirma(p: { action: BatchAction; view: BagMarkedView; items: ItemView[]; onClose: () => void; onSafe: () => void; onAll: () => void }) {
  const n = p.view.ids.length;
  const byId = new Map(p.items.map((i) => [i.id, i]));
  const risky = p.view.risky.flatMap((r) => { const it = byId.get(r.id); return it ? [{ it, why: r.why }] : []; });
  const lead = n === 1 ? t('bag.confirm.solo') : tn('bag.confirm.lead', risky.length);
  // o foco entra em "Voltar" (a saída que não perde nada) e volta, ao fechar, para o botão que abriu
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.querySelector<HTMLElement>('.modal .lote-voltar')?.focus();
    return () => { if (before?.isConnected) before.focus(); };
  }, []);
  return (
    <Modal title={tn(`bag.confirm.${p.action}`, n)} onClose={p.onClose} actions={<>
      <Button cls="lote-voltar" onClick={p.onClose}>{t('bag.confirm.back')}</Button>
      {p.view.safe.count > 0 ? <Button primary onClick={p.onSafe}>{tn(`bag.confirm.safe.${p.action}`, p.view.safe.count)}</Button> : null}
      <Button danger onClick={p.onAll}>{tn(`bag.confirm.all.${p.action}`, n)}</Button>
    </>}>
      <p>{lead}</p>
      <ul class="lote-risco">
        {risky.map(({ it, why }) => (
          <li key={it.id}>
            <span class={`item r${it.rarity}`} aria-hidden="true">{itemIcon(it.baseId) ? <img src={itemIcon(it.baseId)} alt="" {...dims(itemIcon(it.baseId))} draggable={false} /> : null}</span>
            <div>
              <b class={`rarity-${it.rarity}`}>{itemTitle(it)}</b>
              <small>{why.map((w) => t(`bag.why.${w}`, { n: it.temper })).join(' · ')}</small>
            </div>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
