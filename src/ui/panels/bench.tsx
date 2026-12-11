import type { ComponentChildren } from 'preact';
import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { SfxName } from '../../audio/sfx';
import type { AffixView, BenchView, CrucibleView, ItemView, StateSnapshot } from '../../bridge/snapshots';
import { fmt, names, t, tn } from '../../i18n';
import { ActionButton, ItemCarta, Numero, UniqueBlock } from '../kit';
import { RARITY_SHAPE, affixNum, affixRange, affixText, dec1, itemSubtitle, itemTitle, rarityLabel } from '../format';
import { LOCK_ICON, dims, glyphIcon, itemIcon, matIcon, skillIcon } from '../icons';
import { prefs } from '../prefs';
import { useAct, useSfx } from '../runtime';
import { pushLocalToast } from '../toasts';
import { canHover, isTouch } from '../touch';
import { CruciblePreview, CrucibleList, CrucibleSlots, addPiece, crucibleIcon, makeBase, removePiece, selPieces, toggleKeep, type CrucibleSel } from './crucible';

/**
 * Bancada (Tela do Herói), no desenho do esqueleto aprovado (docs/auditoria/2026-12-10-ui/prototipo-bancada): só a
 * forja. A prateleira de ferramentas à esquerda, a bigorna com a peça e o Calor no meio, a carta da peça e a prévia da
 * ferramenta à direita, os três números da heroína na coluna e as peças embaixo. Pegar a ferramenta e bater na peça:
 * clicar na peça (ou no botão da prévia) usa a ferramenta; no Afinar, clicar no afixo que pulsa. Custos, chances, Calor,
 * a prévia da Têmpera e o resultado nos três números vêm prontos do worker (`state.bench`).
 */
type Tool = 'polish' | 'temper' | 'ascension' | 'reforge' | 'refine' | 'crucible';
/** Da mais segura para a que troca tudo; Afinar (dirigida, gasta Calor) e o Crisol (junta peças) por último. */
const TOOLS: readonly Tool[] = ['polish', 'temper', 'ascension', 'reforge', 'refine', 'crucible'];
const TOOL_MAT: Record<Tool, string> = { polish: 'polish', temper: 'ash', ascension: 'ascension', reforge: 'reforge', refine: 'ash', crucible: 'ash' };
/** Materiais ao lado do título, na ordem da prateleira. */
const POCKET = ['polish', 'ash', 'ascension', 'reforge', 'gold'] as const;
/** Faíscas da martelada: ângulo (graus, para cima) e distância de cada uma. */
const SPARKS: readonly [number, number][] = [[200, 70], [215, 95], [232, 60], [248, 104], [262, 78], [276, 110], [290, 66], [304, 98], [318, 74], [334, 90], [190, 52], [350, 58]];
/** Tempo em que o resultado da forja fica à mostra nos três números (ms). */
const RESULT_MS = 2600;
/** Passo da revelação dos afixos que a forja trouxe, um a um (ms); clique ou tecla mostram todos de uma vez. */
export const REVEAL_MS = 150;
/**
 * Sons da forja (skill game-feel, tabela "Forge"): a martelada, cada afixo revelado (o tom sobe 2 semitons por afixo) e o
 * T1, com os nomes da F3 (src/audio/sfx.ts). Com movimento reduzido não há sequência: só o T1 toca, uma vez. null cala
 * (a martelada volta ao som antigo).
 */
export const FORGE_SFX: { strike: SfxName | null; affix: SfxName | null; top: SfxName | null } = { strike: 'forge', affix: 'affix', top: 'forgeT1' };

/** Movimento reduzido: "Reduzir tremidas e flashes" das Opções ou o pedido do sistema. */
function calm(): boolean {
  return prefs.peek().reduceFx || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
}

/** A última ferramenta usada fica escolhida na próxima vez (preferência da tela, não estado de jogo). */
const lastTool = signal<Tool>('polish');
/** A dica do objetivo abre a Bancada já na ferramenta sugerida. */
export function pickTool(tool: Tool): void {
  lastTool.value = tool;
}
/** Para testes: volta à ferramenta inicial. */
export function resetBenchTool(): void {
  lastTool.value = 'polish';
}

export function BenchPanel({ state }: { state: StateSnapshot }) {
  return <Forge state={state} />;
}

/** Materiais da forja e o ouro, ao lado do título da tela. */
export function BenchPocket({ state }: { state: StateSnapshot }) {
  const wallet = state.wallet;
  return (
    <span class="bc-bolso" role="list" aria-label={t('bench.pocket')}>
      {POCKET.map((k) => (
        <span key={k} role="listitem" class="bc-bolso-mat">
          {matIcon(k) ? <img src={matIcon(k)} alt="" {...dims(matIcon(k))} /> : null}<b class="num" aria-hidden="true">{fmt(wallet[k] ?? 0)}</b>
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
  const cr = state.crucible;
  /** Fusão (`crucible.last.n`) cujo resultado está na carta: fica até pôr outra peça ou pedir "Fundir outra vez". */
  const [fused, setFused] = useState<number | null>(null);
  /** Afixos das peças no Crisol no instante de fundir: o texto dos que não vieram (o worker só manda o id deles). */
  const lostRef = useRef<Map<string, AffixView>>(new Map());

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

  // Revelação dos afixos novos (na ordem do worker), um a cada REVEAL_MS, com som; o T1 tem o dele. Movimento reduzido mostra
  // todos de uma vez; clique ou tecla pulam para o fim.
  const [rev, setRev] = useState<{ n: number; step: number }>({ n: -1, step: 0 });
  const total = fresh?.reveal.length ?? 0;
  const step = !fresh ? 0 : rev.n === fresh.n ? rev.step : calm() ? total : 0;
  useEffect(() => {
    if (!fresh || total === 0) return;
    const fn = fresh.n;
    if (calm()) {
      // tudo de uma vez, sem a sequência: só o T1, se veio, toca o som dele uma vez
      setRev({ n: fn, step: total });
      if (FORGE_SFX.top && fresh.reveal.some((r) => r.top)) play(FORGE_SFX.top);
      return;
    }
    const list = fresh.reveal;
    let i = 0;
    let timer = 0;
    const next = () => {
      const r = list[i];
      i++;
      setRev({ n: fn, step: i });
      const name = r?.top ? FORGE_SFX.top ?? FORGE_SFX.affix : FORGE_SFX.affix;
      if (name) play(name, (i - 1) * 2);
      if (i < list.length) timer = window.setTimeout(next, REVEAL_MS);
      else stop();
    };
    const skip = () => { window.clearTimeout(timer); i = list.length; setRev({ n: fn, step: list.length }); stop(); };
    const stop = () => { window.removeEventListener('keydown', skip, true); window.removeEventListener('pointerdown', skip, true); };
    setRev({ n: fn, step: 0 });
    timer = window.setTimeout(next, REVEAL_MS);
    window.addEventListener('keydown', skip, true);
    window.addEventListener('pointerdown', skip, true);
    return () => { window.clearTimeout(timer); stop(); };
  }, [fresh?.n]);

  // Fusão nova no Crisol: a carta do resultado, a bacia brilha e os três números contam por um tempo.
  const cn = cr.last?.n ?? null;
  const crSeen = useRef(cn);
  useEffect(() => {
    if (cn === null || cn === crSeen.current) { crSeen.current = cn; return; }
    crSeen.current = cn;
    setFused(cn);
    setShown(null);
    // o som da forja (F3, tabela "Forge"); o T1 da fusão vem um passo depois, como na revelação da Bancada. Movimento
    // reduzido não tem sequência: um som só, o do T1 se veio.
    const top = cr.last?.top === true && FORGE_SFX.top;
    if (calm()) { const name = top || FORGE_SFX.strike; if (name) play(name); return; }
    if (FORGE_SFX.strike) play(FORGE_SFX.strike);
    if (!top) return;
    const id = window.setTimeout(() => play(top), REVEAL_MS);
    return () => window.clearTimeout(id);
  }, [cn]);
  const crResult = cr.last && fused !== null && cr.last.n === fused && cr.sel.donorIds.length === 0 && cr.sel.baseId === cr.last.item.id ? cr.last : null;
  const crPieces = selPieces(state, cr.sel);
  // guarda os marcados enquanto a seleção existe: depois da fusão, o texto dos que não vieram sai daqui (qualquer caminho até
  // o recombine, a confirmação do kit inclusive)
  if (!crResult && cr.sel.keep.length) {
    lostRef.current = new Map(cr.affixes.filter((a) => a.kept).map((a) => [a.affixId, { id: a.affixId, stat: a.stat, tier: a.tier, value: a.value, min: a.min, max: a.max, fixed: false }]));
  }
  const setSel = (sel: CrucibleSel) => void act({ type: 'crucibleSet', baseId: sel.baseId, donorIds: sel.donorIds, keep: sel.keep });
  const fuse = () => {
    const p = cr.preview;
    if (!p?.ok || !cr.sel.baseId) return;
    setHover(null);
    void act({ type: 'recombine', baseId: cr.sel.baseId, donorIds: cr.sel.donorIds, keep: cr.sel.keep });
  };
  const crPick = (id: string) => {
    setHover(null);
    setFused(null);
    if (cr.sel.baseId === id || cr.sel.donorIds.includes(id)) { setSel(removePiece(cr.sel, id)); return; }
    const e = cr.eligible.find((x) => x.itemId === id);
    if (e && !e.ok) { if (e.reason) pushLocalToast(e.reason, 'warn'); return; }
    const next = addPiece(cr.sel, id);
    if (!next) { pushLocalToast('bench.cr.full', 'warn'); return; }
    setSel(next);
  };

  const recipe = (id: string): Recipe | null => b?.recipes.find((r) => r.id === id) ?? null;
  const toolOk = (id: Tool): boolean => (id === 'refine' ? !!b?.refine.some((r) => r.ok) : id === 'crucible' ? cr.eligible.some((e) => e.ok) : !!recipe(id)?.ok);

  const use = async (affixId?: string) => {
    if (!b) return;
    const ok = affixId ? b.refine.find((r) => r.affixId === affixId)?.ok : tool !== 'refine' && recipe(tool)?.ok;
    if (!ok) { setDeny((d) => d + 1); return; }
    setHover(null);
    if (tool === 'crucible') return;
    const r = await act(affixId ? { type: 'craft', recipe: 'refine', itemId: b.item.id, affixId } : { type: 'craft', recipe: tool, itemId: b.item.id });
    if (r.ok) play(FORGE_SFX.strike ?? (tool === 'temper' ? 'material' : 'drop1'));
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
  const delta = tool === 'crucible' ? crResult?.delta ?? null : fresh?.delta ?? (tool === 'temper' ? b?.temper?.delta ?? null : null);

  return (
    <div class="forja">
      <section class="bc-mesa" aria-label={t('bench.anvil')}>
        <Shelf b={b} wallet={state.wallet} tool={tool} toolOk={toolOk} hover={hover} onHover={enter} onLeave={leave} />
        {tool === 'crucible' ? (
          <>
            <CrucibleSlots pieces={crPieces} fused={crResult ? crResult.n : null}
              onBase={(id) => { setFused(null); setSel(makeBase(cr.sel, id)); }} onRemove={(id) => { setFused(null); setSel(removePiece(cr.sel, id)); }} />
            <div class="bc-direita cr-direita">
              <CrucibleList cr={cr} pieces={crPieces} result={crResult} lost={lostRef.current} onToggle={(item, affix) => setSel(toggleKeep(cr.sel, item, affix))} />
              <CruciblePreview cr={cr} pieces={crPieces} result={crResult} touch={touch} onFuse={fuse} onAgain={() => setFused(null)} />
            </div>
          </>
        ) : <>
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
                {itemIcon(b.item.baseId) ? <img src={itemIcon(b.item.baseId)} alt="" {...dims(itemIcon(b.item.baseId))} draggable={false} />
                  : <span class="item-sigla">{names.base(b.item.baseId).slice(0, 2)}</span>}
                {fresh ? <span class="bc-faiscas">{SPARKS.map(([a, d], i) => <i key={i} style={{ '--a': `${a}deg`, '--d': `${d}px`, animationDelay: `${(i % 4) * 30}ms` }} />)}</span> : null}
              </span>
            </button>
          ) : <p class="bc-vazio">{t('bench.anvil.empty')}</p>}
          {matIcon('anvil') ? <img class="bc-bigorna-arte" src={matIcon('anvil')} alt="" {...dims(matIcon('anvil'))} aria-hidden="true" /> : null}
          {b ? <Heat b={b} tool={tool} onHover={enter} onLeave={leave} /> : null}
        </div>
        <div class="bc-direita">
          {b ? <PieceCard b={b} tool={tool} fresh={fresh} step={step} onUse={(id) => void use(id)} onAim={setAim} /> : null}
          {b ? <Preview b={b} tool={tool} aim={aim} touch={touch} ok={tool !== 'refine' && toolOk(tool)} onUse={() => void use()} /> : null}
        </div>
        </>}
      </section>

      {st ? (
        <section class="numeros" aria-label={t('equip.numbers')}>
          <Numero k="dano" icon={skillIcon('cleave')} label={t('equip.dps')} value={Math.round(st.dps)} delta={delta?.dps ?? 0} />
          <Numero k="vida" icon={glyphIcon('blood')} label={t('equip.life')} value={Math.round(st.life)} delta={delta?.life ?? 0} />
          <Numero k="defesa" icon={itemIcon('tower_shield')} label={t('equip.defense')} value={st.ehp.total} delta={delta?.ehp ?? 0} hint={t('equip.defense.hint')} />
        </section>
      ) : null}

      {tool === 'crucible'
        ? <Pieces state={state} selected={null} crucible={{ sel: cr.sel, eligible: cr.eligible }} touch={touch} hover={hover} onPick={crPick} onHover={enter} onLeave={leave} />
        : <Pieces state={state} selected={b?.item.id ?? null} touch={touch} hover={hover} onPick={pick} onHover={enter} onLeave={leave} />}

      {hover ? <HoverCard h={hover} b={b} tool={tool} touch={touch}
        out={tool === 'crucible' && hover.kind === 'item' && !cr.sel.donorIds.includes(hover.item.id) && cr.sel.baseId !== hover.item.id
          ? cr.eligible.find((e) => e.itemId === hover.item.id)?.reason ?? null : null} /> : null}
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
            <span class="bc-ferr-icone" aria-hidden="true">{(id === 'crucible' ? crucibleIcon() : matIcon(mat)) ? <img src={id === 'crucible' ? crucibleIcon() : matIcon(mat)} alt="" {...dims(id === 'crucible' ? crucibleIcon() : matIcon(mat))} /> : null}</span>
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
          {matIcon('gold') ? <img src={matIcon('gold')} alt="" {...dims(matIcon('gold'))} /> : null}<span>{t('bench.kindleFor', { gold: fmt(gold) })}</span>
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
function PieceCard({ b, tool, fresh, step, onUse, onAim }: {
  b: BenchView; tool: Tool; fresh: BenchView['last']; step: number; onUse: (affixId: string) => void; onAim: (id: string | null) => void;
}) {
  const act = useAct();
  const it = b.item;
  const base = it.base;
  // Revelação da última forja (ordem do worker): o afixo de índice i aparece no passo i + 1. Até lá a linha mostra o que
  // havia ali (o mesmo afixo antes, ou um dos que saíram, na ordem), apagado; revelada, vira o novo, com o tier e o número
  // de antes riscados ao lado se o afixo é o mesmo. O T1 ganha o flash dele. A carta não cresce: os que saíram viram uma
  // linha só.
  const order = new Map((fresh?.reveal ?? []).map((r, i) => [r.affixId, i]));
  const gone = fresh?.gone ?? [];
  const inPlace = new Map<string, AffixView>();
  let k = 0;
  for (const r of fresh?.reveal ?? []) { if (!r.was && gone[k]) inPlace.set(r.affixId, gone[k++]!); }
  const row = (a: AffixView): { cls: string; tier: ComponentChildren; text: ComponentChildren } => {
    const i = order.get(a.id);
    const r = i === undefined ? null : fresh!.reveal[i]!;
    if (!r || i === undefined) {
      return { cls: '', tier: <span class={`bc-t t${a.tier}`} aria-hidden="true">T{a.tier}</span>, text: <span>{affixText(a)} <span class="range">{affixRange(a)}</span></span> };
    }
    if (i >= step) {
      const old = r.was ?? inPlace.get(a.id) ?? null;
      return old
        ? { cls: 'bc-espera', tier: <span class={`bc-t t${old.tier}`} aria-hidden="true">T{old.tier}</span>, text: <span>{affixText(old)}</span> }
        : { cls: 'bc-espera', tier: <span class="bc-t" aria-hidden="true">?</span>, text: <span>…</span> };
    }
    return {
      cls: `bc-revela${r.top ? ' t1' : ''}`,
      tier: <span class={`bc-t t${a.tier}`} aria-hidden="true">T{a.tier}</span>,
      text: (
        <span>{affixText(a)} <span class="range">{affixRange(a)}</span>
          {r.was ? <> <small class="bc-antes">{t('bench.before')} <s>T{r.was.tier} · {affixNum(r.was.value)}</s></small></> : null}</span>
      ),
    };
  };
  const free = Math.max(0, b.maxAffixes - it.affixes.length - (gone.length > 0 ? 1 : 0));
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
        {it.implicits.map((a) => {
          const r = row(a);
          return (
            <li key={a.id} class={`bc-afixo implicito ${r.cls}`}>
              <span class="bc-t fx" aria-hidden="true">★</span>{r.text}
              {tool === 'polish' ? <Chance b={b} id={a.id} /> : <span />}
            </li>
          );
        })}
        {it.affixes.map((a) => {
          const { cls: novo, tier, text } = row(a);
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
                  {glyphIcon('shield') ? <img src={glyphIcon('shield')} alt="" {...dims(glyphIcon('shield'))} /> : null}
                </button>
              </li>
            );
          }
          return <li key={a.id} class={`bc-afixo ${novo}`}>{tier}{text}{tool === 'polish' ? <Chance b={b} id={a.id} /> : <span />}</li>;
        })}
        {gone.length > 0 ? (
          <li key="saiu" class="bc-afixo bc-saiu">
            <span aria-hidden="true">−</span>
            <span>{tn('bench.gone', gone.length)}<span class="so-leitor">: {gone.map((a) => affixText(a)).join('; ')}</span></span><span />
          </li>
        ) : null}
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
            {matIcon(c.kind) ? <img src={matIcon(c.kind)} alt="" {...dims(matIcon(c.kind))} /> : null}<b class="num" aria-hidden="true">{fmt(c.amount)}</b>
            <span class="so-leitor">{fmt(c.amount)} {names.mat(c.kind)}</span>
          </span>
        ))}
        <ActionButton disabled={tool === 'refine' || !ok} onClick={onUse}>{t(`bench.use.${tool}`)}</ActionButton>
      </div>
    </section>
  );
}

/** As peças: o que está na heroína e o que está na bolsa. Um clique (ou Enter) põe a peça na bigorna. */
function Pieces({ state, selected, crucible, touch, hover, onPick, onHover, onLeave }: {
  state: StateSnapshot; selected: string | null; touch: boolean; hover: Hover | null;
  /** No Crisol: as peças da seleção ficam marcadas e as que não entram, apagadas com o motivo. */
  crucible?: { sel: CrucibleSel; eligible: CrucibleView['eligible'] };
  onPick: (id: string, el: Element) => void; onHover: (h: Hover) => void; onLeave: () => void;
}) {
  const inCr = (id: string) => !!crucible && (crucible.sel.baseId === id || crucible.sel.donorIds.includes(id));
  const out = (id: string) => (crucible && !inCr(id) ? crucible.eligible.find((e) => e.itemId === id)?.reason ?? null : null);
  const worn = Object.values(state.equipment).filter((x): x is ItemView => !!x);
  const bag = state.inventory.toSorted((a, b) => b.rarity - a.rarity || b.ilvl - a.ilvl);
  const tile = (it: ItemView, isWorn: boolean) => {
    const on = crucible ? inCr(it.id) : selected === it.id;
    const why = out(it.id);
    const icon = itemIcon(it.baseId);
    const sub = itemSubtitle(it);
    return (
      <button key={it.id} type="button" class={`item r${it.rarity} ${on ? 'na' : ''} ${why ? 'fora' : ''}`} data-item={it.id} aria-pressed={on}
        aria-label={t('bench.piece.aria', { name: `${itemTitle(it)}${sub ? ` · ${sub}` : ''}`, rarity: rarityLabel(it) }) + (it.locked ? ` · ${t('item.locked')}` : '') + (why ? `. ${t(why)}` : '')}
        aria-describedby={hover?.kind === 'item' && hover.item.id === it.id ? 'carta-item' : undefined}
        onClick={(e) => onPick(it.id, e.currentTarget)}
        onMouseEnter={(e) => onHover({ kind: 'item', item: it, worn: isWorn, at: e.currentTarget.getBoundingClientRect() })} onMouseLeave={onLeave}
        onFocus={(e) => onHover({ kind: 'item', item: it, worn: isWorn, at: e.currentTarget.getBoundingClientRect() })} onBlur={onLeave}>
        {icon ? <img src={icon} alt="" {...dims(icon)} draggable={false} /> : <span class="item-sigla" aria-hidden="true">{names.base(it.baseId).slice(0, 2)}</span>}
        {it.temper > 0 ? <span class="tempera num" aria-hidden="true">+{it.temper}</span> : null}
        {it.locked ? <img class="cadeado" src={LOCK_ICON} alt="" {...dims(LOCK_ICON)} draggable={false} /> : null}
      </button>
    );
  };
  return (
    <section class="bc-pecas" aria-labelledby="bc-pecas-titulo">
      <div class="bc-pecas-topo">
        <h3 id="bc-pecas-titulo">{t('bench.pieces')}</h3>
        <small>{crucible
          ? t(crucible.sel.baseId ? 'bench.cr.pieces.slot' : touch ? 'bench.cr.pieces.hint.touch' : 'bench.cr.pieces.hint')
          : t(touch ? 'bench.pieces.hint.touch' : 'bench.pieces.hint')}</small>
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
function HoverCard({ h, b, tool, touch, out }: { h: Hover; b: BenchView | null; tool: Tool; touch: boolean; out?: string | null }) {
  // no Crisol, a peça que não entra mostra só o nome e o motivo
  if (h.kind === 'item' && out) {
    return (
      <div id="carta-item" class="carta tingida" role="tooltip" style={{ '--cor': '#8a7f96', ...place(h.at) }}>
        <div class="faixa"><div class="carta-nome">{itemTitle(h.item)}</div><div class="carta-base">{rarityLabel(h.item)}</div></div>
        <div class="carta-teclas">{t(out)}</div>
      </div>
    );
  }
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
