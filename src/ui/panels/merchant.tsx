import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ItemView, StateSnapshot } from '../../bridge/snapshots';
import type { InsigniaFamily, SlotId } from '../../data/schemas';
import { fmt, names, t, tn } from '../../i18n';
import { ActionButton, Button, Choice, ItemCarta, Numero } from '../kit';
import { RARITY_SHAPE, dec1, itemTitle, rarityLabel, roman } from '../format';
import { LOCK_ICON, dims, glyphIcon, insigniaArt, insigniaGlyph, itemIcon, matIcon, skillIcon } from '../icons';
import { Medalhao, type MedalItem } from '../insigniaKit';
import { paramText } from './skills';
import { askConfirm, useAct, useRuntime } from '../runtime';
import { canHover, isTouch } from '../touch';

/**
 * Mercador (Tela do Herói), no desenho do esqueleto aprovado (docs/auditoria/2026-12-10-ui/prototipo-mercador): o Mercador
 * Errante (só quando passou no mapa), o estoque da área numa prateleira com etiqueta de preço, a prateleira de Insígnias
 * com a troca 3 iguais → 1 (esqueleto prototipo-insignias), a aposta com as chances em barras e a garantia em gomos, os
 * três números com a prévia da peça sob o mouse (ou escolhida) e, embaixo, o balcão de comprar materiais, trocar com taxa
 * fixa e desmanchar em lote. Preços, chances, garantias, prévias, onde a Insígnia cabe e o rendimento do desmanche vêm
 * prontos do worker (`shop`, `merchant`, `vendor`, `trades`, `disenchantBatch`).
 */

/** Materiais da carteira ao lado do título, na ordem do esqueleto. */
const POCKET = ['gold', 'shard', 'ash', 'ascension', 'reforge', 'polish', 'heart'] as const;
/** Silhueta de cada espaço da aposta (as mesmas do Equipamento). */
const SILHOUETTE: Record<SlotId, string> = {
  weapon: 'short_sword', shield: 'tower_shield', helm: 'iron_helm', chest: 'chainmail', gloves: 'leather_gloves',
  boots: 'leather_boots', belt: 'leather_belt', amulet: 'bone_amulet', ring: 'iron_ring',
};
/** Tempo da peça girando entre as cores antes de parar na raridade sorteada (ms; só aparência). */
const SPIN_MS = 900;

/** Espaço escolhido na aposta (preferência da tela, não estado de jogo). */
const gambleSlot = signal<SlotId>('weapon');
/** Para testes: volta ao espaço inicial. */
export function resetMerchant(): void {
  gambleSlot.value = 'weapon';
}

/** Carteira ao lado do título: o que muda pisca. */
export function MerchantPocket({ state }: { state: StateSnapshot }) {
  const w = state.wallet;
  const prev = useRef<Record<string, number>>({ ...w });
  const [moved, setMoved] = useState<{ keys: string[]; n: number }>({ keys: [], n: 0 });
  useEffect(() => {
    const keys = POCKET.filter((k) => (w[k] ?? 0) !== (prev.current[k] ?? 0));
    prev.current = { ...w };
    if (keys.length) setMoved((m) => ({ keys, n: m.n + 1 }));
  }, [state.rev]);
  return (
    <span class="mc-bolso" role="list" aria-label={t('merchant.pocket')}>
      {POCKET.map((k) => (
        <span key={k} role="listitem" class={`mc-bolso-mat ${moved.keys.includes(k) ? `mexeu b${moved.n % 2}` : ''}`}>
          {matIcon(k) ? <img src={matIcon(k)} alt="" {...dims(matIcon(k))} /> : null}<b class="num" aria-hidden="true">{fmt(w[k] ?? 0)}</b>
          <span class="so-leitor">{names.mat(k)}: {fmt(w[k] ?? 0)}</span>
        </span>
      ))}
    </span>
  );
}

/** Peça escolhida para comprar: do estoque (índice da área) ou do Errante (índice da oferta). */
interface Pick { src: 'stock' | 'wanderer'; index: number }
/** Peça sob o mouse (ou em foco): a carta abre ao lado e os três números mostram a prévia. */
interface Hover { item: ItemView; at: DOMRect }

/** A dica do objetivo abre o Mercador já com a peça sugerida escolhida. */
export const merchantFocus = signal<Pick | null>(null);

export function MerchantPanel({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const { sfx } = useRuntime();
  const touch = isTouch();
  const [hover, setHover] = useState<Hover | null>(null);
  const [pick, setPick] = useState<Pick | null>(null);
  // no toque não há carta de mouse: o toque escolhe a peça e abre a carta presa, com o botão de comprar (passada do tablet:
  // a dica dizia "toque para ver a carta" e nenhuma carta abria)
  const [sheet, setSheet] = useState<{ pick: Pick; at: DOMRect } | null>(null);
  const focus = merchantFocus.value;
  useEffect(() => {
    if (!focus) return;
    setPick(focus);
    merchantFocus.value = null;
  }, [focus]);
  const [reveal, setReveal] = useState<{ item: ItemView; spinning: boolean; n: number } | null>(null);
  const gold = state.wallet.gold ?? 0;
  const s = state.shop;

  // A peça da aposta vem do worker (`gamble.last`, com um contador): a cada aposta nova ela gira e para na raridade.
  // Ao abrir a tela, a aposta antiga não gira de novo.
  const last = s.gamble?.last ?? null;
  const seen = useRef(last?.n ?? null);
  useEffect(() => {
    if (!last || last.n === seen.current) return;
    seen.current = last.n;
    setReveal({ item: last.item, spinning: true, n: last.n });
  }, [last?.n]);
  useEffect(() => {
    if (!reveal?.spinning) return;
    const id = setTimeout(() => {
      setReveal((r) => (r ? { ...r, spinning: false } : r));
      sfx?.play(reveal.item.rarity >= 2 ? 'drop2' : reveal.item.rarity === 1 ? 'drop1' : 'click');
    }, SPIN_MS);
    return () => clearTimeout(id);
  }, [reveal?.n, reveal?.spinning]);

  const run = async (cmd: Parameters<typeof act>[0]) => {
    const r = await act(cmd);
    if (r.ok) { sfx?.play('material'); setHover(null); }
    return r;
  };
  const buyStock = (index: number) => void run({ type: 'shopBuy', area: s.area, index }).then((r) => { if (r.ok) { setPick(null); setSheet(null); } });
  const buyOffer = (index: number) => void run({ type: 'merchantBuy', index }).then((r) => { if (r.ok) { setPick(null); setSheet(null); } });
  /** Toque numa peça: escolhe e abre a carta presa; tocar de novo na mesma fecha a carta (a escolha fica). */
  const tap = (p: Pick, el: Element) => {
    setPick(p);
    setSheet((cur) => (cur && cur.pick.src === p.src && cur.pick.index === p.index ? null : { pick: p, at: el.getBoundingClientRect() }));
  };

  const enter = (item: ItemView, el: Element) => { if (canHover()) setHover({ item, at: el.getBoundingClientRect() }); };
  const leave = () => setHover(null);

  const offerPick = pick?.src === 'wanderer' ? state.merchant?.offers.find((o) => o.index === pick.index && !o.bought && o.item) ?? null : null;
  const picked = pick?.src === 'stock' ? s.items.find((e) => e.index === pick.index && !e.bought) ?? null : null;
  // o botão de comprar fica sempre à vista: sem escolha (ou com a escolhida vendida), vale a primeira peça à venda
  const stockPick = picked ?? (offerPick ? null : s.items.find((e) => !e.bought) ?? null);
  const chosen = stockPick ? { item: stockPick.item, price: stockPick.price } : offerPick?.item ? { item: offerPick.item, price: offerPick.price } : null;
  // prévia nos três números: a peça sob o mouse; sem mouse (toque), a que o jogador escolheu (não a primeira de reserva)
  const preview = (hover?.item ?? (picked || offerPick ? chosen?.item : null) ?? null)?.cmp?.delta ?? null;
  const short = chosen !== null && gold < chosen.price;
  // a peça da carta presa vem do estado atual: vendida ou fora da área, a carta some
  const sheetShown = sheet?.pick.src === 'stock' ? s.items.find((e) => e.index === sheet.pick.index && !e.bought) ?? null
    : sheet ? (() => { const o = state.merchant?.offers.find((x) => x.index === sheet.pick.index && !x.bought); return o?.item ? { item: o.item, price: o.price } : null; })() : null;
  const st = state.stats;

  return (
    <div class="mercador">
      <section class="mc-mesa" aria-label={t('tab.merchant')}>
        <div class="mc-esquerda">
          {state.merchant ? (
            <section class="mc-errante" aria-labelledby="mc-errante-titulo">
              <div class="mc-topo"><h3 id="mc-errante-titulo">{t('merchant.wanderer')}</h3><span class="mc-sub mc-some">{state.merchant.mapsLeft <= 1 ? t('merchant.wanderer.sub1') : t('merchant.wanderer.sub', { n: state.merchant.mapsLeft })}</span></div>
              <div class="mc-ofertas">
                {state.merchant.offers.map((o) => {
                  const cant = o.bought || gold < o.price;
                  const label = o.item
                    ? t('merchant.offer.aria', { name: itemTitle(o.item), rarity: rarityLabel(o.item), price: fmt(o.price) })
                    : t('merchant.offer.ash', { n: fmt(o.amount), price: fmt(o.price) });
                  return (
                    <button key={o.index} type="button" class={`mc-oferta ${o.bought ? 'vendida' : ''} ${pick?.src === 'wanderer' && pick.index === o.index ? 'on' : ''}`}
                      aria-label={o.bought ? `${label}. ${t('merchant.sold')}` : label} aria-disabled={cant}
                      aria-describedby={o.item && hover?.item.id === o.item.id ? 'carta-item' : undefined}
                      onClick={(e) => {
                        if (o.bought) return;
                        // com mouse, um clique compra (a carta já é a prévia); no toque, o primeiro toque escolhe
                        if (o.item && !canHover()) tap({ src: 'wanderer', index: o.index }, e.currentTarget);
                        else buyOffer(o.index);
                      }}
                      onMouseEnter={(e) => { if (o.item) enter(o.item, e.currentTarget); }} onMouseLeave={leave}
                      onFocus={(e) => { if (o.item) enter(o.item, e.currentTarget); }} onBlur={leave}>
                      {o.item ? <Cell item={o.item} small /> : <span class="mc-saco" aria-hidden="true">{matIcon('ash') ? <img src={matIcon('ash')} alt="" {...dims(matIcon('ash'))} /> : null}</span>}
                      <span class="mc-oferta-texto" aria-hidden="true">
                        {o.item ? null : <b>{t('merchant.wanderer.ash', { n: fmt(o.amount) })}</b>}
                        {o.bought ? <span class="mc-vendida">{t('merchant.sold')}</span> : <Price v={o.price} gold={gold} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null}

          <section class="mc-estoque" aria-labelledby="mc-estoque-titulo">
            <div class="mc-topo">
              <h3 id="mc-estoque-titulo">{t('merchant.stock')}</h3>
              <span class="mc-renova">{glyphIcon('time') ? <img src={glyphIcon('time')} alt="" {...dims(glyphIcon('time'))} /> : null}{refreshText(s.refreshIn)}</span>
            </div>
            {s.areas.length > 1 ? (
              <div class="mc-areas">
                <Choice label={t('bench.stockArea')} value={s.area} options={s.areas.map((a) => a.key)} text={areaName}
                  onChange={(k) => { setPick(null); setSheet(null); setReveal(null); void act({ type: 'shopView', area: k }); }} />
              </div>
            ) : null}
            <div class="mc-prateleira">
              {s.items.map((e) => (
                <button key={`${s.area}:${e.index}`} type="button" class={`mc-peca ${e.bought ? 'vendida' : ''} ${stockPick?.index === e.index ? 'on' : ''}`}
                  aria-label={e.bought ? t('merchant.tile.sold', { name: itemTitle(e.item) }) : t('merchant.offer.aria', { name: itemTitle(e.item), rarity: rarityLabel(e.item), price: fmt(e.price) })}
                  aria-pressed={stockPick?.index === e.index}
                  aria-describedby={hover?.item.id === e.item.id ? 'carta-item' : undefined}
                  onClick={(ev) => {
                    if (e.bought) return;
                    if (canHover()) setPick({ src: 'stock', index: e.index });
                    else tap({ src: 'stock', index: e.index }, ev.currentTarget);
                  }}
                  // dois cliques compram só com mouse: no toque, tocar duas vezes abre e fecha a carta (não pode comprar)
                  onDblClick={() => { if (!e.bought && canHover()) buyStock(e.index); }}
                  onMouseEnter={(ev) => { if (!e.bought) enter(e.item, ev.currentTarget); }} onMouseLeave={leave}
                  onFocus={(ev) => { if (!e.bought) enter(e.item, ev.currentTarget); }} onBlur={leave}>
                  <Cell item={e.item} />
                  <span aria-hidden="true">{e.bought ? <span class="mc-vendida">{t('merchant.sold')}</span> : <Price v={e.price} gold={gold} />}</span>
                </button>
              ))}
              {s.items.length === 0 || s.items.every((e) => e.bought) ? <p class="mc-vazio">{tn('bench.stockEmpty', s.refreshIn)}</p> : null}
            </div>
            <div class="mc-comprar">
              {chosen ? (
                <ActionButton disabled={short}
                  label={short ? `${t('merchant.buy', { name: itemTitle(chosen.item), price: fmt(chosen.price) })}. ${t('merchant.buy.short', { gold: fmt(gold) })}` : undefined}
                  onClick={() => { if (offerPick) buyOffer(offerPick.index); else if (stockPick) buyStock(stockPick.index); }}>
                  {matIcon('gold') ? <img src={matIcon('gold')} alt="" {...dims(matIcon('gold'))} /> : null}
                  <span>{t('merchant.buy', { name: itemTitle(chosen.item), price: fmt(chosen.price) })}</span>
                </ActionButton>
              ) : null}
              {short ? <span id="mc-falta" class="mc-falta">{t('merchant.buy.short', { gold: fmt(gold) })}</span> : null}
              {chosen ? <span class="mc-sub">{t(touch ? 'merchant.pick.hint.touch' : 'merchant.pick.hint')}</span> : null}
            </div>
          </section>

          <InsigniaShelf state={state} />
        </div>

        {s.gamble ? <Gamble state={state} reveal={reveal} onHover={enter} onLeave={leave} hover={hover}
          onBet={async (slot) => { await act({ type: 'gamble', area: s.area, slot }); }} /> : null}
      </section>

      {st ? (
        <section class="numeros" aria-label={t('equip.numbers')}>
          <Numero k="dano" icon={skillIcon('cleave')} label={t('equip.dps')} value={Math.round(st.dps)} delta={preview?.dps ?? 0} />
          <Numero k="vida" icon={glyphIcon('blood')} label={t('equip.life')} value={Math.round(st.life)} delta={preview?.life ?? 0} />
          <Numero k="defesa" icon={itemIcon('tower_shield')} label={t('equip.defense')} value={st.ehp.total} delta={preview?.ehp ?? 0} hint={t('equip.defense.hint')} />
        </section>
      ) : null}

      <Counter state={state} />

      {sheetShown ? (
        <ItemCarta item={sheetShown.item} compare pinned style={place(sheet!.at)} onClose={() => setSheet(null)}>
          <ActionButton disabled={gold < sheetShown.price}
            label={gold < sheetShown.price ? `${t('merchant.buy', { name: itemTitle(sheetShown.item), price: fmt(sheetShown.price) })}. ${t('merchant.buy.short', { gold: fmt(gold) })}` : undefined}
            onClick={() => { if (sheet!.pick.src === 'stock') buyStock(sheet!.pick.index); else buyOffer(sheet!.pick.index); }}>
            {matIcon('gold') ? <img src={matIcon('gold')} alt="" {...dims(matIcon('gold'))} /> : null}
            <span>{t('merchant.buy', { name: itemTitle(sheetShown.item), price: fmt(sheetShown.price) })}</span>
          </ActionButton>
        </ItemCarta>
      ) : hover ? <ItemCarta item={hover.item} compare style={place(hover.at)} /> : null}
    </div>
  );
}

/** A peça numa cela com a borda da raridade (estoque, Errante, resultado da aposta). */
function Cell({ item, small }: { item: ItemView; small?: boolean }) {
  const icon = itemIcon(item.baseId);
  return (
    <span class={`mc-cela r${item.rarity} ${small ? 'pequena' : ''}`} aria-hidden="true">
      {icon ? <img src={icon} alt="" {...dims(icon)} draggable={false} /> : <span class="item-sigla">{names.base(item.baseId).slice(0, 2)}</span>}
      {item.cmp?.better ? <span class="melhor">▲</span> : null}
    </span>
  );
}

/** Etiqueta de preço: a moeda e o valor; em vermelho quando falta ouro. */
function Price({ v, gold }: { v: number; gold: number }) {
  return <span class={`mc-preco ${gold < v ? 'caro' : ''}`}>{matIcon('gold') ? <img src={matIcon('gold')} alt="" {...dims(matIcon('gold'))} /> : null}<b class="num">{fmt(v)}</b></span>;
}

/**
 * Aposta: os espaços com silhueta, a chance de cada raridade em barras (a tabela do espaço, com o Abrasado quando ele pode
 * sair), a garantia de Primoroso em gomos, quantas apostas restam e o botão com o preço. A peça gira entre as cores e para
 * na raridade sorteada (o sorteio é do worker; o giro é só aparência).
 */
function Gamble({ state, reveal, hover, onBet, onHover, onLeave }: {
  state: StateSnapshot; reveal: { item: ItemView; spinning: boolean; n: number } | null; hover: Hover | null;
  onBet: (slot: SlotId) => Promise<void>; onHover: (item: ItemView, el: Element) => void; onLeave: () => void;
}) {
  const gb = state.shop.gamble!;
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const slot = gb.slots.includes(gambleSlot.value) ? gambleSlot.value : gb.slots[0] ?? 'weapon';
  const table = gb.bySlot[slot] ?? { chances: gb.chances, uniqueGuaranteeIn: 0 };
  const gold = state.wallet.gold ?? 0;
  const move = (i: number, dir: number) => {
    const next = (i + dir + gb.slots.length) % gb.slots.length;
    const k = gb.slots[next];
    if (!k) return;
    gambleSlot.value = k;
    refs.current[next]?.focus();
  };
  const filled = gb.exquisiteIn === null ? 0 : gb.exquisiteAt - gb.exquisiteIn;
  return (
    <section class="mc-aposta" aria-labelledby="mc-aposta-titulo">
      <h3 id="mc-aposta-titulo">{t('merchant.gamble')}</h3>
      <p class="mc-sub">{t('merchant.gamble.sub')}</p>
      <div class="mc-espacos" role="radiogroup" aria-label={t('bench.gambleSlot')}>
        {gb.slots.map((k, i) => (
          <button key={k} ref={(el) => { refs.current[i] = el; }} type="button" role="radio" aria-checked={slot === k} tabIndex={slot === k ? 0 : -1}
            class={`mc-espaco ${slot === k ? 'on' : ''}`} aria-label={t(`slot.${k}`)} onClick={() => { gambleSlot.value = k; }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); move(i, 1); }
              else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); move(i, -1); }
            }}>
            {itemIcon(SILHOUETTE[k]) ? <img src={itemIcon(SILHOUETTE[k])} alt="" {...dims(itemIcon(SILHOUETTE[k]))} /> : null}
          </button>
        ))}
      </div>
      <ul class="mc-chances" aria-label={t('bench.gambleChances')}>
        {table.chances.map((c) => (
          <li key={c.rarity} class={`r${c.rarity} ${c.chance === 0 ? 'zero' : ''}`}>
            <span><i aria-hidden="true">{RARITY_SHAPE[c.rarity] ?? '●'}</i> {t(`rarity.${c.rarity}`)}</span>
            <span class="mc-barra" aria-hidden="true"><i style={{ width: `${Math.round(c.chance * 1000) / 10}%` }} /></span>
            <b class="num">{dec1(c.chance * 100)}%</b>
          </li>
        ))}
      </ul>
      {gb.exquisiteIn === null ? <p class="mc-garantia sem">{t('merchant.gamble.noExquisite')}</p> : (
        <div class="mc-garantia">
          <span>★ {gb.exquisiteIn <= 1 ? t('merchant.gamble.guaranteeNow') : t('merchant.gamble.guarantee', { n: gb.exquisiteIn })}</span>
          <span class="mc-gomos" role="meter" aria-valuemin={0} aria-valuemax={gb.exquisiteAt} aria-valuenow={filled}
            aria-label={t('merchant.gamble.meter', { n: filled, m: gb.exquisiteAt })} style={{ gridTemplateColumns: `repeat(${gb.exquisiteAt}, minmax(0, 1fr))` }}>
            {Array.from({ length: gb.exquisiteAt }, (_, i) => <i key={i} class={i < filled ? 'cheio' : ''} />)}
          </span>
        </div>
      )}
      {table.uniqueGuaranteeIn > 0 ? <p class="mc-garantia abrasado">{RARITY_SHAPE[3]} {t('bench.gambleUnique', { n: table.uniqueGuaranteeIn })}</p> : null}
      <p class="mc-sub">{tn('bench.gambleLeft', state.shop.refreshIn, { left: gb.left, max: gb.max })}</p>
      <ActionButton disabled={gb.left <= 0 || gold < gb.price} onClick={() => void onBet(slot)}>
        {matIcon('gold') ? <img src={matIcon('gold')} alt="" {...dims(matIcon('gold'))} /> : null}<span>{t(`merchant.gamble.do.${slot}`, { price: fmt(gb.price) })}</span>
      </ActionButton>
      <div class={`mc-resultado ${reveal ? (reveal.spinning ? 'gira' : `r${reveal.item.rarity}`) : ''}`} aria-live="polite">
        {reveal ? (
          <span key={reveal.n} class="mc-resultado-peca" role="img" tabIndex={0} aria-label={reveal.spinning ? t('merchant.gamble.spinning') : `${itemTitle(reveal.item)} (${rarityLabel(reveal.item)})`}
            aria-describedby={hover?.item.id === reveal.item.id ? 'carta-item' : undefined}
            onMouseEnter={(e) => { if (!reveal.spinning) onHover(reveal.item, e.currentTarget); }} onMouseLeave={onLeave}
            onFocus={(e) => { if (!reveal.spinning) onHover(reveal.item, e.currentTarget); }} onBlur={onLeave}>
            <Cell item={reveal.item} />
            {reveal.spinning ? null : <b class={`mc-resultado-nome r${reveal.item.rarity}`} aria-hidden="true">{RARITY_SHAPE[reveal.item.rarity]} {itemTitle(reveal.item)}</b>}
          </span>
        ) : <span class="mc-sub">{t('merchant.gamble.empty')}</span>}
      </div>
    </section>
  );
}

/** Balcão: comprar materiais, trocar com taxa fixa (conta de ícones) e desmanchar em lote com a Cinza à vista. */
function Counter({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const gold = state.wallet.gold ?? 0;
  return (
    <section class="mc-balcao" aria-label={t('merchant.counter')}>
      <div class="mc-coluna">
        <h3>{t('merchant.counter.buy')}</h3>
        <ul class="mc-linhas">
          {state.vendor.map((v) => {
            const icon = matIcon(v.id);
            return (
              <li key={v.id} class="mc-linha">
                <span class="mc-ic" aria-hidden="true">{icon ? <img src={icon} alt="" {...dims(icon)} /> : null}</span><span class="mc-nome">{t(`vendor.${v.id}`)}</span>
                <button type="button" class="mc-mini" disabled={gold < v.price} aria-label={t('merchant.vendor.aria', { name: t(`vendor.${v.id}`), price: fmt(v.price) })}
                  onClick={() => void act({ type: 'buy', id: v.id })}>
                  {matIcon('gold') ? <img src={matIcon('gold')} alt="" {...dims(matIcon('gold'))} /> : null}<span class="num">{fmt(v.price)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <div class="mc-coluna">
        <h3>{t('merchant.counter.trade')}</h3>
        <ul class="mc-linhas">
          {state.trades.rates.map((r) => (
            <li key={r.id} class="mc-linha mc-troca">
              <span class="mc-conta" aria-hidden="true">
                <b class="num">{fmt(r.give)}</b>{matIcon(r.from) ? <img src={matIcon(r.from)} alt="" {...dims(matIcon(r.from))} /> : null}<span class="mc-seta">→</span>
                <b class="num">{fmt(r.get)}</b>{matIcon(r.to) ? <img src={matIcon(r.to)} alt="" {...dims(matIcon(r.to))} /> : null}
              </span>
              <span class="so-leitor">{t('bench.tradeRate', { give: fmt(r.give), from: names.mat(r.from), get: fmt(r.get), to: names.mat(r.to) })}</span>
              <small class="mc-tem">{t('merchant.trade.have', { n: fmt(r.have) })}</small>
              <button type="button" class="mc-mini" disabled={r.max < 1} onClick={() => void act({ type: 'trade', id: r.id, times: 1 })}>{t('bench.tradeOne')}</button>
              {r.max > 1 ? <button type="button" class="mc-mini" onClick={() => void act({ type: 'trade', id: r.id, times: r.max })}>{t('merchant.trade.all', { n: fmt(r.max) })}</button>
                : <span class="mc-mini-vaga" aria-hidden="true" />}
            </li>
          ))}
        </ul>
      </div>
      <div class="mc-coluna">
        <h3>{t('merchant.counter.scrap')}</h3>
        <ul class="mc-linhas">
          {state.disenchantBatch.map((b) => (
            <li key={b.rarityMax} class="mc-linha">
              <span class="mc-nome">{t(`merchant.scrap.${b.rarityMax}`)}</span><small class="mc-tem">({fmt(b.count)})</small>
              {/* as travadas da faixa ficam: o cadeado com quantas (a regra e a conta vêm do worker) */}
              {b.locked > 0 ? (
                <small class="mc-travadas"><img src={LOCK_ICON} alt="" {...dims(LOCK_ICON)} /><span class="num" aria-hidden="true">{fmt(b.locked)}</span>
                  <span class="so-leitor">{tn('merchant.scrap.locked', b.locked)}</span></small>
              ) : null}
              <button type="button" class="mc-mini" disabled={b.count === 0}
                aria-label={tn('merchant.scrap.aria', b.count, { what: t(`merchant.scrap.${b.rarityMax}`), n: fmt(b.count), ash: fmt(b.ash) })
                  + (b.locked > 0 ? `. ${tn('merchant.scrap.locked', b.locked)}` : '')}
                onClick={() => askConfirm(tn('merchant.scrap.confirm', b.count, { n: fmt(b.count), ash: fmt(b.ash) }), () => void act({ type: 'disenchantAll', rarityMax: b.rarityMax }))}>
                <span class="num">+{fmt(b.ash)}</span>{matIcon('ash') ? <img src={matIcon('ash')} alt="" {...dims(matIcon('ash'))} /> : null}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/**
 * Prateleira de Insígnias (esqueleto prototipo-insignias, vista "Mercador · Prateleira"): uma oferta de cada família por
 * mapa, e a heroína leva uma. Cada oferta diz o que faz e em que skills da barra cabe; embaixo, a troca 3 iguais → 1 à
 * escolha. Ofertas, preço, se a da rodada já foi levada, onde cabe e as contas da troca vêm do worker (`shop.shelf`,
 * `trades.insignia`); a tela só desenha e manda `buyShelf` e `trade`.
 */
function InsigniaShelf({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const { sfx } = useRuntime();
  const gold = state.wallet.gold ?? 0;
  const sh = state.shop.shelf;
  const short = gold < sh.price;
  const buy = (index: number) => void act({ type: 'buyShelf', index }).then((r) => { if (r.ok) sfx?.play('material'); });
  // fora do retrato o texto da oferta encolhe com reticências (o cartão cabe inteiro na coluna); o título dá tudo no mouse e
  // um toque (ou clique, ou Enter) no texto abre o resto, para o toque ler sem dica de mouse
  const [whole, setWhole] = useState<string | null>(null);
  if (sh.offers.length === 0) return null;
  return (
    <section class="mc-insignias" aria-labelledby="mc-ins-titulo">
      <div class="mc-topo">
        <h3 id="mc-ins-titulo">{t('merchant.shelf')}</h3>
        <span class="mc-renova">{glyphIcon('time') ? <img src={glyphIcon('time')} alt="" {...dims(glyphIcon('time'))} /> : null}{t(sh.sold ? 'merchant.shelf.sold' : 'merchant.shelf.round')}</span>
      </div>
      <ul class="mc-ins-ofertas">
        {sh.offers.map((o, i) => {
          const name = names.ins(o.id);
          const why = sh.sold ? t('merchant.shelf.taken') : short ? t('merchant.buy.short', { gold: fmt(gold) }) : null;
          const desc = t(`ins.${o.id}.desc`, paramText(o.params));
          const fits = o.fits.length ? t('merchant.shelf.fits', { list: o.fits.map((id) => names.skill(id)).join(', ') }) : t('merchant.shelf.fitsNone');
          return (
            <li key={o.id} class={`mc-ins-oferta fam-${o.family} ${sh.sold ? 'levada' : ''}`} title={`${name}\n${desc}\n${fits}`}>
              <MedalArt id={o.id} family={o.family} />
              <b class="mc-ins-nome">{name}</b>
              <span class="mc-ins-fam">{t(`ins.family.${o.family}`)}</span>
              <button type="button" class={`mc-ins-texto ${whole === o.id ? 'inteira' : ''}`} aria-expanded={whole === o.id}
                onClick={() => setWhole(whole === o.id ? null : o.id)}>
                <span class="mc-ins-diz">{desc}</span>
                <span class={`mc-ins-cabe ${o.fits.length ? '' : 'nenhuma'}`}>{fits}</span>
              </button>
              <button type="button" class="mc-mini mc-ins-comprar" disabled={sh.sold || short}
                aria-label={`${t('merchant.shelf.buy.aria', { name, price: fmt(sh.price) })}${why ? `. ${why}` : ''}`}
                onClick={() => buy(i)}>
                {sh.sold ? <span>{t('merchant.shelf.taken')}</span> : <>{matIcon('gold') ? <img src={matIcon('gold')} alt="" {...dims(matIcon('gold'))} /> : null}<span class="num">{fmt(sh.price)}</span></>}
              </button>
            </li>
          );
        })}
      </ul>
      <InsigniaSwap state={state} />
    </section>
  );
}

/** O medalhão da oferta, só desenho (o mesmo metal e arte do kit da F10; quem compra é o botão da oferta). */
function MedalArt({ id, family }: { id: string; family: InsigniaFamily }) {
  const art = insigniaArt(id, 64);
  return (
    <span class={`ins-medalhao m64 fam-${family}${art ? '' : ' provisoria'} mc-ins-arte`} aria-hidden="true">
      <img class="arte" src={art ?? insigniaGlyph(id)} alt="" {...dims(art ?? insigniaGlyph(id))} />
    </span>
  );
}

/** Troca 3 iguais → 1 à escolha, com os medalhões do kit: escolhe a que dá e a que recebe; o botão diz as duas. */
function InsigniaSwap({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const ins = state.trades.insignia;
  const family = new Map(ins.all.map((x) => [x.id, x.family]));
  const count = new Map(ins.owned.map((x) => [x.id, x.count]));
  const ready = ins.owned.filter((x) => x.max > 0);
  const [pickFrom, setFrom] = useState<string | null>(null);
  const [pickTo, setTo] = useState<string | null>(null);
  const from = ready.find((x) => x.id === pickFrom)?.id ?? ready[0]?.id ?? null;
  const to = pickTo && pickTo !== from && family.has(pickTo) ? pickTo : null;
  const medal = (id: string): MedalItem => ({ id, family: family.get(id) ?? 'force', count: count.get(id) ?? 0, reason: null, gain: null, swaps: null });
  const giveText = t('bench.tradeIns.give', { n: ins.give });
  return (
    <div class="mc-ins-troca">
      <h4>{t('bench.tradeIns', { n: ins.give })}</h4>
      {from ? (
        <>
          <div class="mc-ins-lado" role="group" aria-label={giveText}>
            <span class="mc-ins-rot">{giveText}</span>
            <div class="mc-ins-medalhoes">
              {ready.map((x) => <Medalhao key={x.id} size={32} item={medal(x.id)} selected={x.id === from} onSelect={() => { setFrom(x.id); setTo(null); }} />)}
            </div>
          </div>
          <span class="mc-seta" aria-hidden="true">→</span>
          <div class="mc-ins-lado" role="group" aria-label={t('bench.tradeIns.get')}>
            <span class="mc-ins-rot">{t('bench.tradeIns.get')}</span>
            <div class="mc-ins-medalhoes">
              {ins.all.filter((x) => x.id !== from).map((x) => <Medalhao key={x.id} size={32} item={medal(x.id)} selected={x.id === to} onSelect={() => setTo(x.id)} />)}
            </div>
          </div>
          <Button primary disabled={!to} onClick={() => { if (to) void act({ type: 'trade', id: 'insignia', times: 1, from, to }).then((r) => { if (r.ok) setTo(null); }); }}>
            {to ? t('merchant.ins.swap', { n: ins.give, from: names.ins(from), to: names.ins(to) }) : t('merchant.ins.pickTo')}
          </Button>
        </>
      ) : <p class="mc-vazio">{t('bench.tradeIns.none', { n: ins.give })}</p>}
    </div>
  );
}

/** Nome da área do estoque: zona da campanha ou Círculo (c3 → "Círculo III"). */
function areaName(key: string): string {
  return key.startsWith('c') ? t('maps.circle', { n: roman(Number(key.slice(1))) }) : names.zone(key);
}

function refreshText(n: number): string {
  return n <= 1 ? t('merchant.refresh1') : t('merchant.refresh', { n });
}

/** Carta ao lado da peça, dentro da tela, sem cobri-la; na metade de baixo da tela, cresce para cima. */
function place(r: DOMRect): Record<string, string> {
  const w = typeof innerWidth === 'number' ? innerWidth : 1440;
  const h = typeof innerHeight === 'number' ? innerHeight : 900;
  const left = r.right + 10 + 320 <= w - 8 ? r.right + 10 : Math.max(8, r.left - 330);
  // a altura que sobra da tela a partir de onde a carta começa (com a carta presa e o botão, ela passava da borda de baixo
  // no tablet deitado); em pé a carta presa vira folha embaixo pelo CSS, que já limita a altura
  const sheet = typeof document !== 'undefined' && document.documentElement.classList.contains('retrato');
  if (r.top > h * 0.55) {
    const bottom = Math.max(8, h - r.bottom);
    return sheet ? { left: `${left}px`, bottom: `${bottom}px` } : { left: `${left}px`, bottom: `${bottom}px`, maxHeight: `${h - bottom - 8}px` };
  }
  const top = Math.max(8, r.top);
  return sheet ? { left: `${left}px`, top: `${top}px` } : { left: `${left}px`, top: `${top}px`, maxHeight: `${h - top - 8}px` };
}
