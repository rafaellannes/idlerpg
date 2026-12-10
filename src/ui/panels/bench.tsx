import type { ComponentChildren } from 'preact';
import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { BenchView, ItemView, StateSnapshot } from '../../bridge/snapshots';
import type { SlotId } from '../../data/schemas';
import { fmt, names, t } from '../../i18n';
import { Button, Choice, ItemCard, ItemCarta, ItemSlot, MaterialList, Numero, UniqueBlock } from '../kit';
import { RARITY_SHAPE, affixRange, affixText, dec1, itemSubtitle, itemTitle, rarityLabel, roman } from '../format';
import { glyphIcon, itemIcon, matIcon, skillIcon } from '../icons';
import { prefs } from '../prefs';
import { useAct, useSfx } from '../runtime';
import { canHover, isTouch } from '../touch';

/**
 * Bancada (Tela do Herói), no desenho do esqueleto aprovado (docs/auditoria/2026-12-10-ui/prototipo-bancada): só a
 * forja. A prateleira de ferramentas à esquerda, a bigorna com a peça e o Calor no meio, a carta da peça e a prévia da
 * ferramenta à direita, os três números da heroína na coluna e as peças embaixo. Pegar a ferramenta e bater na peça:
 * clicar na peça (ou no botão da prévia) usa a ferramenta; no Afinar, clicar no afixo que pulsa. Custos, chances, Calor,
 * a prévia da Têmpera e o resultado nos três números vêm prontos do worker (`state.bench`).
 */
type Tool = 'polish' | 'temper' | 'ascension' | 'reforge' | 'refine';
/** Da mais segura para a que troca tudo; Afinar (dirigida, gasta Calor) por último. */
const TOOLS: readonly Tool[] = ['polish', 'temper', 'ascension', 'reforge', 'refine'];
const TOOL_MAT: Record<Tool, string> = { polish: 'polish', temper: 'ash', ascension: 'ascension', reforge: 'reforge', refine: 'ash' };
/** Materiais ao lado do título, na ordem da prateleira. */
const POCKET = ['polish', 'ash', 'ascension', 'reforge', 'gold'] as const;
/** Faíscas da martelada: ângulo (graus, para cima) e distância de cada uma. */
const SPARKS: readonly [number, number][] = [[200, 70], [215, 95], [232, 60], [248, 104], [262, 78], [276, 110], [290, 66], [304, 98], [318, 74], [334, 90], [190, 52], [350, 58]];
/** Tempo em que o resultado da forja fica à mostra nos três números (ms). */
const RESULT_MS = 2600;

/** A última ferramenta usada fica escolhida na próxima vez (preferência da tela, não estado de jogo). */
const lastTool = signal<Tool>('polish');
/** Mercador antigo aberto dentro da Bancada (provisório, até o Mercador ganhar a tela própria no trilho). */
const vendorOpen = signal(false);
/** Para testes: volta à ferramenta inicial e fecha o Mercador. */
export function resetBenchTool(): void {
  lastTool.value = 'polish';
  vendorOpen.value = false;
}

export function BenchPanel({ state }: { state: StateSnapshot }) {
  // sair da Bancada fecha o Mercador: ao voltar, a tela abre na forja
  useEffect(() => () => { vendorOpen.value = false; }, []);
  if (vendorOpen.value) {
    return (
      <div class="bc-velho">
        <div class="bc-velho-topo"><Button small onClick={() => { vendorOpen.value = false; }}>{t('bench.vendorBack')}</Button></div>
        <div class="bc-velho-corpo"><VendorTab state={state} /></div>
      </div>
    );
  }
  return <Forge state={state} />;
}

/** Materiais da forja e o ouro, ao lado do título da tela. */
export function BenchPocket({ state }: { state: StateSnapshot }) {
  const wallet = state.wallet;
  return (
    <span class="bc-bolso" role="list" aria-label={t('bench.pocket')}>
      {POCKET.map((k) => (
        <span key={k} role="listitem" class="bc-bolso-mat">
          {matIcon(k) ? <img src={matIcon(k)} alt="" /> : null}<b class="num" aria-hidden="true">{fmt(wallet[k] ?? 0)}</b>
          <span class="so-leitor">{names.mat(k)}: {fmt(wallet[k] ?? 0)}</span>
        </span>
      ))}
    </span>
  );
}

type Recipe = BenchView['recipes'][number];
type Cost = Recipe['costs'][number];
/** O que está sob o mouse (ou em foco): uma peça embaixo, a peça na bigorna ou o Calor. */
type Hover = { kind: 'item'; item: ItemView; worn: boolean; at: DOMRect } | { kind: 'anvil'; at: DOMRect } | { kind: 'heat'; at: DOMRect }
  | { kind: 'tool'; tool: Tool; at: DOMRect };

function Forge({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const play = useSfx();
  const b = state.bench;
  const tool = lastTool.value;
  const touch = isTouch();
  const [hover, setHover] = useState<Hover | null>(null);
  /** Afixo sob o mouse no Afinar: a prévia mostra o custo dele. */
  const [aim, setAim] = useState<string | null>(null);
  /** Forja (`last.n`) cujo resultado está à mostra: golpe, faíscas, afixos novos e ▲/▼ nos três números. */
  const [shown, setShown] = useState<number | null>(null);
  const [deny, setDeny] = useState(0);

  // Sem peça na bigorna: a arma (ou a primeira peça vestida, ou a da bolsa) sobe sozinha, como no esqueleto.
  const firstId = state.equipment.weapon?.id ?? Object.values(state.equipment).find((x): x is ItemView => !!x)?.id ?? state.inventory[0]?.id ?? null;
  useEffect(() => {
    if (!b && firstId) void act({ type: 'benchSelect', itemId: firstId });
  }, [!!b, firstId]);

  // Forja nova (o contador do worker mudou): mostra o resultado por um tempo; ao abrir a tela, não.
  const n = b?.last?.n ?? null;
  const seen = useRef(n);
  useEffect(() => {
    if (n === null || n === seen.current) { seen.current = n; return; }
    seen.current = n;
    setShown(n);
    const id = setTimeout(() => setShown((x) => (x === n ? null : x)), RESULT_MS);
    return () => clearTimeout(id);
  }, [n]);
  const fresh = b?.last && shown !== null && b.last.n === shown ? b.last : null;

  const recipe = (id: string): Recipe | null => b?.recipes.find((r) => r.id === id) ?? null;
  const toolOk = (id: Tool): boolean => (id === 'refine' ? !!b?.refine.some((r) => r.ok) : !!recipe(id)?.ok);

  const use = async (affixId?: string) => {
    if (!b) return;
    const ok = affixId ? b.refine.find((r) => r.affixId === affixId)?.ok : tool !== 'refine' && recipe(tool)?.ok;
    if (!ok) { setDeny((d) => d + 1); return; }
    setHover(null);
    const r = await act(affixId ? { type: 'craft', recipe: 'refine', itemId: b.item.id, affixId } : { type: 'craft', recipe: tool, itemId: b.item.id });
    if (r.ok) play(tool === 'temper' ? 'material' : 'drop1');
  };
  const pick = (id: string, el: Element) => {
    setHover(null);
    if (b?.item.id !== id) void act({ type: 'benchSelect', itemId: id });
    // em pé, as peças ficam no fim da tela: depois de escolher, a tela volta para a bigorna
    if (document.documentElement.classList.contains('retrato')) el.closest('.janela-corpo')?.scrollTo({ top: 0, behavior: prefs.peek().reduceFx ? 'auto' : 'smooth' });
  };

  const enter = (h: Hover) => { if (canHover()) setHover(h); };
  const leave = () => setHover(null);

  const st = state.stats;
  // Os três números: o resultado da última forja por um tempo; antes de usar, a Têmpera (a única sem sorteio) prevê.
  const delta = fresh?.delta ?? (tool === 'temper' ? b?.temper?.delta ?? null : null);

  return (
    <div class="forja">
      <section class="bc-mesa" aria-label={t('bench.anvil')}>
        <Shelf b={b} wallet={state.wallet} tool={tool} toolOk={toolOk} hover={hover} onHover={enter} onLeave={leave} />
        <div class="bc-bigorna">
          {b ? (
            <button type="button"
              class={`bc-peca r${b.item.rarity} ${tool !== 'refine' && toolOk(tool) ? 'alvo' : ''} ${deny ? `nega b${deny % 2}` : ''}`}
              aria-label={t('bench.anvil.piece', { name: itemTitle(b.item), what: tool === 'refine' ? t(touch ? 'bench.anvil.refineHint.touch' : 'bench.anvil.refineHint') : t(`bench.use.${tool}`) })}
              aria-describedby={hover?.kind === 'anvil' ? 'carta-bancada' : undefined}
              onClick={() => { if (tool !== 'refine') void use(); else setDeny((d) => d + 1); }}
              onMouseEnter={(e) => enter({ kind: 'anvil', at: e.currentTarget.getBoundingClientRect() })} onMouseLeave={leave}
              onFocus={(e) => enter({ kind: 'anvil', at: e.currentTarget.getBoundingClientRect() })} onBlur={leave}>
              {/* a arte remonta a cada forja (o golpe e as faíscas tocam de novo); o botão não, para o foco do teclado ficar nele */}
              <span key={fresh ? `golpe${fresh.n}` : 'parada'} class={`bc-peca-arte ${fresh ? 'golpe' : ''}`} aria-hidden="true">
                {itemIcon(b.item.baseId) ? <img src={itemIcon(b.item.baseId)} alt="" draggable={false} />
                  : <span class="item-sigla">{names.base(b.item.baseId).slice(0, 2)}</span>}
                {fresh ? <span class="bc-faiscas">{SPARKS.map(([a, d], i) => <i key={i} style={{ '--a': `${a}deg`, '--d': `${d}px`, animationDelay: `${(i % 4) * 30}ms` }} />)}</span> : null}
              </span>
            </button>
          ) : <p class="bc-vazio">{t('bench.anvil.empty')}</p>}
          {matIcon('anvil') ? <img class="bc-bigorna-arte" src={matIcon('anvil')} alt="" aria-hidden="true" /> : null}
          {b ? <Heat b={b} tool={tool} onHover={enter} onLeave={leave} /> : null}
        </div>
        <div class="bc-direita">
          {b ? <PieceCard b={b} tool={tool} fresh={fresh} onUse={(id) => void use(id)} onAim={setAim} /> : null}
          {b ? <Preview b={b} tool={tool} aim={aim} touch={touch} ok={tool !== 'refine' && toolOk(tool)} onUse={() => void use()} /> : null}
        </div>
      </section>

      {st ? (
        <section class="numeros" aria-label={t('equip.numbers')}>
          <Numero k="dano" icon={skillIcon('cleave')} label={t('equip.dps')} value={Math.round(st.dps)} delta={delta?.dps ?? 0} />
          <Numero k="vida" icon={glyphIcon('blood')} label={t('equip.life')} value={Math.round(st.life)} delta={delta?.life ?? 0} />
          <Numero k="defesa" icon={itemIcon('tower_shield')} label={t('equip.defense')} value={st.ehp.total} delta={delta?.ehp ?? 0} hint={t('equip.defense.hint')} />
        </section>
      ) : null}

      <Pieces state={state} selected={b?.item.id ?? null} touch={touch} hover={hover} onPick={pick} onHover={enter} onLeave={leave} />

      {hover ? <HoverCard h={hover} b={b} tool={tool} touch={touch} /> : null}
    </div>
  );
}

/** Prateleira: as cinco ferramentas, com o material e quanto há; apagada quando não dá para usar na peça. */
function Shelf({ b, wallet, tool, toolOk, hover, onHover, onLeave }: {
  b: BenchView | null; wallet: Record<string, number>; tool: Tool; toolOk: (id: Tool) => boolean;
  hover: Hover | null; onHover: (h: Hover) => void; onLeave: () => void;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const choose = (id: Tool) => { lastTool.value = id; };
  const move = (i: number, dir: number) => {
    const next = (i + dir + TOOLS.length) % TOOLS.length;
    const id = TOOLS[next];
    if (!id) return;
    choose(id);
    refs.current[next]?.focus();
  };
  return (
    <div class="bc-prateleira" role="radiogroup" aria-label={t('bench.shelf')}>
      {TOOLS.map((id, i) => {
        const mat = TOOL_MAT[id];
        const have = wallet[mat] ?? 0;
        const on = tool === id;
        return (
          <button key={id} ref={(el) => { refs.current[i] = el; }} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1}
            class={`bc-ferr f-${id} ${on ? 'on' : ''} ${b && !toolOk(id) ? 'falta' : ''}`}
            aria-label={t('bench.shelf.aria', { tool: t(`recipe.${id}`), mat: names.mat(mat), n: fmt(have) })}
            aria-describedby={hover?.kind === 'tool' && hover.tool === id ? 'carta-bancada' : undefined}
            onClick={() => choose(id)}
            onMouseEnter={(e) => onHover({ kind: 'tool', tool: id, at: e.currentTarget.getBoundingClientRect() })} onMouseLeave={onLeave}
            onFocus={(e) => onHover({ kind: 'tool', tool: id, at: e.currentTarget.getBoundingClientRect() })} onBlur={onLeave}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); move(i, 1); }
              else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); move(i, -1); }
            }}>
            <span class="bc-ferr-icone" aria-hidden="true">{matIcon(mat) ? <img src={matIcon(mat)} alt="" /> : null}</span>
            <span class="bc-ferr-texto" aria-hidden="true"><b>{t(`recipe.${id}`)}</b><small class="num">{fmt(have)}</small></span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Calor em gomos (um por ponto); o que o próximo uso pode gastar (o teto da faixa do worker) aparece listrado. "Avivar
 * por N" devolve o Calor cheio por ouro (preço e motivo vêm da receita `kindle`).
 */
function Heat({ b, tool, onHover, onLeave }: { b: BenchView; tool: Tool; onHover: (h: Hover) => void; onLeave: () => void }) {
  const act = useAct();
  const it = b.item;
  const kindle = b.recipes.find((r) => r.id === 'kindle') ?? null;
  const gold = kindle?.costs.find((c) => c.kind === 'gold')?.amount ?? 0;
  const spend = tool === 'refine' ? b.heatCost.refine[1] : tool === 'reforge' && it.clamp ? b.heatCost.clamp[1] : 0;
  const cold = it.heatMax <= 0;
  // no máximo 20 gomos (como no esqueleto): com Calor maior, cada gomo vale mais de 1 ponto
  const per = Math.max(1, Math.ceil(it.heatMax / 20));
  const gomos = Math.ceil(it.heatMax / per);
  return (
    <div class={`bc-calor ${it.heat === 0 && !cold ? 'frio' : ''}`}>
      <div class="bc-calor-rotulo"><b>{t('bench.heat')}</b><span>{cold ? t('bench.heat.none') : t('bench.heat.of', { h: it.heat, m: it.heatMax })}</span></div>
      {cold ? null : (
        <div class="bc-chamas" role="meter" aria-valuemin={0} aria-valuemax={it.heatMax} aria-valuenow={it.heat}
          aria-label={`${t('bench.heat.aria', { h: it.heat, m: it.heatMax })}${spend ? `, ${t('bench.heat.next', { n: Math.min(spend, it.heat) })}` : ''}`}
          style={{ gridTemplateColumns: `repeat(${gomos}, minmax(0, 1fr))` }}
          onMouseEnter={(e) => onHover({ kind: 'heat', at: e.currentTarget.getBoundingClientRect() })} onMouseLeave={onLeave}>
          {Array.from({ length: gomos }, (_, i) => <i key={i} class={i * per < it.heat - spend ? 'cheio' : i * per < it.heat ? 'gasta' : ''} />)}
        </div>
      )}
      {kindle && !cold && it.heat < it.heatMax ? (
        <button type="button" class="bc-avivar" disabled={!kindle.ok} aria-describedby="bc-calor-dica"
          onClick={() => void act({ type: 'craft', recipe: 'kindle', itemId: it.id })}>
          {matIcon('gold') ? <img src={matIcon('gold')} alt="" /> : null}<span>{t('bench.kindleFor', { gold: fmt(gold) })}</span>
        </button>
      ) : null}
      <span id="bc-calor-dica" class="so-leitor">{kindle?.reason ? t(kindle.reason) : t('bench.heat.hint')}</span>
    </div>
  );
}

/**
 * A carta da peça: nome na cor da raridade, base, os números da base, os afixos com o tier e a faixa e os espaços
 * livres. Na Reforja, cada afixo tem o Grampo; no Afinar, os que podem subir pulsam e um clique afina.
 */
function PieceCard({ b, tool, fresh, onUse, onAim }: {
  b: BenchView; tool: Tool; fresh: BenchView['last']; onUse: (affixId: string) => void; onAim: (id: string | null) => void;
}) {
  const act = useAct();
  const it = b.item;
  const base = it.base;
  // afixos que mudaram na última forja (para piscar em dourado): os que não existiam iguais antes
  const was = fresh ? new Set(fresh.before.affixes.map((a) => `${a.id}:${a.tier}:${a.value}`)) : null;
  const free = Math.max(0, b.maxAffixes - it.affixes.length);
  return (
    <section class={`bc-carta r${it.rarity}`} aria-labelledby="bc-carta-nome">
      <div class="faixa">
        <h3 class="carta-nome" id="bc-carta-nome"><span aria-hidden="true">{RARITY_SHAPE[it.rarity]}</span> {itemTitle(it)}</h3>
        <div class="carta-base">{rarityLabel(it)} · {itemSubtitle(it) ?? t(`slot.${it.slot}`)} · {t('item.ilvl', { ilvl: it.ilvl })}
          {it.temper > 0 ? <> · {t('item.temper', { n: it.temper })}</> : null}{b.equipped ? <> · <b>{t('item.equipped')}</b></> : null}</div>
      </div>
      {base.dmg || base.armor || base.block || base.life ? (
        <div class="bc-implicito">
          {base.dmg ? <span>{t('item.damage', { lo: dec1(base.dmg[0]), hi: dec1(base.dmg[1]) })} · {t('item.aps', { v: String(base.aps ?? 0).replace('.', ',') })}</span> : null}
          {base.armor ? <span>{t('item.armor', { v: dec1(base.armor) })}</span> : null}
          {base.block ? <span>{t('item.block', { v: base.block })}</span> : null}
          {base.life ? <span>{t('item.lifeBase', { v: dec1(base.life) })}</span> : null}
        </div>
      ) : null}
      <ul class="bc-afixos">
        {it.implicits.map((a) => (
          <li key={a.id} class="bc-afixo implicito">
            <span class="bc-t fx" aria-hidden="true">★</span><span>{affixText(a)} <span class="range">{affixRange(a)}</span></span>
            {tool === 'polish' ? <Chance b={b} id={a.id} /> : <span />}
          </li>
        ))}
        {it.affixes.map((a) => {
          // a classe alterna a cada forja (novo0/novo1) para a animação tocar de novo na mesma linha
          const novo = was && !was.has(`${a.id}:${a.tier}:${a.value}`) ? `novo${(fresh?.n ?? 0) % 2}` : '';
          const tier = <span class={`bc-t t${a.tier}`} aria-hidden="true">T{a.tier}</span>;
          const text = <span>{affixText(a)} <span class="range">{affixRange(a)}</span></span>;
          if (tool === 'refine') {
            const r = b.refine.find((x) => x.affixId === a.id);
            const cap = !r || r.reason === 'craft.err.tierCap' || r.toTier < 1;
            if (r?.ok) {
              return (
                <li key={a.id} class={novo}>
                  <button type="button" class="bc-afixo alvo" aria-label={t('bench.refine.aria', { affix: affixText(a), from: a.tier, to: r.toTier })}
                    onClick={() => onUse(a.id)} onMouseEnter={() => onAim(a.id)} onFocus={() => onAim(a.id)} onMouseLeave={() => onAim(null)} onBlur={() => onAim(null)}>
                    {tier}{text}<small class="bc-sobe">T{a.tier} → T{r.toTier}</small>
                  </button>
                </li>
              );
            }
            return <li key={a.id} class={`bc-afixo ${novo}`}>{tier}{text}<small class="bc-teto">{cap ? t('bench.refine.cap') : ''}</small></li>;
          }
          if (tool === 'reforge') {
            const held = it.clamp === a.id;
            return (
              <li key={a.id} class={`bc-afixo ${held ? 'preso' : ''} ${novo}`}>
                {tier}{text}
                <button type="button" class={`bc-grampo ${held ? 'on' : ''}`} aria-pressed={held} aria-label={t('bench.clamp.aria', { affix: affixText(a) })}
                  onClick={() => void act({ type: 'setClamp', itemId: it.id, affixId: held ? null : a.id })}>
                  {glyphIcon('shield') ? <img src={glyphIcon('shield')} alt="" /> : null}
                </button>
              </li>
            );
          }
          return <li key={a.id} class={`bc-afixo ${novo}`}>{tier}{text}{tool === 'polish' ? <Chance b={b} id={a.id} /> : <span />}</li>;
        })}
        {Array.from({ length: free }, (_, i) => <li key={`livre${i}`} class="bc-afixo livre"><span /><span>{t('bench.free')}</span><span /></li>)}
      </ul>
      {it.unique ? <div class="bc-unico"><UniqueBlock u={it.unique} /></div> : null}
    </section>
  );
}

/** Polimento: a chance de o valor novo do afixo sair maior, ao lado dele na carta (barra e número). */
function Chance({ b, id }: { b: BenchView; id: string }) {
  const p = Math.round((b.polish.find((x) => x.id === id)?.improve ?? 0) * 100);
  return (
    <span class="bc-chance">
      <span class="bc-barrinha" aria-hidden="true"><i style={{ width: `${p}%` }} /></span>
      <b class="num"><span class="so-leitor">{t('bench.chance.aria')} </span>{p}%</b>
    </span>
  );
}

/** A prévia da ferramenta escolhida (o texto da receita com os números do worker), o custo e o botão de usar. */
function Preview({ b, tool, aim, touch, ok, onUse }: { b: BenchView; tool: Tool; aim: string | null; touch: boolean; ok: boolean; onUse: () => void }) {
  const it = b.item;
  const rec = b.recipes.find((r) => r.id === tool) ?? null;
  const target = tool === 'refine' ? b.refine.find((r) => r.affixId === aim) ?? b.refine.find((r) => r.ok) ?? b.refine[0] ?? null : null;
  const costs: Cost[] = tool === 'refine' ? target?.costs ?? [] : rec?.costs ?? [];
  const reason = tool === 'refine' ? (b.refine.some((r) => r.ok) ? null : target?.reason ?? 'craft.err.noAffix') : rec?.reason ?? null;
  let body: ComponentChildren = null;
  switch (tool) {
    case 'polish':
      body = <p>{t('bench.prev.polishNew')} <span class="bc-nota">{t('bench.prev.polishBeside')}</span></p>;
      break;
    case 'temper':
      body = b.temper ? (
        <>
          <p>{t('bench.prev.temper', { from: it.temper, to: it.temper + 1 })}</p>
          {b.temper.before.dmg && b.temper.after.dmg ? <p>{t('bench.prev.dmg', { a: `${dec1(b.temper.before.dmg[0])}–${dec1(b.temper.before.dmg[1])}`, b: `${dec1(b.temper.after.dmg[0])}–${dec1(b.temper.after.dmg[1])}` })}</p> : null}
          {b.temper.before.armor !== undefined && b.temper.after.armor !== undefined ? <p>{t('bench.prev.armor', { a: dec1(b.temper.before.armor), b: dec1(b.temper.after.armor) })}</p> : null}
          {b.temper.before.life !== undefined && b.temper.after.life !== undefined ? <p>{t('bench.prev.life', { a: dec1(b.temper.before.life), b: dec1(b.temper.after.life) })}</p> : null}
          {b.temper.delta ? <p class="bc-nota">{t('bench.prev.temperNumbers')}</p> : null}
        </>
      ) : null;
      break;
    case 'ascension':
      body = b.ascension ? (
        <p>{b.ascension.rarityTo > it.rarity
          ? t('bench.prev.ascensionNew', { rarity: t(`rarity.${b.ascension.rarityTo}`) })
          : t('bench.prev.ascensionAddNew')}</p>
      ) : null;
      break;
    case 'reforge': {
      const held = it.affixes.find((a) => a.id === it.clamp);
      body = b.reforge ? (
        <>
          <p>{held ? t('bench.prev.reforgeHeld', { affix: affixText(held), min: b.reforge.min, max: b.reforge.max })
            : t('bench.prev.reforgeNew', { lose: b.reforge.lose, min: b.reforge.min, max: b.reforge.max })}</p>
          <p class="bc-nota">{held ? t('bench.prev.clampOnNew', { lo: b.heatCost.clamp[0], hi: b.heatCost.clamp[1] })
            : t('bench.prev.clampHintNew', { lo: b.heatCost.clamp[0], hi: b.heatCost.clamp[1] })}</p>
        </>
      ) : null;
      break;
    }
    case 'refine':
      body = reason === 'craft.err.cold' ? <p>{t('bench.prev.refineCold')}</p> : (
        <>
          <p>{t(touch ? 'bench.prev.refineNew.touch' : 'bench.prev.refineNew', { cap: it.bestTier })}</p>
          <p class="bc-nota">{t('bench.prev.refineHeat', { lo: b.heatCost.refine[0], hi: b.heatCost.refine[1], heat: it.heat })}</p>
        </>
      );
      break;
  }
  return (
    <section class="bc-previa" aria-live="polite" aria-labelledby="bc-previa-titulo">
      <h3 id="bc-previa-titulo">{t(`recipe.${tool}`)}</h3>
      {body}
      {tool !== 'temper' && tool !== 'refine' && b.equipped && ok ? <p class="bc-nota">{t('bench.prev.rollNumbers')}</p> : null}
      {reason && reason !== 'craft.err.cold' ? <p class="bc-erro">{t(reason)}</p> : null}
      <div class="bc-custo">
        <span class="so-leitor">{t('bench.cost.aria')}:</span>
        {costs.map((c) => (
          <span key={c.kind} class={c.have >= c.amount ? '' : 'falta'}>
            {matIcon(c.kind) ? <img src={matIcon(c.kind)} alt="" /> : null}<b class="num" aria-hidden="true">{fmt(c.amount)}</b>
            <span class="so-leitor">{fmt(c.amount)} {names.mat(c.kind)}</span>
          </span>
        ))}
        <button type="button" class="bc-usar" disabled={tool === 'refine' || !ok} onClick={onUse}>{t(`bench.use.${tool}`)}</button>
      </div>
    </section>
  );
}

/** As peças: o que está na heroína e o que está na bolsa. Um clique (ou Enter) põe a peça na bigorna. */
function Pieces({ state, selected, touch, hover, onPick, onHover, onLeave }: {
  state: StateSnapshot; selected: string | null; touch: boolean; hover: Hover | null;
  onPick: (id: string, el: Element) => void; onHover: (h: Hover) => void; onLeave: () => void;
}) {
  const worn = Object.values(state.equipment).filter((x): x is ItemView => !!x);
  const bag = state.inventory.toSorted((a, b) => b.rarity - a.rarity || b.ilvl - a.ilvl);
  const tile = (it: ItemView, isWorn: boolean) => {
    const on = selected === it.id;
    const icon = itemIcon(it.baseId);
    const sub = itemSubtitle(it);
    return (
      <button key={it.id} type="button" class={`item r${it.rarity} ${on ? 'na' : ''}`} data-item={it.id} aria-pressed={on}
        aria-label={t('bench.piece.aria', { name: `${itemTitle(it)}${sub ? ` · ${sub}` : ''}`, rarity: rarityLabel(it) })}
        aria-describedby={hover?.kind === 'item' && hover.item.id === it.id ? 'carta-item' : undefined}
        onClick={(e) => onPick(it.id, e.currentTarget)}
        onMouseEnter={(e) => onHover({ kind: 'item', item: it, worn: isWorn, at: e.currentTarget.getBoundingClientRect() })} onMouseLeave={onLeave}
        onFocus={(e) => onHover({ kind: 'item', item: it, worn: isWorn, at: e.currentTarget.getBoundingClientRect() })} onBlur={onLeave}>
        {icon ? <img src={icon} alt="" draggable={false} /> : <span class="item-sigla" aria-hidden="true">{names.base(it.baseId).slice(0, 2)}</span>}
        {it.temper > 0 ? <span class="tempera num" aria-hidden="true">+{it.temper}</span> : null}
      </button>
    );
  };
  return (
    <section class="bc-pecas" aria-labelledby="bc-pecas-titulo">
      <div class="bc-pecas-topo">
        <h3 id="bc-pecas-titulo">{t('bench.pieces')}</h3>
        <small>{t(touch ? 'bench.pieces.hint.touch' : 'bench.pieces.hint')}</small>
        <button type="button" class="bc-mercador-abrir" onClick={() => { vendorOpen.value = true; }}>
          {matIcon('gold') ? <img src={matIcon('gold')} alt="" /> : null}<span>{t('bench.vendorOpen')}</span>
        </button>
      </div>
      <div class="bc-pecas-linha">
        <div class="bc-grupo g-heroina">
          <h4>{t('bench.pieces.worn')}</h4>
          <div class="bc-grade">{worn.map((it) => tile(it, true))}</div>
        </div>
        <div class="bc-grupo g-bolsa">
          <h4>{t('bench.pieces.bag')}</h4>
          <div class="bc-grade">{bag.map((it) => tile(it, false))}{bag.length === 0 ? <p class="bolsa-vazia">{t('bench.pieces.bagEmpty')}</p> : null}</div>
        </div>
      </div>
    </section>
  );
}

/** Carta que segue o mouse: a peça embaixo (a carta do item, com a comparação), a peça na bigorna ou o Calor. */
function HoverCard({ h, b, tool, touch }: { h: Hover; b: BenchView | null; tool: Tool; touch: boolean }) {
  if (h.kind === 'item') return <ItemCarta item={h.item} equipped={h.worn} compare style={place(h.at)} />;
  // a carta de cada ferramenta da prateleira é a receita dela (o que antes ficava na aba Receitas)
  if (h.kind === 'tool') {
    return (
      <div id="carta-bancada" class="carta tingida" role="tooltip" style={{ '--cor': '#f07a24', ...place(h.at) }}>
        <div class="faixa"><div class="carta-nome">{t(`recipe.${h.tool}`)}</div><div class="carta-base">{names.mat(TOOL_MAT[h.tool])}</div></div>
        <div class="carta-teclas">{t(`recipeDesc.${h.tool}`)}</div>
      </div>
    );
  }
  const title = h.kind === 'heat' ? t('bench.heat') : tool === 'refine' ? t('recipe.refine') : t('bench.anvil.strike', { tool: t(`recipe.${tool}`) });
  const base = h.kind === 'heat' && b ? t('bench.heat.of', { h: b.item.heat, m: b.item.heatMax }) : null;
  const text = h.kind === 'heat' ? t('bench.heat.hint')
    : tool === 'refine' ? t(touch ? 'bench.anvil.refineHint.touch' : 'bench.anvil.refineHint') : t(touch ? 'bench.anvil.strikeHint.touch' : 'bench.anvil.strikeHint');
  return (
    <div id="carta-bancada" class="carta tingida" role="tooltip" style={{ '--cor': '#f07a24', ...place(h.at) }}>
      <div class="faixa"><div class="carta-nome">{title}</div>{base ? <div class="carta-base">{base}</div> : null}</div>
      <div class="carta-teclas">{text}</div>
    </div>
  );
}

/** Carta ao lado do alvo, dentro da tela, sem cobri-lo; na metade de baixo da tela, cresce para cima. */
function place(r: DOMRect): Record<string, string> {
  const w = typeof innerWidth === 'number' ? innerWidth : 1440;
  const h = typeof innerHeight === 'number' ? innerHeight : 900;
  const left = r.right + 10 + 320 <= w - 8 ? r.right + 10 : Math.max(8, r.left - 330);
  return r.top > h * 0.55 ? { left: `${left}px`, bottom: `${Math.max(8, h - r.bottom)}px` } : { left: `${left}px`, top: `${Math.max(8, r.top)}px` };
}

// ───────────── Mercador (provisório: sai para a tela própria no trilho, esqueleto em prototipo-mercador) ─────────────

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

