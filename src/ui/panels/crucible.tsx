import type { AffixView, CrucibleView, ItemView, StateSnapshot } from '../../bridge/snapshots';
import { fmt, names, t, tn } from '../../i18n';
import { ActionButton } from '../kit';
import { RARITY_SHAPE, affixRange, affixText, itemTitle, rarityLabel } from '../format';
import { dims, glyphIcon, itemIcon, matIcon } from '../icons';

/**
 * Crisol, a sexta ferramenta da Bancada (esqueleto aprovado em docs/auditoria/2026-12-10-ui/prototipo-crisol): três
 * vagas em arco sobre a bacia (a de cima é a base, com a coroa), os afixos das peças com a chave para manter, e a prévia
 * com a chance, o que sai sorteado, de que famílias vem o resto e o custo. A seleção mora no worker (`crucibleSet`);
 * chances, motivos, custo e o resultado vêm prontos em `state.crucible`. Aqui só se monta a seleção nova a cada clique.
 */
export type CrucibleSel = CrucibleView['sel'];
type CrucibleAffix = CrucibleView['affixes'][number];
type Fate = NonNullable<CrucibleView['last']>['fate'][number];

/** Põe a peça na próxima vaga livre (a primeira vira a base); `null` se o Crisol está cheio. */
export function addPiece(sel: CrucibleSel, id: string): CrucibleSel | null {
  if (sel.baseId === id || sel.donorIds.includes(id)) return sel;
  if (!sel.baseId) return { ...sel, baseId: id };
  if (sel.donorIds.length >= 2) return null;
  return { ...sel, donorIds: [...sel.donorIds, id] };
}

/** Tira a peça do Crisol e as marcas dela; se era a base, a primeira doadora vira a base. */
export function removePiece(sel: CrucibleSel, id: string): CrucibleSel {
  const keep = sel.keep.filter((k) => k.itemId !== id);
  if (sel.baseId === id) {
    const [next = null, ...rest] = sel.donorIds;
    return { baseId: next, donorIds: rest, keep };
  }
  return { ...sel, donorIds: sel.donorIds.filter((d) => d !== id), keep };
}

/** A doadora escolhida vira a base e a base antiga vira doadora (as marcas ficam). */
export function makeBase(sel: CrucibleSel, id: string): CrucibleSel {
  if (sel.baseId === id || !sel.donorIds.includes(id)) return sel;
  const donors = sel.donorIds.filter((d) => d !== id);
  return { ...sel, baseId: id, donorIds: sel.baseId ? [sel.baseId, ...donors] : donors };
}

/** Marca ou desmarca um afixo para manter. */
export function toggleKeep(sel: CrucibleSel, itemId: string, affixId: string): CrucibleSel {
  const on = sel.keep.some((k) => k.itemId === itemId && k.affixId === affixId);
  return { ...sel, keep: on ? sel.keep.filter((k) => !(k.itemId === itemId && k.affixId === affixId)) : [...sel.keep, { itemId, affixId }] };
}

/** As peças da seleção, na ordem das vagas (base, doadoras), achadas no equipado e na bolsa. */
export function selPieces(state: StateSnapshot, sel: CrucibleSel): (ItemView | null)[] {
  const all = [...Object.values(state.equipment).filter((x): x is ItemView => !!x), ...state.inventory];
  const find = (id: string | null | undefined) => (id ? all.find((x) => x.id === id) ?? null : null);
  return [find(sel.baseId), find(sel.donorIds[0]), find(sel.donorIds[1])];
}

const pct = (v: number) => `${Math.round(v * 100)}%`;
const toView = (a: CrucibleAffix): AffixView => ({ id: a.affixId, stat: a.stat, tier: a.tier, value: a.value, min: a.min, max: a.max, fixed: false });

/** As três vagas em arco sobre a bacia, a regra embaixo. Um clique numa doadora a faz base; o × tira a peça. */
export function CrucibleSlots({ pieces, fused, onBase, onRemove }: {
  pieces: (ItemView | null)[]; fused: number | null; onBase: (id: string) => void; onRemove: (id: string) => void;
}) {
  return (
    <div class="cr-crisol">
      <div class="cr-vagas">
        {pieces.map((it, i) => {
          const base = i === 0;
          if (!it) {
            return (
              <div key={`v${i}`} class={`cr-vaga v${i} vazia`}>
                <span class="cr-vazia">{t(base ? 'bench.cr.slot.empty' : i === 2 ? 'bench.cr.slot.optional' : 'bench.cr.slot.empty')}</span>
                <span class="cr-papel">{t(base ? 'bench.cr.role.base' : 'bench.cr.role.donor')}</span>
              </div>
            );
          }
          const icon = itemIcon(it.baseId);
          const art = icon ? <img src={icon} alt="" {...dims(icon)} draggable={false} /> : <span class="item-sigla" aria-hidden="true">{names.base(it.baseId).slice(0, 2)}</span>;
          return (
            <div key={`v${i}`} class={`cr-vaga v${i} cheia r${it.rarity} ${base ? 'base' : ''}`}>
              {/* a base não tem ação (o × tira); a doadora vira a base com um clique */}
              {base ? (
                <span class="cr-vaga-peca" role="img" aria-label={t('bench.cr.slot.isBase', { name: itemTitle(it) })}>{art}</span>
              ) : (
                <button type="button" class="cr-vaga-peca" aria-label={t('bench.cr.slot.makeBase', { name: itemTitle(it) })} onClick={() => onBase(it.id)}>{art}</button>
              )}
              {base ? <span class="cr-coroa" aria-hidden="true">♛</span> : null}
              <button type="button" class="cr-tirar" aria-label={t('bench.cr.remove', { name: itemTitle(it) })} onClick={() => onRemove(it.id)}>×</button>
              <span class="cr-papel" aria-hidden="true">{t(base ? 'bench.cr.role.base' : 'bench.cr.role.donor')}</span>
            </div>
          );
        })}
      </div>
      {/* a bacia brilha de novo a cada fusão (a chave muda com o contador do worker) */}
      <div key={fused === null ? 'parada' : `funde${fused}`} class={`cr-bacia ${fused === null ? '' : 'funde'}`} aria-hidden="true">
        <span class="cr-brasa" />
        {matIcon('anvil') ? <img class="cr-bigorna" src={matIcon('anvil')} alt="" {...dims(matIcon('anvil'))} /> : null}
      </div>
      <p class="cr-regra">{t('bench.cr.rule')}</p>
    </div>
  );
}

/**
 * Os afixos das peças no Crisol, agrupados por peça, cada um com a chave de ferro e brasa (marcar = manter). Depois de
 * fundir, a carta do item novo com o destino de cada afixo: veio, novo ou não veio.
 */
export function CrucibleList({ cr, pieces, result, lost, onToggle }: {
  cr: CrucibleView; pieces: (ItemView | null)[]; result: NonNullable<CrucibleView['last']> | null;
  lost: ReadonlyMap<string, AffixView>; onToggle: (itemId: string, affixId: string) => void;
}) {
  if (result) return <CrucibleResult last={result} lost={lost} />;
  const max = cr.preview?.keepMax ?? 0;
  const kept = cr.sel.keep.length;
  const filled = pieces.filter((x): x is ItemView => !!x);
  return (
    <section class="cr-lista" aria-labelledby="cr-lista-titulo">
      <div class="faixa">
        <h3 id="cr-lista-titulo" class="carta-nome">{t('bench.cr.keep.title')}</h3>
        {cr.sel.baseId ? <b class={`cr-marcas num ${kept >= max && max > 0 ? 'cheio' : ''}`}>{t('bench.cr.keep.count', { n: kept, max })}</b> : null}
      </div>
      {filled.length === 0 ? <p class="cr-vazio-lista">{t('bench.cr.empty')}</p> : filled.map((it, i) => {
        const rows = cr.affixes.filter((a) => a.itemId === it.id);
        return (
          <div key={it.id} class={`cr-grupo r${it.rarity}`}>
            <h4>
              {itemIcon(it.baseId) ? <img src={itemIcon(it.baseId)} alt="" {...dims(itemIcon(it.baseId))} /> : null}
              <span>{itemTitle(it)}</span>
              <small>{t(i === 0 && it.id === cr.sel.baseId ? 'bench.cr.role.base' : 'bench.cr.role.donor')}</small>
            </h4>
            {rows.length === 0 ? <p class="cr-vazio-lista">{t('bench.cr.noAffix')}</p> : (
              <ul class="cr-afixos">
                {rows.map((a) => {
                  const view = toView(a);
                  // marcar acima do teto da raridade: o contador acima já diz; só o motivo de estatística repetida vai na linha
                  const off = !a.kept && !!a.blocked;
                  return (
                    <li key={a.affixId}>
                      <button type="button" class={`cr-afixo ${a.kept ? 'marcado' : ''} ${off ? 'bloq' : ''}`} aria-pressed={a.kept} aria-disabled={off}
                        aria-label={t('bench.cr.keep.aria', { affix: affixText(view), piece: itemTitle(it) }) + (off && a.blocked ? `. ${t(a.blocked)}` : '')}
                        onClick={() => { if (!off) onToggle(a.itemId, a.affixId); }}>
                        <span class={`bc-t t${a.tier}`} aria-hidden="true">T{a.tier}</span>
                        <span class="cr-texto" aria-hidden="true">{affixText(view)} <span class="range">{affixRange(view)}</span>
                          {off && a.blocked === 'crucible.blocked.stat' ? <small class="cr-motivo">{t(a.blocked)}</small> : null}</span>
                        <b class="cr-ch num" aria-hidden="true">{a.kept && cr.preview ? pct(cr.preview.perAffix) : ''}</b>
                        <span class="cr-chave" aria-hidden="true"><i /></span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </section>
  );
}

/** A carta do item que saiu do Crisol: os afixos que vieram (verde), os novos (dourado) e, riscados, os que não vieram. */
function CrucibleResult({ last, lost }: { last: NonNullable<CrucibleView['last']>; lost: ReadonlyMap<string, AffixView> }) {
  const it = last.item;
  const fate = (id: string): Fate['outcome'] => last.fate.find((f) => f.affixId === id)?.outcome ?? 'new';
  const gone = last.fate.filter((f) => f.outcome === 'lost').map((f) => lost.get(f.affixId)).filter((a): a is AffixView => !!a);
  return (
    <section class={`cr-lista cr-feito r${it.rarity}`} aria-labelledby="cr-feito-nome">
      <div class="faixa">
        <h3 id="cr-feito-nome" class="carta-nome"><span aria-hidden="true">{RARITY_SHAPE[it.rarity]}</span> {itemTitle(it)}</h3>
        <span class="carta-base">{rarityLabel(it)} · {t('item.ilvl', { ilvl: it.ilvl })}</span>
      </div>
      <ul class="cr-afixos">
        {it.affixes.map((a) => {
          const f = fate(a.id);
          return (
            <li key={a.id} class={`cr-afixo ${f === 'kept' ? 'veio' : 'novo'} n${last.n % 2}`}>
              <span class={`bc-t t${a.tier}`} aria-hidden="true">T{a.tier}</span>
              <span class="cr-texto">{affixText(a)} <span class="range">{affixRange(a)}</span></span>
              <b class={`cr-selo ${f === 'kept' ? 'ok' : 'nv'}`}>{t(f === 'kept' ? 'bench.cr.fate.kept' : 'bench.cr.fate.new')}</b>
              <span />
            </li>
          );
        })}
        {gone.map((a) => (
          <li key={`x${a.id}`} class="cr-afixo caiu">
            <span class={`bc-t t${a.tier}`} aria-hidden="true">T{a.tier}</span>
            <span class="cr-texto"><s>{affixText(a)}</s></span>
            <b class="cr-selo no">{t('bench.cr.fate.lost')}</b>
            <span />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Prévia: chance de cada marcado e de todos, o que é sorteado de novo, de onde vem o resto, quem some, custo e o botão. */
export function CruciblePreview({ cr, pieces, result, touch, onFuse, onAgain }: {
  cr: CrucibleView; pieces: (ItemView | null)[]; result: NonNullable<CrucibleView['last']> | null; touch: boolean;
  onFuse: () => void; onAgain: () => void;
}) {
  if (result) {
    const kept = result.fate.filter((f) => f.outcome === 'kept').length;
    const marked = kept + result.fate.filter((f) => f.outcome === 'lost').length;
    const fresh = tn('bench.cr.done.fresh', result.fate.filter((f) => f.outcome === 'new').length);
    return (
      <section class="bc-previa cr-previa" aria-live="polite" aria-labelledby="cr-previa-titulo">
        <h3 id="cr-previa-titulo">{t('bench.cr.done.title')}</h3>
        <p>{marked ? t('bench.cr.done.of', { kept: tn('bench.cr.done.kept', kept), marked, fresh }) : t('bench.cr.done.none', { fresh })}</p>
        {result.delta ? <p class="bc-nota">{t('bench.cr.done.numbers')}</p> : null}
        <div class="bc-custo"><ActionButton onClick={onAgain}>{t('bench.cr.again')}</ActionButton></div>
      </section>
    );
  }
  const p = cr.preview;
  const [base, ...donors] = pieces;
  const gone = donors.filter((x): x is ItemView => !!x);
  const n = cr.sel.keep.length;
  const short = p?.costs.some((c) => c.have < c.amount) ?? false;
  // os motivos de marcar (estatística repetida, teto) já aparecem na lista; aqui só o que impede de fundir
  const reason = p && !p.ok && p.reason ? p.reason : null;
  return (
    <section class="bc-previa cr-previa" aria-live="polite" aria-labelledby="cr-previa-titulo">
      <h3 id="cr-previa-titulo">{t('recipe.crucible')} <small>{t('bench.cr.prev.sub')}</small></h3>
      {!p || !base ? <p>{t(touch ? 'bench.cr.prev.empty.touch' : 'bench.cr.prev.empty')}</p> : (
        <>
          {n > 0 ? (
            <>
              <p>{t('bench.cr.prev.each', { p: pct(p.perAffix) })}</p>
              <div class="cr-todos">
                <span>{tn('bench.cr.prev.all', n)}</span>
                <span class="bc-barrinha" aria-hidden="true"><i style={{ width: pct(p.all) }} /></span>
                <b class="num">{pct(p.all)}</b>
              </div>
            </>
          ) : <p>{t('bench.cr.prev.none')}</p>}
          <p>{tn('bench.cr.prev.total', p.rolledMax, { shape: RARITY_SHAPE[base.rarity] ?? '', rarity: rarityLabel(base) })}{' '}
            {p.rolledMin === p.rolledMax ? tn('bench.cr.prev.allNew', p.rolledMax) : tn('bench.cr.prev.range', p.rolledMin, { max: p.rolledMax })}</p>
          {p.families.length ? (
            <p class="cr-familias">{t('bench.cr.prev.families')}{' '}
              {p.families.map((f, i) => <span key={f.family}>{i ? ' · ' : ''}{t(`family.${f.family}`)} <b class="num">{pct(f.chance)}</b></span>)}
            </p>
          ) : null}
          {gone.length ? <p class="cr-somem">{t('bench.cr.prev.gone', { names: gone.map((x) => itemTitle(x)).join(', ') })}
            {p.needsConfirm ? <> {t('bench.cr.prev.confirm')}</> : null}</p> : null}
        </>
      )}
      {reason ? <p class="bc-erro">{t(reason)}</p> : null}
      <div class="bc-custo">
        <span class="so-leitor">{t('bench.cost.aria')}:</span>
        {(p?.costs ?? []).map((c) => (
          <span key={c.kind} class={c.have >= c.amount ? '' : 'falta'}>
            {matIcon(c.kind) ? <img src={matIcon(c.kind)} alt="" {...dims(matIcon(c.kind))} /> : null}<b class="num" aria-hidden="true">{fmt(c.amount)}</b>
            <span class="so-leitor">{fmt(c.amount)} {names.mat(c.kind)}</span>
          </span>
        ))}
        <ActionButton disabled={!p?.ok || short} onClick={onFuse}>{t('bench.use.crucible')}</ActionButton>
      </div>
    </section>
  );
}

/** Ícone do Crisol na prateleira (a chama, como no esqueleto). */
export function crucibleIcon(): string | undefined {
  return glyphIcon('fire');
}
