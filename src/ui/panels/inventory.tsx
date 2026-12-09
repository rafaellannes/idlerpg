import { useMemo, useState } from 'preact/hooks';
import type { ItemView, StateSnapshot } from '../../bridge/snapshots';
import type { EquipSlot } from '../../sim/state';
import { fmt, names, t } from '../../i18n';
import { Button, ItemCard, ItemSlot, MaterialList } from '../kit';
import { itemTitle } from '../format';
import { useAct } from '../runtime';
import { selectTab } from '../nav';
import { touchKey } from '../touch';

/**
 * Boneco no arranjo do corpo, como no Path of Exile: elmo no alto, peito no centro, arma e escudo altos dos lados,
 * anéis junto do peito, amuleto ao lado do elmo, cinto abaixo do peito, luvas e botas nos cantos de baixo.
 * A posição de cada espaço fica no CSS (grid-template-areas de .boneco); a ordem aqui é a do teclado (Tab).
 */
const DOLL: EquipSlot[] = ['helm', 'amulet', 'weapon', 'chest', 'shield', 'ring1', 'ring2', 'gloves', 'belt', 'boots'];
type SortKey = 'new' | 'rarity' | 'ilvl' | 'slot';
type InvTab = 'bag' | 'materials' | 'trash' | 'chest';
const INV_TABS: InvTab[] = ['bag', 'materials', 'trash', 'chest'];

export function InventoryPanel({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const [tab, setTab] = useState<InvTab>('bag');
  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHover] = useState<ItemView | null>(null);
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
          <section class="boneco" aria-label={t('inv.equipment')}>
            {DOLL.map((s) => <div key={s} class={`boneco-slot b-${s}`}>{slotOf(s)}</div>)}
          </section>
          <div class="inv-barra">
            <b>{t('inv.bag', { n: state.inventory.length, max: state.inventorySize })}</b>
            <input class="input" type="search" placeholder={t('inv.search')} value={query} onInput={(e) => setQuery((e.target as HTMLInputElement).value)} aria-label={t('inv.search')} />
            <select class="input" value={sort} onChange={(e) => setSort((e.target as HTMLSelectElement).value as SortKey)} aria-label={t('inv.sort')}>
              {(['new', 'rarity', 'ilvl', 'slot'] as const).map((k) => <option key={k} value={k}>{t(`inv.sort.${k}`)}</option>)}
            </select>
          </div>
          <div class="grid bolsa">
            {inv.map((it) => (
              <ItemSlot key={it.id} item={it} selected={it.id === selected} onClick={() => setSelected(it.id)} onHover={setHover}
                onContext={quick({ type: 'equip', itemId: it.id })} />
            ))}
            {Array.from({ length: Math.max(0, state.inventorySize - state.inventory.length) }, (_, i) => <span key={`e${i}`} class="slot slot-empty slot-filler" aria-hidden="true" />)}
          </div>
          <div class="inv-acoes">
            <Button small onClick={() => void act({ type: 'sellAll', rarityMax: 0 })}>{t('act.sellAllCommon')}</Button>
            <Button small onClick={() => void act({ type: 'disenchantAll', rarityMax: 1 })}>{t('act.disenchantAllEnchanted')}</Button>
          </div>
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
