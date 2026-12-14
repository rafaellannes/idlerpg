import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { CompareRow, CompareSlotView, CompareView, ItemView } from '../../bridge/snapshots';
import type { EquipSlot } from '../../sim/state';
import { fmt, names, t } from '../../i18n';
import { Button, Choice, UniqueBlock } from '../kit';
import { affixNum, dec1, itemTitle, RARITY_SHAPE, rarityLabel } from '../format';
import { CLOSE_ICON, dims, glyphIcon, GEM_ICON, itemIcon, LOCK_ICON, MARK_ICON, skillIcon } from '../icons';

/**
 * A comparação lado a lado da peça da bolsa com a vestida (esqueleto aprovado: docs/esqueletos/comparar-itens.html):
 * o veredito pela build ("é melhor para mim?" e por quê), a escolha do anel, os afixos alinhados por atributo, o que a
 * troca automática faz com ela, e o efeito na build aqui: o dano de cada skill da barra contra os monstros da zona e o
 * chefe, a vida, a defesa e as resistências. Tudo vem pronto do worker (`state.compare`); a tela só traduz e desenha.
 *
 * No computador ela abre ao passar o mouse (prévia, sem ações) sobre a heroína e os números, nunca sobre a bolsa, e um
 * clique a fixa com as ações. Em pé e no toque é uma folha embaixo, com as ações presas no fim.
 *
 * No computador baixo (até 800 px de altura: 1024 × 768, 1366 × 768, 1280 × 720) as duas colunas não cabiam: o veredito e
 * as ações ficam, e o meio vira duas abas, "Peças" e "Na sua build". Fora da folha a tela manda as abas e as duas partes, e
 * o CSS mostra as abas só no computador baixo (na tela larga as partes ficam lado a lado). A folha não tem abas.
 */

type Veto = CompareSlotView['vetoes'][number];
type Gain = CompareSlotView['gains'][number];
type Mode = 'pct' | 'abs' | 'dec';
type Tab = 'pieces' | 'build';
const TABS: readonly Tab[] = ['pieces', 'build'];

export function ComparePanel(p: {
  view: CompareView;
  /** Fixa (clique ou toque): mostra as ações e o fechar ("Fechar" no pé; na folha, o × no alto). Prévia: só o conteúdo,
   *  fora do foco e do ponteiro. */
  pinned: boolean;
  /** Folha embaixo, com fundo escuro (em pé, ou sem mouse). */
  sheet: boolean;
  /** Fixada pelo teclado: o foco vai para a primeira ação. */
  focusFirst: boolean;
  onClose: () => void;
  onSlot: (slot: EquipSlot) => void;
  onEquip: (slot: EquipSlot) => void;
  onLockWorn: (worn: ItemView) => void;
  /** As outras ações da peça (vender, desmanchar, travar, baú, bancada), do Equipamento. */
  children?: ComponentChildren;
}) {
  const v = p.view;
  const s = v.slots.find((x) => x.slot === v.slot) ?? v.slots[0];
  const box = useRef<HTMLDivElement | null>(null);
  // a aba escolhida vale para a peça em que foi escolhida (trocar de anel a mantém); outra peça volta à aba do veredito
  const [picked, setPicked] = useState<{ id: string; tab: Tab } | null>(null);
  // fixada pelo teclado, o foco vai para "Equipar"; a folha (modal) recebe o foco ao abrir, para o leitor de tela entrar
  useEffect(() => {
    if (!p.pinned) return;
    if (p.focusFirst) box.current?.querySelector<HTMLElement>('.cmp-equipar')?.focus({ preventScroll: true });
    else if (p.sheet) box.current?.focus({ preventScroll: true });
  }, [p.pinned, p.focusFirst, p.sheet, v.itemId]);
  /** Na folha (modal), o Tab dá a volta dentro dela. */
  const trap = (e: KeyboardEvent) => {
    if (!p.sheet || e.key !== 'Tab' || !box.current) return;
    const all = [...box.current.querySelectorAll<HTMLElement>('button:not([disabled]), [tabindex="0"]')];
    const first = all[0];
    const last = all.at(-1);
    if (!first || !last) return;
    if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  if (!s) return null;
  const types = joinList(v.zone.dmgTypes.map((d) => t(`dmg.${d}`)));
  const boss = v.zone.boss ? names.mon(v.zone.boss) : '';
  const lockedWorn = !!s.worn?.locked;
  const wornIcon = s.worn ? itemIcon(s.worn.baseId) : undefined;
  const verdict = lockedWorn && s.worn ? t('cmp.verdict.locked', { name: itemTitle(s.worn), slot: t(`slot.${s.slot}`) }) : t(`cmp.verdict.${s.verdict}`);
  const icon = lockedWorn ? LOCK_ICON : s.verdict === 'better' ? MARK_ICON.better : s.verdict === 'same' ? MARK_ICON.info : MARK_ICON.warn;
  const losses = s.vetoes.flatMap((x) => lossText(x, types, boss));
  const gains = s.gains.map((g) => gainText(g, types));
  const reasons = s.verdict === 'better' ? gains.slice(0, 3)
    : s.verdict === 'warn' ? [...losses.slice(0, 2), ...(gains.length ? [t('cmp.inTrade', { list: joinList(gains.slice(0, 2)) })] : [])]
    : s.verdict === 'worse' ? losses.slice(0, 3) : [t('cmp.nothing')];
  const auto = autoText(v, s, losses[0] ?? '');
  const sheet = p.sheet;
  // a aba de partida é a de que o veredito fala: o que a build perde, ou as peças (o cadeado da vestida é das peças)
  const tab: Tab = picked?.id === v.itemId ? picked.tab : s.vetoes.some((x) => x.key !== 'locked') ? 'build' : 'pieces';
  const on = (k: Tab) => (sheet || tab === k ? 'on' : '');
  // o que a troca automática faz é decidido pela build: no computador ela fecha a parte da build (na tela larga essa coluna
  // tinha lugar sobrando, e a das peças rolava no caso difícil); na folha fica depois das peças, como era
  const autoBox = auto ? (
    <p class={`cmp-auto cmp-auto-${auto.tone}`}>
      <img class={auto.icon === LOCK_ICON ? 'cmp-ic-lock' : ''} src={auto.icon} alt="" {...dims(auto.icon)} draggable={false} />
      <span>{auto.text}</span>
    </p>
  ) : null;
  const cls = ['cmp-painel', `cmp-${s.verdict}`, p.pinned ? 'fixa' : 'previa', sheet ? 'cmp-folha' : ''].filter(Boolean).join(' ');
  return (
    <>
      {sheet ? <div class="cmp-fundo" aria-hidden="true" onClick={p.onClose} /> : null}
      <div ref={box} id="cmp-painel" class={cls} role="dialog" aria-modal={sheet ? true : undefined} aria-label={`${t('cmp.title')}: ${itemTitle(v.item)}`}
        tabIndex={-1} inert={!p.pinned} onKeyDown={trap}>
        {sheet ? <div class="cmp-alca" aria-hidden="true" /> : null}
        {/* um fechar por nível: a folha tem o × no alto (o × da janela fica atrás do fundo); a fixa no computador, "Fechar"
            no pé, longe do × da janela (o × no canto dela ficava logo abaixo dele) */}
        {p.pinned && sheet ? (
          <button type="button" class="cmp-fechar" aria-label={t('cmp.close')} onClick={p.onClose}>
            <img src={CLOSE_ICON} alt="" {...dims(CLOSE_ICON)} draggable={false} />
          </button>
        ) : null}
        <div class="cmp-corpo">
          <div class="cmp-col cmp-col-pecas">
            <section id="cmp-veredito" class={`cmp-veredito ${lockedWorn ? 'cmp-travado' : ''}`}>
              <img class={icon === MARK_ICON.better ? 'cmp-ic-seta' : icon === LOCK_ICON ? 'cmp-ic-lock' : 'cmp-ic-gema'} src={icon} alt="" {...dims(icon)} draggable={false} />
              <h3>{verdict}</h3>
              {reasons.length ? <ul>{reasons.map((r) => <li key={r}>{r}</li>)}</ul> : null}
            </section>
            {!sheet || v.slots.length > 1 ? (
              <div class="cmp-guia">
                {sheet ? null : (
                  <div class="cmp-abas">
                    <Choice label={t('cmp.tabs')} value={tab} options={TABS} text={(k) => <span>{t(`cmp.tab.${k}`)}</span>} onChange={(k) => setPicked({ id: v.itemId, tab: k })} />
                  </div>
                )}
                {v.slots.length > 1 ? (
                  <div class="cmp-qual">
                    <span aria-hidden="true">{t('cmp.with')}</span>
                    <Choice label={t('cmp.with')} value={s.slot} options={v.slots.map((x) => x.slot)} onChange={p.onSlot}
                      name={(k) => `${t(`slot.${k}`)}: ${wornShort(v.slots.find((x) => x.slot === k))}`}
                      text={(k) => {
                        const x = v.slots.find((y) => y.slot === k);
                        return <><span class="cmp-qual-nome">{t(`slot.${k}`)}{x?.worn?.locked ? <img src={LOCK_ICON} alt="" {...dims(LOCK_ICON)} /> : null}</span><small>{wornShort(x)}</small></>;
                      }} />
                  </div>
                ) : null}
              </div>
            ) : null}
            <div id="cmp-aba-pecas" class={`cmp-aba cmp-aba-pecas ${on('pieces')}`}>
              <table class="cmp-pecas">
                <caption class="so-leitor">{t('cmp.title')}</caption>
                <colgroup><col /><col /><col class="cmp-col-dif" /></colgroup>
                <thead>
                  <tr>
                    <th scope="col" class={`cmp-th ${s.worn ? `r${s.worn.rarity}` : ''}`}><Head item={s.worn} who={t('cmp.worn', { slot: t(`slot.${s.slot}`) })} empty={t('cmp.empty', { slot: t(`slot.${s.slot}`) })} /></th>
                    <th scope="col" class={`cmp-th r${v.item.rarity}`}><Head item={v.item} who={t('cmp.bag')} empty="" /></th>
                    <th scope="col" class="cmp-dif-cab"><span aria-hidden="true">±</span><span class="so-leitor">{t('cmp.diff')}</span></th>
                  </tr>
                </thead>
                <tbody>{orderRows(s.rows).map((r) => <Row key={`${r.kind}|${r.stat}|${r.fixed ? 1 : 0}`} r={r} />)}</tbody>
              </table>
              {v.item.unique ? <UniqueBlock u={v.item.unique} /> : null}
              {sheet ? autoBox : null}
            </div>
          </div>
          <div id="cmp-aba-build" class={`cmp-col cmp-build cmp-aba cmp-aba-build ${on('build')}`}>
            <section aria-labelledby="cmp-build-h">
              <h4 id="cmp-build-h">{t('cmp.build')}
                <small>{v.zone.boss
                  ? t('cmp.build.sub', { zone: names.zone(v.zone.id), families: joinList(v.zone.families.map(names.mon)), boss })
                  : t('cmp.build.subNoBoss', { zone: names.zone(v.zone.id), families: joinList(v.zone.families.map(names.mon)) })}</small>
              </h4>
              <table class="cmp-skills">
                <thead>
                  <tr>
                    <th scope="col">{t('cmp.th.skill')}</th>
                    <th scope="col" title={t('cmp.th.zone.hint')}>{t('cmp.th.zone')}</th>
                    <th scope="col" title={t('cmp.th.boss.hint')}>{t('cmp.th.boss')}</th>
                  </tr>
                </thead>
                <tbody>
                  {s.skills.map((k) => (
                    <tr key={k.id}>
                      <th scope="row">
                        <span class="cmp-rot">
                          {skillIcon(k.id) ? <img src={skillIcon(k.id)} alt="" {...half(skillIcon(k.id))} draggable={false} /> : null}
                          <span class="cmp-sk">{names.skill(k.id)}
                            {k.rank[0] !== k.rank[1] ? <span class={`cmp-rank ${k.rank[1] < k.rank[0] ? 'desce' : 'sobe'}`}>{t('cmp.rank', { a: k.rank[0], b: k.rank[1] })}</span> : null}</span>
                        </span>
                      </th>
                      {k.zone && k.boss ? <>
                        <td><Val from={k.zone[0]} to={k.zone[1]} mode="pct" /></td>
                        <td><Val from={k.boss[0]} to={k.boss[1]} mode="pct" /></td>
                      </> : <>
                        <td class="cmp-fora" title={t('cmp.noDamage')}><span aria-hidden="true">—</span><span class="so-leitor">{t('cmp.noDamage')}</span></td>
                        <td class="cmp-fora" aria-hidden="true">—</td>
                      </>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <section aria-labelledby="cmp-hold-h">
              <h4 id="cmp-hold-h">{t('cmp.hold')}</h4>
              <table class="cmp-linhas">
                <tbody>
                  <Line icon={glyphIcon('blood')} label={t('cmp.life')} pair={s.life} mode="abs" />
                  <Line icon={itemIcon('tower_shield')} small label={t('cmp.defense')} hint={t('cmp.defense.hint')} pair={s.defense} mode="pct" />
                  <Line icon={itemIcon('tower_shield')} small label={t('cmp.zoneDefense', { types })} hint={t('cmp.zoneDefense.hint', { types })} pair={s.zoneDefense} mode="pct" />
                  <Line icon={glyphIcon('blood')} label={t('cmp.recovery')} hint={t('cmp.recovery.hint')} pair={s.recovery} mode="dec" />
                </tbody>
              </table>
              <ul class="cmp-res">
                {s.res.map((r) => (
                  <li key={r.type}>
                    {glyphIcon(r.type) ? <img src={glyphIcon(r.type)} alt="" {...dims(glyphIcon(r.type))} draggable={false} /> : null}
                    <span class="so-leitor">{t('cmp.res', { el: t(`dmg.${r.type}`) })}</span>
                    <Val from={r.from} to={r.to} mode="abs" />
                    {r.need !== null ? <small class={`cmp-pede ${r.to < r.need ? 'falta' : ''}`}>{t('cmp.need', { n: r.need })}</small> : null}
                  </li>
                ))}
              </ul>
            </section>
            {sheet ? null : autoBox}
          </div>
        </div>
        {p.pinned ? (
          <div class="cmp-acoes">
            <button type="button" class="acao-btn cmp-equipar" onClick={() => p.onEquip(s.slot)}>{t('cmp.equip', { in: t(`cmp.in.${s.slot}`) })}</button>
            {/* o cadeado da vestida mostra a peça dela e diz o espaço; o da fileira de ícones é o da peça da bolsa */}
            {s.worn ? (
              <Button cls="cmp-travar" pressed={lockedWorn} onClick={() => { if (s.worn) p.onLockWorn(s.worn); }}>
                <span class="cmp-travar-ic" aria-hidden="true">
                  {wornIcon ? <img class="cmp-travar-peca" src={wornIcon} alt="" {...dims(wornIcon)} draggable={false} /> : null}
                  <img class="cmp-travar-cad" src={LOCK_ICON} alt="" {...dims(LOCK_ICON)} draggable={false} />
                </span>
                <span class="cmp-travar-txt"><span>{t(lockedWorn ? 'cmp.unlockWorn' : 'cmp.lockWorn')}</span>{' '}<small>{t(`cmp.in.${s.slot}`)}</small></span>
              </Button>
            ) : null}
            {p.children ? <div class="cmp-mais" role="group" aria-label={t('cmp.bagActions')}>{p.children}</div> : null}
            {sheet ? null : <Button cls="cmp-sair" keys="Escape" onClick={p.onClose}>{t('cmp.closeShort')}<kbd aria-hidden="true">Esc</kbd></Button>}
            {s.worn ? <span class="cmp-explica">{t('cmp.lock.note')}</span> : null}
          </div>
        ) : <p class="cmp-dica" aria-hidden="true">{t('cmp.pinHint')}</p>}
      </div>
    </>
  );
}

/** Cabeçalho de uma peça: ícone, quem é (vestida em tal espaço, ou na bolsa), cadeado e o nome na cor da raridade. */
function Head({ item, who, empty }: { item: ItemView | null; who: string; empty: string }) {
  if (!item) return <div class="cmp-cab cmp-cab-vazio"><span class="cmp-quem">{empty}</span></div>;
  const icon = itemIcon(item.baseId);
  return (
    <div class="cmp-cab">
      {icon ? <img class="cmp-peca" src={icon} alt="" {...dims(icon)} draggable={false} /> : <span class="cmp-peca" />}
      <span class="cmp-quem">{who}{item.locked ? <img src={LOCK_ICON} alt={t('item.locked')} {...dims(LOCK_ICON)} draggable={false} /> : null}</span>
      <span class="cmp-nome"><span aria-hidden="true">{RARITY_SHAPE[item.rarity]}</span> {itemTitle(item)}</span>
      <span class="so-leitor">{rarityLabel(item)}</span>
    </div>
  );
}

/** Uma linha da tabela de afixos: vestida, na bolsa e a diferença (▲ verde, ▼ vermelho, = cinza). */
function Row({ r }: { r: CompareRow }) {
  const cell = (v: number | null) => (v === null
    ? <td class="cmp-af cmp-nada"><span aria-hidden="true">—</span><span class="so-leitor">{t('cmp.emptyRow')}</span></td>
    : <td class={`cmp-af ${r.fixed && r.kind === 'affix' ? 'cmp-fixo' : ''} ${r.kind === 'base' ? 'cmp-base' : ''}`}>{rowText(r, v)}</td>);
  const pctUnit = rowText(r, 1).includes('%') ? '%' : '';
  const d = r.diff;
  return (
    <tr>
      {cell(r.worn)}
      {cell(r.bag)}
      <td class={`cmp-dif ${d > 0 ? 'sobe' : d < 0 ? 'desce' : 'mesmo'}`}>
        {Math.abs(d) < 0.05 ? <><span aria-hidden="true">=</span><span class="so-leitor">{t('cmp.same')}</span></>
          : <><span aria-hidden="true">{d > 0 ? '▲' : '▼'} </span><span class="so-leitor">{t(d > 0 ? 'cmp.more' : 'cmp.less')} </span>{affixNum(Math.abs(d))}{pctUnit}</>}
      </td>
    </tr>
  );
}

/** Uma linha de "Para aguentar": rótulo com ícone, de → para e a diferença. */
function Line(p: { icon: string | undefined; small?: boolean; label: string; hint?: string; pair: [number, number]; mode: Mode }) {
  return (
    <tr title={p.hint}>
      <th scope="row"><span class="cmp-rot"><span class="cmp-ic-caixa">{p.icon ? <img src={p.icon} alt="" {...(p.small ? half(p.icon) : dims(p.icon))} draggable={false} /> : null}</span>{p.label}</span></th>
      <td><Val from={p.pair[0]} to={p.pair[1]} mode={p.mode} /></td>
    </tr>
  );
}

/** Antes → depois e a diferença: `pct` em porcentagem do valor (dano, defesa), `abs` e `dec` na mesma unidade. */
function Val({ from, to, mode }: { from: number; to: number; mode: Mode }) {
  const n = (x: number) => (mode === 'dec' ? dec1(x) : fmt(x));
  const d = to - from;
  const rel = from ? d / Math.abs(from) : 0;
  const same = mode === 'pct' ? Math.abs(rel) < 0.005 : Math.abs(d) < (mode === 'dec' ? 0.05 : 0.5);
  const size = mode === 'pct' ? `${Math.abs(Math.round(rel * 100)) || '<1'}%` : n(Math.abs(d));
  return (
    <span class="cmp-val">
      <span class="de">{n(from)}</span><span class="seta-de" aria-hidden="true">→</span><span class="so-leitor"> {t('cmp.to')} </span><b class="para">{n(to)}</b>
      {same ? <span class="delta mesmo"><span aria-hidden="true">=</span><span class="so-leitor">{t('cmp.same')}</span></span>
        : <span class={`delta ${d > 0 ? 'sobe' : 'desce'}`}><span aria-hidden="true">{d > 0 ? '▲' : '▼'} </span><span class="so-leitor">{t(d > 0 ? 'cmp.more' : 'cmp.less')} </span>{size}</span>}
    </span>
  );
}

/** Metade exata do tamanho nativo (48 → 24): a arte grande cabe na linha sem escala fracionada. */
function half(url: string | undefined): { width?: number; height?: number } {
  const d = dims(url);
  return d.width && d.height ? { width: Math.round(d.width / 2), height: Math.round(d.height / 2) } : {};
}

/** Os números da base primeiro, depois os implícitos (★) e os afixos, na ordem em que aparecem. */
function orderRows(rows: readonly CompareRow[]): CompareRow[] {
  const rank = (r: CompareRow) => (r.kind === 'base' ? 0 : r.fixed ? 1 : 2);
  return rows.toSorted((a, b) => rank(a) - rank(b));
}

function rowText(r: CompareRow, v: number): string {
  if (r.kind === 'affix') return t(`stat.${r.stat}`, { v: affixNum(v) });
  if (r.stat === 'dmg') return t('cmp.base.dmg', { v: dec1(v) });
  if (r.stat === 'block') return t('item.block', { v: affixNum(v) });
  if (r.stat === 'life') return t('item.lifeBase', { v: dec1(v) });
  return t('item.armor', { v: dec1(v) });
}

/** Os afixos da peça vestida, curtos, para o botão de escolher o anel. */
function wornShort(x: CompareSlotView | undefined): string {
  if (!x) return '';
  if (!x.worn) return t('cmp.empty', { slot: t(`slot.${x.slot}`) });
  const list = x.rows.filter((r) => r.kind === 'affix' && !r.fixed && r.worn !== null).map((r) => rowText(r, r.worn ?? 0));
  return list.join(', ') || itemTitle(x.worn);
}

const pctOf = (x: number) => `${Math.max(1, Math.round(x * 100))}%`;

function lossText(x: Veto, types: string, boss: string): string[] {
  switch (x.key) {
    case 'locked': return [];
    case 'skill': {
      const line = x.target === 'zone' ? t('cmp.loss.skill.zone', { skill: names.skill(x.skill), pct: pctOf(x.loss) })
        : t('cmp.loss.skill.boss', { skill: names.skill(x.skill), pct: pctOf(x.loss), boss });
      return [x.rank[0] !== x.rank[1] ? `${line} (${t('cmp.rank', { a: x.rank[0], b: x.rank[1] })})` : line];
    }
    case 'defense': return [t('cmp.loss.defense', { pct: pctOf(x.loss), types })];
    case 'recovery': return [t('cmp.loss.recovery', { pct: pctOf(x.loss), from: dec1(x.from), to: dec1(x.to) })];
    case 'res': return [t(`cmp.loss.res.${x.area}`, { el: t(`dmg.${x.type}`), have: x.have, need: x.need })];
  }
}

function gainText(g: Gain, types: string): string {
  switch (g.key) {
    case 'skill': {
      const line = t('cmp.gain.skill', { skill: names.skill(g.skill), pct: pctOf(g.gain) });
      return g.rank[0] !== g.rank[1] ? `${line} (${t('cmp.rank', { a: g.rank[0], b: g.rank[1] })})` : line;
    }
    case 'defense': return t('cmp.gain.defense', { pct: pctOf(g.gain), types });
    case 'life': return t('cmp.gain.life', { n: fmt(g.n) });
  }
}

/** A caixa da troca automática: o que ela (ou "Equipar melhorias") faz com a peça aqui, e por quê. */
function autoText(v: CompareView, s: CompareSlotView, why: string): { text: string; tone: 'bom' | 'aviso' | 'travado' | 'neutro'; icon: string } | null {
  const who = t(v.autoOn ? 'cmp.who.auto' : 'cmp.who.manual');
  const where = s.autoSlot ? t(`cmp.in.${s.autoSlot}`) : '';
  switch (s.auto) {
    case 'equip': case 'elsewhere': return { text: t(`cmp.auto.${s.auto}`, { who, in: where }), tone: 'bom', icon: GEM_ICON.bom };
    case 'keep': return { text: t('cmp.auto.keep', { who, why }), tone: 'aviso', icon: MARK_ICON.warn };
    case 'locked': return { text: t('cmp.auto.locked', { who, name: s.worn ? itemTitle(s.worn) : '', of: t(`cmp.of.${s.slot}`) }), tone: 'travado', icon: LOCK_ICON };
    case 'other': return { text: t('cmp.auto.other', { who, in: where }), tone: 'neutro', icon: MARK_ICON.info };
    case 'later': case 'brand': case 'unique': return { text: t(`cmp.auto.${s.auto}`, { who }), tone: 'neutro', icon: MARK_ICON.info };
    case 'none': return null;
  }
}

/** "a", "a e b", "a, b e c". */
function joinList(list: readonly string[]): string {
  if (list.length <= 1) return list[0] ?? '';
  return `${list.slice(0, -1).join(', ')}${t('cmp.and')}${list.at(-1) ?? ''}`;
}
