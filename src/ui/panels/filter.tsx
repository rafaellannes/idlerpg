import { useEffect, useRef, useState } from 'preact/hooks';
import type { FilterView, StateSnapshot } from '../../bridge/snapshots';
import type { FilterConfig, FilterRule } from '../../data/schemas';
import { fmt, t } from '../../i18n';
import { Choice, Numero } from '../kit';
import { RARITY_SHAPE, itemTitle } from '../format';
import { dims, itemIcon, matIcon, menuIcon } from '../icons';
import { useAct, useRuntime } from '../runtime';
import { canHover } from '../touch';

/**
 * Filtro (Tela do Herói), no desenho do esqueleto aprovado (docs/auditoria/2026-12-10-ui/prototipo-filtro): os filtros
 * prontos ao lado do título, as regras como portões de cima para baixo (raridade, tier, "melhor" e a ação em ícones),
 * os últimos itens caindo nos três destinos e o que o filtro rende por hora. Mexer numa regra cria o Personalizado.
 * O destino de cada item e quem decidiu vêm do worker (`filter.recent`); a tela só edita a lista de regras e manda.
 */
type Action = 'keep' | 'sell' | 'disenchant';
type Recent = FilterView['recent'][number];
const ACTIONS: readonly Action[] = ['keep', 'sell', 'disenchant'];
const RARITIES = [0, 1, 2] as const;
const COLOR = ['#e8e8e8', '#5a8cff', '#ffd84a', '#f07a24'];
/** Duração da queda do item que mudou de destino (a mesma de `fl-chegou` no CSS). */
const FALL_MS = 450;

function actionIcon(a: Action): string | undefined {
  return a === 'keep' ? menuIcon('inventory') : a === 'sell' ? matIcon('gold') : matIcon('ash');
}

/** Os filtros prontos e o Personalizado, ao lado do nome da tela. */
export function FilterPresets({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const f = state.filter;
  return (
    <span class="fl-prontos">
      <Choice label={t('filter.presetsLabel')} value={f.preset} options={[...f.presets, 'custom']} text={(p) => t(`filter.preset.${p}`)}
        name={(p) => `${t(`filter.preset.${p}`)}: ${t(`filter.presetDesc.${p}`)}`} onChange={(preset) => void act({ type: 'setFilter', preset })} />
    </span>
  );
}

type Hover = { title: string; base?: string; rows: string[]; color: string; at: DOMRect; key: string };

export function FilterPanel({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const { sfx } = useRuntime();
  const f = state.filter;
  const cfg = f.active;
  const [hover, setHover] = useState<Hover | null>(null);
  const [pinned, setPinned] = useState<Hover | null>(null);
  const [lit, setLit] = useState<Recent['by'] | null>(null);
  const shown = pinned ?? hover;

  /** Qualquer mudança vira o Personalizado (sem botão de "editar uma cópia"). */
  const save = (next: FilterConfig) => {
    setPinned(null);
    sfx?.play('click');
    void act({ type: 'setFilter', preset: 'custom', custom: { rules: next.rules.map(clean), fallback: next.fallback } });
  };
  const editRule = (i: number, fn: (r: FilterRule) => FilterRule) => {
    const before = cfg.rules[i];
    const after = before ? fn({ ...before }) : undefined;
    // sem mudança (a única raridade ligada), nada vai ao worker: um filtro pronto não vira Personalizado à toa
    if (!before || !after || JSON.stringify(clean(after)) === JSON.stringify(clean(before))) return;
    save({ ...cfg, rules: cfg.rules.map((r, j) => (j === i ? after : r)) });
  };
  const move = (i: number, dir: number) => {
    const j = i + dir;
    if (j < 0 || j >= cfg.rules.length) return;
    const rules = [...cfg.rules];
    [rules[i], rules[j]] = [rules[j]!, rules[i]!];
    save({ ...cfg, rules });
  };

  return (
    <div class="filtro">
      <section class="fl-mesa" aria-label={t('tab.filter')}>
        <section class="fl-regras" aria-labelledby="fl-regras-titulo">
          <h3 id="fl-regras-titulo">{t('filter.rules')}</h3>
          <p class="fl-sub">{t('filter.rules.sub')}</p>
          <ol class="fl-portoes">
            {cfg.rules.map((r, i) => {
              const d = f.dead[i] ?? { rarity: [], better: false, all: false };
              const deadWhy = (x: number) => d.rarity.find((q) => q.r === x)?.why;
              // a regra toda morta diz só o motivo principal; senão, uma linha por condição morta
              const notes = d.all ? [t(d.better ? 'filter.dead.allBetter' : 'filter.dead.allAbove')]
                : [...d.rarity.map((q) => t('filter.dead.rarity', { s: RARITY_SHAPE[q.r] ?? '', why: whyText(q.why) })), ...(d.better ? [t('filter.dead.better')] : [])];
              const sentence = ruleSentence(r, d.rarity.map((q) => q.r));
              return (
                <li key={i} class={`fl-portao ${lit === i ? 'casou' : ''} ${d.all ? 'morta' : ''}`}
                  onMouseEnter={(e) => { if (canHover()) setHover({ key: `regra-${i}`, at: e.currentTarget.getBoundingClientRect(), color: '#c4894a', title: t('filter.rule', { n: i + 1 }), base: sentence, rows: notes }); }}
                  onMouseLeave={() => setHover(null)}>
                  <span class="fl-num" aria-hidden="true">{i + 1}</span>
                  <div class="fl-conds" role="group" aria-label={`${t('filter.rule', { n: i + 1 })}: ${sentence}`}>
                    {RARITIES.map((x) => {
                      const on = inRange(r, x);
                      const why = on ? deadWhy(x) : undefined;
                      const name = t(`rarity.${x}`);
                      return (
                        <button key={x} type="button" class={`fl-chip fl-rar r${x} ${on ? 'on' : 'off'} ${why !== undefined ? 'morta' : ''}`} aria-pressed={on}
                          aria-label={t('filter.chip.rarity.aria', { r: name, n: i + 1 })} title={why !== undefined ? `${name}: ${whyText(why)}` : name}
                          aria-description={why !== undefined ? whyText(why) : undefined}
                          onClick={() => editRule(i, (rr) => toggleRarity(rr, x))}>{RARITY_SHAPE[x]}</button>
                      );
                    })}
                    {r.tierAtMost !== undefined ? (
                      <>
                        <button type="button" class="fl-chip on" aria-pressed={true} aria-label={t('filter.chip.tier.aria', { n: i + 1, t: r.tierAtMost })} onClick={() => editRule(i, cycleTier)}>
                          {t('filter.chip.tier', { t: r.tierAtMost })}
                        </button>
                        <button type="button" class="fl-chip on" aria-label={t('filter.chip.count.aria', { n: i + 1, c: r.tierCount ?? 1 })}
                          onClick={() => editRule(i, (rr) => ({ ...rr, tierCount: ((rr.tierCount ?? 1) % 4) + 1 }))}>{countText(r.tierCount ?? 1)}</button>
                      </>
                    ) : (
                      <button type="button" class="fl-chip off" aria-pressed={false} aria-label={t('filter.chip.addTier.aria', { n: i + 1 })} onClick={() => editRule(i, cycleTier)}>{t('filter.chip.addTier')}</button>
                    )}
                    {r.better ? (
                      <button type="button" class="fl-chip on morta" aria-pressed={true} aria-label={t('filter.chip.better.aria', { n: i + 1 })} title={t('filter.dead.better')}
                        aria-description={t('filter.dead.better')} onClick={() => editRule(i, (rr) => ({ ...rr, better: undefined }))}>{t('filter.chip.better')}</button>
                    ) : null}
                    <p class="fl-frase">
                      <span>{sentence}</span>
                      {notes.map((n) => <span key={n} class="fl-morta">{n}</span>)}
                    </p>
                  </div>
                  <ActionPick label={t('filter.actions.aria', { n: i + 1 })} value={r.action} onChange={(a) => editRule(i, (rr) => ({ ...rr, action: a }))} />
                  <div class="fl-mexe">
                    <button type="button" aria-label={t('filter.move.up', { n: i + 1 })} disabled={i === 0} onClick={() => move(i, -1)}>▲</button>
                    <button type="button" aria-label={t('filter.move.remove', { n: i + 1 })} onClick={() => save({ ...cfg, rules: cfg.rules.filter((_, j) => j !== i) })}>✕</button>
                    <button type="button" aria-label={t('filter.move.down', { n: i + 1 })} disabled={i === cfg.rules.length - 1} onClick={() => move(i, 1)}>▼</button>
                  </div>
                </li>
              );
            })}
          </ol>
          <button type="button" class="fl-nova" onClick={() => save({ ...cfg, rules: [...cfg.rules, { minRarity: 1, action: 'keep' }] })}>{t('filter.newRule')}</button>
          <div class={`fl-portao fl-resto ${lit === -1 ? 'casou' : ''}`}>
            <span class="fl-num" aria-hidden="true">…</span>
            <span class="fl-sub">{t('filter.fallbackRow')}</span>
            <ActionPick label={t('filter.actions.fallback')} value={cfg.fallback} onChange={(a) => save({ ...cfg, fallback: a })} />
          </div>
        </section>
        <Preview f={f} onLight={setLit}
          onHover={(h) => { if (canHover()) setHover(h); }} onLeave={() => setHover(null)}
          onPin={(h) => setPinned((cur) => (cur?.key === h.key ? null : h))} />
      </section>
      <section class="numeros" aria-label={t('filter.title')}>
        <Numero k="guarda" icon={menuIcon('inventory')} label={t('filter.n.keep')} value={f.perHour.keep} delta={0} />
        <Numero k="ouro" icon={matIcon('gold')} label={t('filter.n.gold')} value={f.perHour.gold} delta={0} />
        <Numero k="cinza" icon={matIcon('ash')} label={t('filter.n.ash')} value={f.perHour.ash} delta={0} />
      </section>
      <section class="fl-base">
        <span class="fl-fixa"><b>{t('filter.alwaysLabel')}</b> {t('filter.alwaysText')}</span>
        <span class="fl-sub">{t('filter.customNote')}</span>
      </section>
      {shown ? <FilterCard h={shown} pinned={!!pinned} onClose={() => setPinned(null)} /> : null}
    </div>
  );
}

/** A ação em três ícones (bolsa, ouro, Cinza): uma escolha do kit com o desenho de cada destino. */
function ActionPick({ label, value, onChange }: { label: string; value: Action; onChange: (a: Action) => void }) {
  return (
    <span class="fl-acoes">
      <Choice label={label} value={value} options={ACTIONS} name={(a) => t(`filter.action.${a}`)} onChange={onChange}
        text={(a) => (actionIcon(a) ? <img src={actionIcon(a)} alt="" {...dims(actionIcon(a))} /> : t(`filter.action.${a}`))} />
    </span>
  );
}

/** Os últimos itens nos três destinos; o item que mudou de destino com a regra nova cai de novo (animação curta). */
function Preview({ f, onLight, onHover, onLeave, onPin }: {
  f: FilterView; onLight: (by: Recent['by'] | null) => void; onHover: (h: Hover) => void; onLeave: () => void; onPin: (h: Hover) => void;
}) {
  const before = useRef<Map<string, Action>>(new Map());
  // quem mudou de destino fica com a classe da queda pelo tempo da animação: o snapshot chega a cada 250 ms e, sem
  // isso, o render seguinte tirava a classe no meio da queda
  const arrived = useRef<Map<string, number>>(new Map());
  const now = performance.now();
  for (const r of f.recent) {
    const b = before.current.get(r.item.id);
    if (b !== undefined && b !== r.action) arrived.current.set(r.item.id, now + FALL_MS);
  }
  for (const [id, until] of arrived.current) if (until <= now) arrived.current.delete(id);
  const moved = (id: string) => arrived.current.has(id);
  useEffect(() => { before.current = new Map(f.recent.map((r) => [r.item.id, r.action])); });
  const card = (r: Recent, at: DOMRect): Hover => ({
    key: `item-${r.item.id}`, at, color: COLOR[r.item.rarity] ?? '#e8e8e8', title: `${RARITY_SHAPE[r.item.rarity]} ${itemTitle(r.item)}`,
    base: r.tier === null ? t('filter.item.noAffix') : t('filter.item.tier', { t: r.tier, n: r.tierCount }),
    rows: [decided(r), ...(r.action === 'sell' ? [t('filter.item.gold', { v: fmt(r.value) })] : r.action === 'disenchant' ? [t('filter.item.ash', { v: fmt(r.value) })] : [])],
  });
  return (
    <section class="fl-previa" aria-labelledby="fl-previa-titulo">
      <h3 id="fl-previa-titulo">{t('filter.recent', { n: f.recent.length })}</h3>
      <p class="fl-sub">{f.recent.length === 0 ? t('filter.recent.empty') : t('filter.recent.sub')}</p>
      {ACTIONS.map((a) => {
        const list = f.recent.filter((r) => r.action === a);
        return (
          <div key={a} class={`fl-destino d-${a}`}>
            <div class="fl-topo">{actionIcon(a) ? <img src={actionIcon(a)} alt="" {...dims(actionIcon(a))} /> : null}<span>{t(`filter.action.${a}`)}</span><b class="num">{list.length}</b></div>
            <ul class="fl-itens">
              {list.map((r) => (
                <li key={r.item.id}>
                  <button type="button" class={`fl-it r${r.item.rarity} ${moved(r.item.id) ? 'chegou' : ''}`}
                    aria-label={t('filter.item.aria', { name: itemTitle(r.item), decided: decided(r) })}
                    onMouseEnter={(e) => { onLight(r.by); onHover(card(r, e.currentTarget.getBoundingClientRect())); }}
                    onMouseLeave={() => { onLight(null); onLeave(); }}
                    onFocus={(e) => { onLight(r.by); onHover(card(r, e.currentTarget.getBoundingClientRect())); }}
                    onBlur={() => { onLight(null); onLeave(); }}
                    onClick={(e) => { onLight(r.by); onPin(card(r, e.currentTarget.getBoundingClientRect())); }}>
                    {itemIcon(r.item.baseId) ? <img src={itemIcon(r.item.baseId)} alt="" {...dims(itemIcon(r.item.baseId))} /> : <span aria-hidden="true">{RARITY_SHAPE[r.item.rarity]}</span>}
                    {r.better ? <span class="fl-melhor" aria-hidden="true">▲</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      <p class="fl-sub">{f.perHour.minutes >= 1 ? t('filter.sample', { n: f.recent.length, m: f.perHour.minutes }) : t('filter.sample.short')}</p>
    </section>
  );
}

function decided(r: Recent): string {
  const a = t(`filter.action.${r.action}`);
  return r.by === 'better' ? t('filter.decided.better') : r.by === 'unique' ? t('filter.decided.unique')
    : r.by === -1 ? t('filter.decided.fallback', { a }) : t('filter.decided.rule', { n: r.by + 1, a });
}

function FilterCard({ h, pinned, onClose }: { h: Hover; pinned: boolean; onClose: () => void }) {
  return (
    <div id="carta-filtro" class={`carta tingida ${pinned ? 'presa' : ''}`} role={pinned ? 'dialog' : 'tooltip'} aria-label={h.title}
      style={{ '--cor': h.color, ...placeCard(h.at) }}>
      <div class="faixa">
        <div class="carta-nome">{h.title}</div>
        {h.base ? <div class="carta-base">{h.base}</div> : null}
        {pinned ? <button type="button" class="fechar carta-fechar" aria-label={t('act.close')} onClick={onClose}>×</button> : null}
      </div>
      {h.rows.length ? <ul class="carta-afixos">{h.rows.map((r) => <li key={r}>{r}</li>)}</ul> : null}
    </div>
  );
}

/** Carta ao lado do alvo, dentro da tela, sem cobri-lo; na metade de baixo, cresce para cima. */
function placeCard(b: DOMRect): Record<string, string> {
  const w = typeof innerWidth === 'number' ? innerWidth : 1440;
  const h = typeof innerHeight === 'number' ? innerHeight : 900;
  const fitsRight = b.right + 12 + 320 <= w - 8;
  const left = fitsRight ? b.right + 12 : Math.max(8, b.left - 332);
  return b.top > h * 0.55 ? { left: `${left}px`, bottom: `${Math.max(8, h - b.bottom)}px` } : { left: `${left}px`, top: `${Math.max(8, b.top)}px` };
}

// ───────────────────────── edição da lista de regras (forma, não regra de jogo) ─────────────────────────

function inRange(r: FilterRule, x: number): boolean {
  return (r.minRarity ?? 0) <= x && x <= (r.maxRarity ?? 3);
}

/**
 * Liga ou desliga uma raridade na faixa da regra. A regra guarda uma faixa contínua (de/até), então: ligar estende a
 * faixa até a raridade; desligar uma ponta encolhe a faixa; desligar a do meio corta tudo dali para baixo (fica a parte
 * de cima, a que um filtro costuma querer guardar). A única ligada não se desliga.
 */
function toggleRarity(r: FilterRule, x: number): FilterRule {
  const on: number[] = RARITIES.filter((y) => inRange(r, y));
  let lo = Math.min(...on);
  let hi = Math.max(...on);
  if (!on.includes(x)) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
  else if (lo === hi) return r;
  else if (x === hi) hi -= 1;
  else lo = x + 1;
  return { ...r, minRarity: lo === 0 ? undefined : lo, maxRarity: hi === 2 ? undefined : hi };
}

/** Tier pedido: nenhum → T3 → T2 → T1 → nenhum. */
function cycleTier(r: FilterRule): FilterRule {
  if (r.tierAtMost === undefined) return { ...r, tierAtMost: 3, tierCount: 1 };
  if (r.tierAtMost > 1) return { ...r, tierAtMost: r.tierAtMost - 1 };
  return { ...r, tierAtMost: undefined, tierCount: undefined };
}

/** A regra em palavras, para quem não lê fichas: "Encantado com pelo menos 1 afixo T2 ou melhor → Guardar".
 * `dead`: raridades que o worker marcou sem efeito; saem da frase (se todas saem, a frase cita as ligadas). */
function ruleSentence(r: FilterRule, dead: readonly number[] = []): string {
  const lit = RARITIES.filter((x) => inRange(r, x));
  const live = lit.filter((x) => !dead.includes(x));
  const on = (live.length ? live : lit).map((x) => t(`rarity.${x}`));
  const who = on.length === RARITIES.length ? t('filter.say.any') : on.join(t('filter.say.or'));
  const parts = [who, r.tierAtMost !== undefined ? t((r.tierCount ?? 1) === 1 ? 'filter.say.tier1' : 'filter.say.tierN', { n: r.tierCount ?? 1, t: r.tierAtMost }) : t('filter.say.anyTier')];
  if (r.slots?.length) parts.push(t('filter.say.slots', { s: r.slots.map((x) => t(`slot.${x}`)).join(', ') }));
  if (r.stats?.length) parts.push(t('filter.say.stats'));
  if (r.better) parts.push(t('filter.say.better'));
  return `${parts.join(' ')} → ${t(`filter.action.${r.action}`)}`;
}

function countText(n: number): string {
  return t(n === 1 ? 'filter.chip.count1' : 'filter.chip.countN', { n });
}

/** O motivo de uma condição morta (o worker diz qual; aqui só vira texto). */
function whyText(why: number | 'noAffix'): string {
  return why === 'noAffix' ? t('filter.dead.noAffix') : t('filter.dead.by', { n: why + 1 });
}

/** Remove chaves undefined (o schema zod do worker não aceita undefined explícito em todos os campos). */
function clean(r: FilterRule): FilterRule {
  const out: FilterRule = { action: r.action };
  if (r.minRarity !== undefined) out.minRarity = r.minRarity;
  if (r.maxRarity !== undefined) out.maxRarity = r.maxRarity;
  if (r.tierAtMost !== undefined) { out.tierAtMost = r.tierAtMost; out.tierCount = r.tierCount ?? 1; }
  if (r.slots?.length) out.slots = r.slots;
  if (r.stats?.length) out.stats = r.stats;
  if (r.better) out.better = true;
  return out;
}
