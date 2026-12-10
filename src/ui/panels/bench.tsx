import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import type { BenchView, ItemView, StateSnapshot } from '../../bridge/snapshots';
import type { Command } from '../../bridge/protocol';
import type { SlotId } from '../../data/schemas';
import { fmt, names, t } from '../../i18n';
import { Button, Choice, ItemCard, ItemSlot, MaterialList, TierBadge } from '../kit';
import { RARITY_SHAPE, affixText, dec1, roman, signedPct } from '../format';
import { matIcon } from '../icons';
import { useAct, useSfx } from '../runtime';

/**
 * Bancada (docs/analise-bancada.md): uma decisão por vez. À esquerda o item, no centro a bigorna com o item e o
 * antes → depois, à direita as ferramentas com quanto o jogador tem e a prévia da escolhida. Mercador e Receitas
 * ficam em abas próprias. Todos os números (custos, chances, base depois da Têmpera, ganho) vêm do worker.
 */
type BenchTab = 'forge' | 'vendor' | 'recipes';
type Tool = 'polish' | 'temper' | 'ascension' | 'reforge' | 'refine';
/** Da mais segura para a que troca tudo; Afinar (dirigida, gasta Calor) por último. */
const TOOLS: readonly Tool[] = ['polish', 'temper', 'ascension', 'reforge', 'refine'];
const TOOL_MAT: Record<Tool, string> = { polish: 'polish', temper: 'ash', ascension: 'ascension', reforge: 'reforge', refine: 'ash' };
/** A última ferramenta usada fica escolhida na próxima vez (preferência da tela, não estado de jogo). */
const lastTool = signal<Tool>('polish');
/** Afixo escolhido para Afinar (na lista do item). */
const refineTarget = signal<string | null>(null);
/** Para testes: volta à ferramenta inicial. */
export function resetBenchTool(): void {
  lastTool.value = 'polish';
  refineTarget.value = null;
}

export function BenchPanel({ state }: { state: StateSnapshot }) {
  const [tab, setTab] = useState<BenchTab>('forge');
  const tabs: BenchTab[] = ['forge', 'vendor', 'recipes'];
  return (
    <div class="bancada">
      <div class="sk-abas" role="tablist">
        {tabs.map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} class={`sk-aba ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>
            {t(`bench.tab.${k}`)}
          </button>
        ))}
      </div>
      {tab === 'forge' ? <ForgeTab state={state} /> : tab === 'vendor' ? <VendorTab state={state} /> : <RecipesTab />}
    </div>
  );
}

// ─────────────────────────────── Forjar ───────────────────────────────

function ForgeTab({ state }: { state: StateSnapshot }) {
  const b = state.bench;
  // A chave muda quando o conteúdo do item muda: o cartão remonta, os afixos se revelam um a um e, se foi uma forja
  // (há antes → depois), a martelada toca. Não depende da ordem em que chegam a resposta e o estado novo.
  const sig = b ? `${b.item.id}:${b.item.temper}:${[...b.item.implicits, ...b.item.affixes].map((a) => `${a.id}${a.tier}${a.value}`).join()}` : '';
  return (
    <div class="bc-forja">
      <ItemPicker state={state} selected={b?.item.id ?? null} />
      <section class="bc-bigorna" aria-label={t('bench.anvil')}>
        {matIcon('anvil') ? <img class="bc-bigorna-arte" src={matIcon('anvil')} alt="" /> : null}
        {b ? (
          <>
            <div key={sig} class={`bc-peca ${b.last ? 'golpe' : ''}`}>
              <ItemCard item={b.item} equipped={b.equipped} />
              <i class="bc-faiscas" aria-hidden="true" />
            </div>
            <HeatBar item={b.item} kindle={b.recipes.find((r) => r.id === 'kindle') ?? null} />
            {lastTool.value === 'refine' || lastTool.value === 'reforge' ? <AffixActions b={b} tool={lastTool.value} /> : null}
            {b.last ? <BeforeAfter b={b} /> : null}
          </>
        ) : <p class="muted bc-vazio">{t('bench.pick')}</p>}
      </section>
      {b ? <Tools b={b} /> : null}
    </div>
  );
}

function ItemPicker({ state, selected }: { state: StateSnapshot; selected: string | null }) {
  const act = useAct();
  const pick = (id: string) => void act({ type: 'benchSelect', itemId: id });
  const equipped = Object.values(state.equipment).filter((x): x is ItemView => !!x);
  const bag = state.inventory.toSorted((a, b) => b.rarity - a.rarity || b.ilvl - a.ilvl);
  return (
    <section class="bc-itens" aria-label={t('bench.items')}>
      <h3>{t('bench.equippedItems')}</h3>
      <div class="bc-grade">
        {equipped.map((it) => <ItemSlot key={it.id} item={it} selected={selected === it.id} onClick={() => pick(it.id)} />)}
      </div>
      <h3>{t('bench.bagItems', { n: bag.length })}</h3>
      <div class="bc-grade">
        {bag.map((it) => <ItemSlot key={it.id} item={it} selected={selected === it.id} onClick={() => pick(it.id)} />)}
      </div>
    </section>
  );
}

/**
 * Calor do item: quanto ainda dá para Afinar e prender com Grampo. Quando falta Calor, "Avivar" devolve o Calor cheio
 * por ouro (o preço dobra a cada vez no mesmo item; custo e motivo vêm do worker).
 */
function HeatBar({ item, kindle }: { item: ItemView; kindle: BenchView['recipes'][number] | null }) {
  const act = useAct();
  const frac = item.heatMax > 0 ? item.heat / item.heatMax : 0;
  const gold = kindle?.costs.find((c) => c.kind === 'gold')?.amount ?? 0;
  const show = kindle !== null && item.rarity > 0 && item.heat < item.heatMax;
  return (
    <div class="bc-calor-linha">
      <div class={`bc-calor ${item.heat === 0 ? 'frio' : ''}`} role="meter" aria-valuemin={0} aria-valuemax={item.heatMax} aria-valuenow={item.heat} aria-label={t('bench.heat')}>
        <span>{t('bench.heat')}</span>
        <i aria-hidden="true"><b style={{ width: `${Math.round(frac * 100)}%` }} /></i>
        <small class="num">{item.heat}/{item.heatMax}</small>
      </div>
      {show ? (
        <Button small disabled={!kindle.ok} title={kindle.reason ? t(kindle.reason) : t('recipeDesc.kindle')}
          onClick={() => void act({ type: 'craft', recipe: 'kindle', itemId: item.id })}>
          {t('bench.kindle', { gold: fmt(gold) })}
        </Button>
      ) : null}
    </div>
  );
}

/** Ações na linha de cada afixo: escolher o afixo para Afinar ou prender com o Grampo antes da Reforja. */
function AffixActions({ b, tool }: { b: BenchView; tool: 'refine' | 'reforge' }) {
  const act = useAct();
  return (
    <ul class="bc-afixos" role={tool === 'refine' ? 'radiogroup' : 'list'} aria-label={t(tool === 'refine' ? 'bench.pickAffix' : 'bench.clampTitle')}>
      {b.item.affixes.map((a) => {
        if (tool === 'refine') {
          const r = b.refine.find((x) => x.affixId === a.id);
          const on = refineTarget.value === a.id;
          return (
            <li key={a.id}>
              <button type="button" role="radio" aria-checked={on} class={`bc-afixo ${on ? 'on' : ''} ${r?.ok ? '' : 'falta'}`}
                title={r?.reason ? t(r.reason) : undefined} onClick={() => { refineTarget.value = a.id; }}>
                <span>{affixText(a)}</span>
                <small class="num">{r?.reason === 'craft.err.tierCap' || !r || r.toTier < 1 ? t('bench.atCap', { t: a.tier }) : `T${a.tier} → T${r.toTier}`}</small>
              </button>
            </li>
          );
        }
        const held = b.item.clamp === a.id;
        return (
          <li key={a.id}>
            <div class={`bc-afixo ${held ? 'on' : ''}`}>
              <span>{affixText(a)}</span>
              <Button small primary={held} onClick={() => void act({ type: 'setClamp', itemId: b.item.id, affixId: held ? null : a.id })}>
                {t(held ? 'bench.clamped' : 'bench.clamp')}
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Tools({ b }: { b: BenchView }) {
  const act = useAct();
  const play = useSfx();
  const tool = lastTool.value;
  // Afinar depende do afixo escolhido: custo, pode ou não e motivo vêm da linha desse afixo.
  const target = tool === 'refine' ? b.refine.find((x) => x.affixId === refineTarget.value) ?? null : null;
  const base = b.recipes.find((r) => r.id === tool);
  const rec = tool === 'refine'
    ? (target ? { ok: target.ok, reason: target.reason, costs: target.costs } : { ok: false, reason: 'craft.err.noTarget', costs: base?.costs ?? [] })
    : base;
  const use = async () => {
    if (!rec) return;
    const cmd: Command = { type: 'craft', recipe: tool, itemId: b.item.id, ...(target ? { affixId: target.affixId } : {}) };
    const r = await act(cmd);
    if (r.ok) play(tool === 'temper' ? 'material' : 'drop1');
  };
  return (
    <section class="bc-ferramentas" aria-label={t('bench.tools')}>
      <div class="bc-lista" role="radiogroup" aria-label={t('bench.tools')}>
        {TOOLS.map((id) => {
          const r = b.recipes.find((x) => x.id === id);
          if (!r) return null;
          const mat = r.costs.find((c) => c.kind === TOOL_MAT[id]);
          const icon = matIcon(TOOL_MAT[id]);
          return (
            <button key={id} type="button" role="radio" aria-checked={tool === id}
              class={`bc-ferramenta ${tool === id ? 'on' : ''} ${r.ok ? '' : 'falta'}`}
              aria-label={`${t(`recipe.${id}`)}, ${t('bench.have', { n: fmt(mat?.have ?? 0) })}`}
              onClick={() => { lastTool.value = id; }}>
              <span class="bc-icone" aria-hidden="true">{icon ? <img src={icon} alt="" /> : <i>{t(`recipe.${id}`).slice(0, 1)}</i>}</span>
              <b>{t(`recipe.${id}`)}</b>
              <small class="num">{t('bench.have', { n: fmt(mat?.have ?? 0) })}</small>
            </button>
          );
        })}
      </div>
      {rec ? (
        <div class="bc-previa" aria-live="polite">
          <ToolPreview b={b} tool={tool} />
          <p class="bc-custo">
            {rec.costs.map((c) => (
              <span key={c.kind} class={c.have >= c.amount ? '' : 'neg'}>
                {matIcon(c.kind) ? <img src={matIcon(c.kind)} alt="" /> : null}{fmt(c.amount)} {names.mat(c.kind)}
              </span>
            ))}
          </p>
          <Button primary disabled={!rec.ok} onClick={() => void use()}>{t('bench.use', { tool: t(`recipe.${tool}`) })}</Button>
          {rec.reason ? <p class="neg small">{t(rec.reason)}</p> : null}
        </div>
      ) : null}
    </section>
  );
}

function ToolPreview({ b, tool }: { b: BenchView; tool: Tool }) {
  switch (tool) {
    case 'temper': {
      if (!b.temper) return <p>{t('bench.prev.temperMax')}</p>;
      const { before, after } = b.temper;
      return (
        <div>
          <p>{t('bench.prev.temper', { from: b.item.temper, to: b.item.temper + 1 })}</p>
          <ul class="bc-mudanca">
            {before.dmg && after.dmg ? <li>{t('bench.prev.dmg', { a: `${dec1(before.dmg[0])}–${dec1(before.dmg[1])}`, b: `${dec1(after.dmg[0])}–${dec1(after.dmg[1])}` })}</li> : null}
            {before.armor !== undefined && after.armor !== undefined ? <li>{t('bench.prev.armor', { a: dec1(before.armor), b: dec1(after.armor) })}</li> : null}
            {before.life !== undefined && after.life !== undefined ? <li>{t('bench.prev.life', { a: dec1(before.life), b: dec1(after.life) })}</li> : null}
          </ul>
        </div>
      );
    }
    case 'polish': {
      const all = [...b.item.implicits, ...b.item.affixes];
      return (
        <div>
          <p>{t('bench.prev.polish')}</p>
          <ul class="bc-chances">
            {all.map((a) => {
              const p = b.polish.find((x) => x.id === a.id)?.improve ?? 0;
              return (
                <li key={a.id}>
                  <span>{affixText(a)}</span>
                  <i class="bc-barra" style={{ width: `${Math.round(p * 100)}%` }} aria-hidden="true" />
                  <b class="num">{Math.round(p * 100)}%</b>
                </li>
              );
            })}
          </ul>
        </div>
      );
    }
    case 'ascension':
      return (
        <div>
          <p>{b.ascension ? (b.ascension.rarityTo > b.item.rarity
            ? t('bench.prev.ascension', { rarity: t(`rarity.${b.ascension.rarityTo}`) })
            : t('bench.prev.ascensionAdd')) : t('craft.err.full')}</p>
          <Pool b={b} />
        </div>
      );
    case 'reforge': {
      const held = b.item.affixes.find((a) => a.id === b.item.clamp);
      return (
        <div>
          <p>{b.reforge ? t('bench.prev.reforge', { lose: b.reforge.lose, min: b.reforge.min, max: b.reforge.max }) : t('craft.err.needMagic')}</p>
          {b.reforge ? <p class="bc-dica">{held
            ? t('bench.prev.clampOn', { affix: affixText(held), lo: b.heatCost.clamp[0], hi: b.heatCost.clamp[1] })
            : t('bench.prev.clampHint')}</p> : null}
          <Pool b={b} />
        </div>
      );
    }
    case 'refine':
      return (
        <div>
          <p>{t('bench.prev.refine', { cap: b.item.bestTier, lo: b.heatCost.refine[0], hi: b.heatCost.refine[1], heat: b.item.heat })}</p>
          {refineTarget.value && b.refine.some((x) => x.affixId === refineTarget.value) ? null : <p class="bc-dica">{t('bench.prev.refinePick')}</p>}
        </div>
      );
  }
}

function Pool({ b }: { b: BenchView }) {
  if (!b.preview.pool.length) return null;
  return (
    <details class="bc-pool">
      <summary>{t('bench.pool')}</summary>
      <p class="small">{t('bench.tiers', { t: b.preview.bestTier })}: {b.preview.tiers.map((x) => (
        <span key={x.tier} class="tier-chance"><TierBadge tier={x.tier} /> {Math.round(x.chance * 100)}%</span>
      ))}</p>
      <ul class="pool">
        {b.preview.pool.map((p) => <li key={p.id}><span>{t(`stat.${p.stat}`, { v: '#' })}</span> <b>{dec1(p.chance * 100)}%</b></li>)}
      </ul>
    </details>
  );
}

/** Última forja: o item como era e como ficou, e o ganho (equipado) ou a comparação com o equipado (bolsa). */
function BeforeAfter({ b }: { b: BenchView }) {
  const last = b.last!;
  const gain = b.equipped && last.dps !== null && last.ehp !== null
    ? t('bench.gain', { dps: signedPct(last.dps), ehp: signedPct(last.ehp) })
    : b.item.cmp && last.before.cmp
      ? t('bench.gainBag', { a: signedPct(last.before.cmp.dps), b: signedPct(b.item.cmp.dps) })
      : null;
  return (
    <div class="bc-antes-depois">
      <h3>{t('bench.result', { recipe: t(`recipe.${last.recipe}`) })}</h3>
      {gain ? <p class={`bc-ganho num ${(last.dps ?? 0) >= 0 ? 'pos' : 'neg'}`}>{gain}</p> : null}
      <div class="bc-comparar">
        <div><h4>{t('bench.before')}</h4><ItemCard item={last.before} compact /></div>
        <div><h4>{t('bench.after')}</h4><ItemCard item={b.item} compact /></div>
      </div>
    </div>
  );
}

// ─────────────────────────────── Mercador e Receitas ───────────────────────────────

function VendorTab({ state }: { state: StateSnapshot }) {
  const act = useAct();
  return (
    <div class="bc-mercador">
      <section>
        <h3>{t('bench.vendor')}</h3>
        <ul class="vendor">
          {state.vendor.map((v) => (
            <li key={v.id} class="row gap">
              <span class="bc-icone" aria-hidden="true">{matIcon(v.id) ? <img src={matIcon(v.id)} alt="" /> : null}</span>
              <span>{t(`vendor.${v.id}`)}</span>
              <b class="num">{fmt(v.price)} {names.mat('gold')}</b>
              <Button small disabled={(state.wallet.gold ?? 0) < v.price} onClick={() => void act({ type: 'buy', id: v.id as 'polish' | 'reforge' | 'ascension' | 'insignia' })}>{t('bench.buy')}</Button>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3>{t('bench.wallet')}</h3>
        <MaterialList wallet={state.wallet} />
      </section>
      {state.merchant ? <Wanderer state={state} /> : null}
      <Stock state={state} />
      {state.shop.gamble ? <Gamble state={state} /> : null}
      <Trades state={state} />
      <section>
        <h3>{t('recipe.disenchant')}</h3>
        <p class="small muted">{t('recipeDesc.disenchant')}</p>
        <div class="row wrap gap">
          <Button small onClick={() => void act({ type: 'disenchantAll', rarityMax: 0 })}>{t('bench.disenchantAll')} ({t('rarity.0')})</Button>
          <Button small onClick={() => void act({ type: 'disenchantAll', rarityMax: 1 })}>{t('bench.disenchantAll')} ({t('rarity.1')})</Button>
        </div>
      </section>
    </div>
  );
}

/** Mercador Errante do mapa em andamento: as 3 ofertas com preço; somem quando o mapa acaba. */
function Wanderer({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const offers = state.merchant?.offers ?? [];
  const gold = state.wallet.gold ?? 0;
  return (
    <section class="bc-errante">
      <h3>{t('bench.wanderer')}</h3>
      <p class="small muted">{t('bench.wandererHint')}</p>
      <ul class="bc-errante-ofertas">
        {offers.map((o) => (
          <li key={o.index} class={o.bought ? 'vendida' : ''}>
            {o.item ? <ItemCard item={o.item} compact /> : (
              <p class="bc-errante-cinza">
                {matIcon('ash') ? <img src={matIcon('ash')} alt="" /> : null}{t('bench.wandererAsh', { n: fmt(o.amount) })}
              </p>
            )}
            <Button small primary disabled={o.bought || gold < o.price} onClick={() => void act({ type: 'merchantBuy', index: o.index })}>
              {o.bought ? t('bench.soldOut') : t('bench.stockBuy', { price: fmt(o.price) })}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Nome da área do estoque: zona da campanha ou Círculo (c3 → "Círculo III"). */
function areaName(key: string): string {
  return key.startsWith('c') ? t('maps.circle', { n: roman(Number(key.slice(1))) }) : names.zone(key);
}

/**
 * Estoque da área: itens Encantados e Primorosos do nível dela, renovados por mapas jogados (nunca pelo relógio). Clicar
 * numa peça mostra o cartão e a comparação com o equipado; o preço e tudo o que aparece vêm do worker.
 */
function Stock({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const s = state.shop;
  const [pick, setPick] = useState<number | null>(null);
  const sel = s.items.find((e) => e.index === pick && !e.bought) ?? s.items.find((e) => !e.bought) ?? null;
  const gold = state.wallet.gold ?? 0;
  return (
    <section class="bc-estoque">
      <h3>{t('bench.stock', { area: areaName(s.area) })}</h3>
      <p class="small muted">{t('bench.stockHint', { n: s.refreshIn })}</p>
      {s.areas.length > 1 ? (
        <Choice label={t('bench.stockArea')} value={s.area} options={s.areas.map((a) => a.key)} text={areaName}
          onChange={(k) => { setPick(null); void act({ type: 'shopView', area: k }); }} />
      ) : null}
      <div class="bc-estoque-grade">
        {s.items.map((e) => (
          <div key={`${s.area}:${e.index}`} class={`bc-estoque-peca ${e.bought ? 'vendida' : ''}`}>
            <ItemSlot item={e.item} selected={sel?.index === e.index} onClick={() => setPick(e.index)} />
            <small class="num">{e.bought ? t('bench.soldOut') : `${fmt(e.price)}`}</small>
          </div>
        ))}
      </div>
      {sel ? (
        <div class="bc-estoque-escolha">
          <ItemCard item={sel.item} compact />
          <Button primary disabled={gold < sel.price} onClick={() => void act({ type: 'shopBuy', area: s.area, index: sel.index })}>
            {t('bench.stockBuy', { price: fmt(sel.price) })}
          </Button>
        </div>
      ) : <p class="small muted">{t('bench.stockEmpty', { n: s.refreshIn })}</p>}
    </section>
  );
}

/**
 * Aposta: o jogador escolhe o espaço, vê a chance de cada raridade e paga em ouro do jogo; a raridade sai no sorteio.
 * Só à mão (a lista de compras não aposta). Chances, preço e limite vêm do worker (a mesma tabela do sorteio).
 */
function Gamble({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const gb = state.shop.gamble;
  const [slot, setSlot] = useState<SlotId>('weapon');
  if (!gb) return null;
  const pick = gb.slots.includes(slot) ? slot : gb.slots[0] ?? 'weapon';
  const gold = state.wallet.gold ?? 0;
  return (
    <section class="bc-aposta">
      <h3>{t('bench.gamble', { area: areaName(state.shop.area) })}</h3>
      <p class="small muted">{t('bench.gambleHint')}</p>
      <div class="field">
        <span>{t('bench.gambleSlot')}</span>
        <Choice label={t('bench.gambleSlot')} value={pick} options={gb.slots} text={(s) => t(`slot.${s}`)} onChange={setSlot} />
      </div>
      <ul class="bc-aposta-chances" aria-label={t('bench.gambleChances')}>
        {(gb.bySlot[pick]?.chances ?? gb.chances).map((c) => (
          <li key={c.rarity} class={`rarity-${c.rarity} ${c.chance === 0 ? 'zero' : ''}`}>
            <span><i aria-hidden="true">{RARITY_SHAPE[c.rarity] ?? '●'}</i> {t(`rarity.${c.rarity}`)}</span><b class="num">{dec1(c.chance * 100)}%</b>
          </li>
        ))}
      </ul>
      {gb.exquisiteIn !== null ? (
        <p class="small bc-aposta-garantia">{gb.exquisiteIn <= 1 ? t('bench.gambleGuaranteeNow') : t('bench.gambleGuarantee', { n: gb.exquisiteIn })}</p>
      ) : null}
      {(gb.bySlot[pick]?.uniqueGuaranteeIn ?? 0) > 0 ? <p class="small rarity-3">{t('bench.gambleUnique', { n: gb.bySlot[pick]?.uniqueGuaranteeIn ?? 0 })}</p> : null}
      <p class="small">{t('bench.gambleLeft', { left: gb.left, max: gb.max, n: state.shop.refreshIn })}</p>
      <Button primary disabled={gb.left <= 0 || gold < gb.price} onClick={() => void act({ type: 'gamble', area: state.shop.area, slot: pick })}>
        {t('bench.gambleDo', { price: fmt(gb.price), slot: t(`slot.${pick}`) })}
      </Button>
    </section>
  );
}

/** Trocas com taxa fixa e visível, sem sorteio: o jogador vê exatamente o que dá e o que recebe. */
function Trades({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const tr = state.trades;
  return (
    <section class="bc-trocas">
      <h3>{t('bench.trades')}</h3>
      <p class="small muted">{t('bench.tradesHint')}</p>
      <ul class="vendor">
        {tr.rates.map((r) => (
          <li key={r.id} class="row gap">
            <span class="bc-icone" aria-hidden="true">{matIcon(r.from) ? <img src={matIcon(r.from)} alt="" /> : null}</span>
            <span>{t('bench.tradeRate', { give: fmt(r.give), from: names.mat(r.from), get: fmt(r.get), to: names.mat(r.to) })}</span>
            <small class="num">{t('bench.have', { n: fmt(r.have) })}</small>
            <Button small disabled={r.max < 1} onClick={() => void act({ type: 'trade', id: r.id, times: 1 })}>{t('bench.tradeOne')}</Button>
            {r.max > 1 ? <Button small onClick={() => void act({ type: 'trade', id: r.id, times: r.max })}>{t('bench.tradeAll', { n: fmt(r.max) })}</Button> : null}
          </li>
        ))}
      </ul>
      <InsigniaTrade state={state} />
    </section>
  );
}

function InsigniaTrade({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const ins = state.trades.insignia;
  const ready = ins.owned.filter((x) => x.max > 0);
  const [pickFrom, setFrom] = useState<string | null>(null);
  const [pickTo, setTo] = useState<string | null>(null);
  const from = ready.find((x) => x.id === pickFrom)?.id ?? ready[0]?.id ?? null;
  const targets = ins.all.filter((id) => id !== from);
  const to = pickTo && targets.includes(pickTo) ? pickTo : targets[0] ?? null;
  return (
    <div class="bc-troca-ins">
      <h4>{t('bench.tradeIns', { n: ins.give })}</h4>
      {from && to ? (
        <>
          <div class="field">
            <span>{t('bench.tradeIns.give', { n: ins.give })}</span>
            <Choice label={t('bench.tradeIns.give', { n: ins.give })} value={from} options={ready.map((x) => x.id)}
              text={(id) => `${names.ins(id)} ×${ready.find((x) => x.id === id)?.count ?? 0}`} onChange={setFrom} />
          </div>
          <div class="field">
            <span>{t('bench.tradeIns.get')}</span>
            <Choice label={t('bench.tradeIns.get')} value={to} options={targets} text={(id) => names.ins(id)} onChange={setTo} />
          </div>
          <Button small primary onClick={() => void act({ type: 'trade', id: 'insignia', times: 1, from, to })}>
            {t('bench.tradeIns.do', { n: ins.give })}
          </Button>
        </>
      ) : <p class="small muted">{t('bench.tradeIns.none', { n: ins.give })}</p>}
    </div>
  );
}

function RecipesTab() {
  return (
    <dl class="journal bc-receitas">
      {[...TOOLS, 'kindle', 'disenchant'].map((r) => (
        <div key={r}>
          <dt>{matIcon(r === 'disenchant' ? 'ash' : TOOL_MAT[r as Tool]) ? <img src={matIcon(r === 'disenchant' ? 'ash' : TOOL_MAT[r as Tool])} alt="" /> : null}{t(`recipe.${r}`)}</dt>
          <dd class="small">{t(`recipeDesc.${r}`)}</dd>
        </div>
      ))}
    </dl>
  );
}
