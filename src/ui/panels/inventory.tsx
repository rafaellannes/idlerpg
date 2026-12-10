import { useMemo, useState } from 'preact/hooks';
import type { ItemView, StateSnapshot } from '../../bridge/snapshots';
import type { EquipSlot } from '../../sim/state';
import { fmt, names, t } from '../../i18n';
import { Button, Choice, ItemCard, ItemSlot, MaterialList } from '../kit';
import { itemTitle } from '../format';
import { useAct } from '../runtime';
import { selectTab } from '../nav';
import { touchKey } from '../touch';
import { signedPct } from '../format';
import { isFresh, markSeen } from '../seen';

/**
 * Boneco no arranjo do corpo, como no Path of Exile: elmo no alto, peito no centro, arma e escudo altos dos lados,
 * anéis junto do peito, amuleto ao lado do elmo, cinto abaixo do peito, luvas e botas nos cantos de baixo.
 * A posição de cada espaço fica no CSS (grid-template-areas de .boneco); a ordem aqui é a do teclado (Tab).
 */
const DOLL: EquipSlot[] = ['helm', 'amulet', 'weapon', 'chest', 'shield', 'ring1', 'ring2', 'gloves', 'belt', 'boots'];
type SortKey = 'new' | 'rarity' | 'ilvl' | 'slot';
const SORTS: SortKey[] = ['new', 'rarity', 'ilvl', 'slot'];
type InvTab = 'bag' | 'materials' | 'trash' | 'chest';
const INV_TABS: InvTab[] = ['bag', 'materials', 'trash', 'chest'];

export function InventoryPanel({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const [tab, setTab] = useState<InvTab>('bag');
  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHoverRaw] = useState<ItemView | null>(null);
  // Passar o mouse (ou o foco) num item da bolsa tira a marca de "novo".
  const setHover = (it: ItemView | null) => { if (it) markSeen(it.id); setHoverRaw(it); };
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('new');
  const [chestTab, setChestTab] = useState(0);

  const all = useMemo(() => {
    const eq = Object.values(state.equipment).filter((x): x is ItemView => !!x);
    return [...state.inventory, ...eq, ...state.chest.flat()];
  }, [state]);
  const sel = selected ? all.find((i) => i.id === selected) ?? null : null;
  const equippedIds = new Set(Object.values(state.equipment).map((i) => i?.id));
  const inChest = new Set(state.chest.flat().map((i) => i.id));

  const inv = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = state.inventory.filter((i) => !q || itemTitle(i).toLowerCase().includes(q) || names.base(i.baseId).toLowerCase().includes(q));
    if (sort !== 'new') {
      list = list.toSorted((a, b) => sort === 'rarity' ? b.rarity - a.rarity || b.ilvl - a.ilvl
        : sort === 'ilvl' ? b.ilvl - a.ilvl : a.slot.localeCompare(b.slot) || b.ilvl - a.ilvl);
    }
    return list;
  }, [state.inventory, query, sort]);

  // O item escolhido (clique) manda no painel: passar o mouse em outra peça só mostra prévia quando nada está escolhido.
  const shown = sel ?? hover;
  const equippedForCmp = shown && !equippedIds.has(shown.id) && shown.cmp ? state.equipment[shown.cmp.slot] : undefined;
  /** Clique direito, como no Hero Siege: na bolsa equipa, no boneco desequipa. */
  const quick = (cmd: Parameters<typeof act>[0]) => () => { setSelected(null); setHover(null); void act(cmd); };
  const slotOf = (s: EquipSlot) => {
    const it = state.equipment[s];
    return (
      <ItemSlot key={s} item={it} label={t(`slot.${s}`)} selected={it?.id === selected}
        onClick={() => setSelected(it?.id ?? null)} onHover={setHover} onContext={it ? quick({ type: 'unequip', slot: s }) : undefined} />
    );
  };

  return (
    <div class="inv">
      <div class="inv-abas" role="tablist">
        {INV_TABS.map((id) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} class={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{t(`inv.tab.${id}`)}</button>
        ))}
      </div>

      {tab === 'bag' ? (
        <>
          <div class="inv-topo">
            <section class="boneco" aria-label={t('inv.equipment')}>
              {DOLL.map((s) => <div key={s} class={`boneco-slot b-${s}`}>{slotOf(s)}</div>)}
            </section>
            <InvSummary state={state} preview={shown && !equippedIds.has(shown.id) ? shown : null} />
          </div>
          <div class="inv-barra">
            <b>{t('inv.bag', { n: state.inventory.length, max: state.inventorySize })}</b>
            {state.char && state.char.bagSold > 0 && state.inventory.length >= state.inventorySize
              ? <span class="inv-vendidos num" title={t('inv.bagSold.hint')}>{t('inv.bagSold', { n: fmt(state.char.bagSold) })}</span> : null}
            <span class="inv-lotacao" aria-hidden="true"><i style={{ width: `${Math.min(100, (state.inventory.length / Math.max(1, state.inventorySize)) * 100).toFixed(0)}%` }} /></span>
            <input class="input" type="search" placeholder={t('inv.search')} value={query} onInput={(e) => setQuery((e.target as HTMLInputElement).value)} aria-label={t('inv.search')} />
          </div>
          <div class="inv-ordem">
            <span class="small">{t('inv.sort')}</span>
            <Choice label={t('inv.sort')} value={sort} options={SORTS} text={(k) => t(`inv.sort.${k}`)} onChange={setSort} />
          </div>
          <div class="grid bolsa">
            {inv.map((it) => (
              <ItemSlot key={it.id} item={it} selected={it.id === selected} fresh={isFresh(it.id)} onClick={() => setSelected(it.id)} onHover={setHover}
                onContext={quick({ type: 'equip', itemId: it.id })} />
            ))}
            {Array.from({ length: Math.max(0, state.inventorySize - state.inventory.length) }, (_, i) => <span key={`e${i}`} class="slot slot-empty slot-filler" aria-hidden="true" />)}
          </div>
          <div class="inv-acoes">
            <Button small onClick={() => void act({ type: 'sellAll', rarityMax: 0 })}>{t('act.sellAllCommon')}</Button>
            <Button small onClick={() => void act({ type: 'disenchantAll', rarityMax: 1 })}>{t('act.disenchantAllEnchanted')}</Button>
          </div>
          <p class="inv-rodape small">{t(touchKey('inv.hint.footer', true))}</p>
        </>
      ) : null}

      {tab === 'materials' ? <MaterialList wallet={state.wallet} /> : null}

      {tab === 'trash' ? (
        state.trash.length === 0 ? <p class="muted">{t('inv.trashEmpty')}</p> : (
          <ul class="trash">
            {state.trash.map((e) => (
              <li key={e.item.id} class={`rarity-${e.item.rarity}`}>
                <span class="trash-name">{itemTitle(e.item)}</span>
                <span class="muted small">{t(e.action === 'sell' ? 'act.sell' : 'act.disenchant')} → {fmt(e.got.amount)} {names.mat(e.got.kind)}</span>
                <Button small onClick={() => void act({ type: 'undoTrash', index: e.index })}>{t('act.undo')}</Button>
              </li>
            ))}
          </ul>
        )
      ) : null}

      {tab === 'chest' ? (
        <>
          <div class="inv-acoes">
            {state.chest.map((_, i) => (
              <Button key={i} small primary={i === chestTab} onClick={() => setChestTab(i)}>{t('inv.chestTab', { n: i + 1 })}</Button>
            ))}
          </div>
          <div class="grid bolsa">
            {(state.chest[chestTab] ?? []).map((it) => (
              <ItemSlot key={it.id} item={it} selected={it.id === selected} onClick={() => setSelected(it.id)} onHover={setHover} />
            ))}
          </div>
        </>
      ) : null}

      {shown ? (
        // O escolhido e o equipado lado a lado (como no PoE), com as ações fixas embaixo: nada de rolar para achá-las.
        <aside class={`inv-dica ${equippedForCmp ? 'dupla' : ''}`} aria-live="polite">
          {sel ? <button type="button" class="fechar" aria-label={t('inv.closeHint')} onClick={() => setSelected(null)}>×</button> : null}
          <div class="inv-dica-cartas">
            <ItemCard item={shown} equipped={equippedIds.has(shown.id)} />
            {equippedForCmp ? (
              <div class="cmp-with">
                <div class="muted small">{t('item.compareWith')}</div>
                <ItemCard item={equippedForCmp} compact equipped />
              </div>
            ) : null}
          </div>
          {sel ? (
            <div class="inv-dica-acoes">
              <ItemActions item={sel} equippedSlot={equippedSlotOf(state, sel.id)} inChest={inChest.has(sel.id)} chestTab={chestTab} onDone={() => setSelected(null)} />
            </div>
          ) : null}
          <p class="inv-dica-atalho">{t(touchKey('inv.hint.rightClick', true))}</p>
        </aside>
      ) : null}
    </div>
  );
}

/**
 * Quadro ao lado do boneco: DPS, vida efetiva e resistências do herói (prontos do worker). Com o mouse num item que
 * não está equipado, mostra quanto cada número muda se ele for equipado (a diferença também vem pronta, em `cmp`).
 */
function InvSummary({ state, preview }: { state: StateSnapshot; preview: ItemView | null }) {
  const st = state.stats;
  if (!st) return null;
  const cmp = preview?.cmp ?? null;
  // `cmp` vem em fração (−0,013 = −1,3%). Diferença só com sinal e cor (verde ganha, vermelho perde): nada de glifo
  // de fonte no lugar de arte.
  const delta = (v: number) => (Math.abs(v) < 0.0005 ? null
    : <span class={`inv-delta ${v > 0 ? 'pos' : 'neg'}`}>{signedPct(v)}</span>);
  const res = [['fire', st.resEff.fire], ['cold', st.resEff.cold], ['light', st.resEff.light]] as const;
  return (
    <section class="inv-ficha" aria-label={t('inv.summary')} aria-live="polite">
      <div class="inv-ficha-num"><small>{t('hud.dps')}</small><b>{fmt(Math.round(st.dps))}</b>{cmp ? delta(cmp.dps) : null}</div>
      <div class="inv-ficha-num" title={t('hud.ehpHint')}><small>{t('hud.ehp')}</small><b>{fmt(Math.round(st.ehp.total))}</b>{cmp ? delta(cmp.ehp) : null}</div>
      <div class="inv-res">
        {res.map(([k, v]) => (
          <span key={k} class={`inv-gema res-${k} ${v >= 75 ? 'teto' : v < 0 ? 'neg' : ''}`} title={t(`dmg.${k}`)}>
            <i aria-hidden="true" /><b>{Math.round(v)}%</b><small>{t(`dmg.${k}`)}</small>
          </span>
        ))}
      </div>
      <p class="inv-ficha-extra small">{t('inv.summary.def', { armor: fmt(Math.round(st.armor)), block: Math.round(st.block), evade: Math.round(st.evade) })}</p>
      {preview ? <p class="inv-ficha-dica small">{cmp ? t('inv.summary.ifEquipped') : t('inv.summary.noCmp')}</p> : null}
    </section>
  );
}

function ItemActions(p: { item: ItemView; equippedSlot: EquipSlot | null; inChest: boolean; chestTab: number; onDone: () => void }) {
  const act = useAct();
  const it = p.item;
  const run = (fn: () => Promise<unknown>, close = false) => async () => {
    await fn();
    if (close) p.onDone();
  };
  if (p.inChest) {
    return (
      <div class="row wrap gap">
        <Button onClick={run(() => act({ type: 'fromChest', itemId: it.id }))}>{t('act.fromChest')}</Button>
      </div>
    );
  }
  if (p.equippedSlot) {
    const slot = p.equippedSlot;
    return (
      <div class="row wrap gap">
        <Button onClick={run(() => act({ type: 'unequip', slot }), true)}>{t('act.unequip')}</Button>
        <Button onClick={() => { void act({ type: 'benchSelect', itemId: it.id }); selectTab('bench'); }}>{t('act.toBench')}</Button>
      </div>
    );
  }
  return (
    <div class="row wrap gap">
      <Button primary onClick={run(() => act({ type: 'equip', itemId: it.id }), true)}>{t('act.equip')}</Button>
      <Button onClick={run(() => act({ type: 'sell', itemId: it.id }), true)} disabled={it.locked}>{t('act.sell')} ({fmt(it.sell)})</Button>
      <Button onClick={run(() => act({ type: 'disenchant', itemId: it.id }), true)} disabled={it.locked}>{t('act.disenchant')} ({fmt(it.ash)})</Button>
      <Button onClick={run(() => act({ type: 'lock', itemId: it.id, locked: !it.locked }))}>{it.locked ? t('act.unlock') : t('act.lock')}</Button>
      <Button onClick={run(() => act({ type: 'toChest', itemId: it.id, tab: p.chestTab }), true)}>{t('act.toChest')}</Button>
      <Button onClick={() => { void act({ type: 'benchSelect', itemId: it.id }); selectTab('bench'); }}>{t('act.toBench')}</Button>
    </div>
  );
}

/** Slot onde o item está equipado (anel pode estar em ring1 ou ring2), ou null. */
function equippedSlotOf(state: StateSnapshot, id: string): EquipSlot | null {
  for (const [slot, it] of Object.entries(state.equipment)) if (it?.id === id) return slot as EquipSlot;
  return null;
}
