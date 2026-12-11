import type { ComponentChildren } from 'preact';
import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Command } from '../../bridge/protocol';
import type { MilestoneView, SkillView, StateSnapshot } from '../../bridge/snapshots';
import { fmt, names, t } from '../../i18n';
import { ActionButton, Button, Choice, Numero } from '../kit';
import { dims, glyphIcon, insigniaArt, insigniaGlyph, itemIcon, skillIcon } from '../icons';
import { rising } from '../insigniaKit';
import { InsigniaPanel } from './insigniaScreen';
import { HeroSprite, HERO_STRIKE_H, HERO_STRIKE_W } from '../heroSprite';
import { prefs } from '../prefs';
import { selectTab } from '../nav';
import { askConfirm, useAct, useRuntime } from '../runtime';
import { canHover, isTouch } from '../touch';
import { glyphOf, paramText } from './skills';
import emberUrl from '../../assets/fx/ember.png';
import slashUrl from '../../assets/fx/slash.png';

/**
 * Skills (Tela do Herói), no desenho do esqueleto aprovado (docs/auditoria/2026-12-10-ui/prototipo-skills): a barra
 * com as 4 vagas embaixo, a skill em foco no centro (ícone grande, como a heroína a usa, as opções da vaga, a trilha de
 * 10 ranks com os marcos e as Insígnias), a heroína à esquerda com o poço de pontos e o Redistribuir, e os três números
 * à direita com a prévia (+1 rank, trocar a skill da vaga, encaixar uma Insígnia). Tudo vem pronto do worker.
 */
type Kind = SkillView['kind'];
const KINDS: Kind[] = ['main', 'area', 'buff', 'ultimate'];

/** Medalhão da Insígnia (arte da F8, 32 px na fileira dos ranks); sem a arte, o glifo provisório. */
const insArt = (id: string): string | undefined => insigniaArt(id, 32) ?? insigniaGlyph(id);

/** As duas vistas da tela: a dos ranks e a das Insígnias (esqueleto prototipo-insignias). Fica entre aberturas da tela. */
export type SkillsViewId = 'ranks' | 'insignias';
export const skillsView = signal<SkillsViewId>('ranks');
const VIEWS: readonly SkillsViewId[] = ['ranks', 'insignias'];

/** Ao lado do título da tela: o nível e a troca de vista (Ranks · Insígnias). */
export function SkillsSubtitle({ state }: { state: StateSnapshot }) {
  return (
    <span class="skl-vista">
      {state.char ? <span>{t('char.level', { n: state.char.level })}</span> : null}
      {state.tree ? <Choice label={t('skl.view')} value={skillsView.value} options={VIEWS} text={(k) => t(`skl.view.${k}`)} onChange={(k) => { skillsView.value = k; }} /> : null}
    </span>
  );
}

type Preview = { dps: number; life: number; ehp: number };
type Hover = { title: string; base?: string; text?: string; note?: string; color: string; at: DOMRect; preview?: Preview | null; actions?: ComponentChildren };
type Tip = (make: (at: DOMRect) => Hover | null) => { onMouseEnter: (e: Event) => void; onFocus: (e: Event) => void; onMouseLeave: () => void; onBlur: () => void };
interface Flight { id: number; x: number; y: number; dx: number; dy: number }
/** O que se arrasta: uma skill (para a vaga) ou uma Insígnia (para o encaixe). */
type Drag = { kind: 'skill'; id: string } | { kind: 'ins'; id: string };

export function SkillsScreen({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const { sfx } = useRuntime();
  const tree = state.tree;
  const [viewId, setView] = useState<string | null>(null);
  const [hover, setHover] = useState<Hover | null>(null);
  const [pinned, setPinned] = useState<Hover | null>(null);
  const [strike, setStrike] = useState(0);
  const [shake, setShake] = useState<{ key: string; n: number } | null>(null);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [ghost, setGhost] = useState<{ drag: Drag; x: number; y: number; target: string | null } | null>(null);
  const [used, setUsed] = useState(false);
  /** Marco que acabou de ser alcançado (os medalhões dele acendem) e vaga que acabou de receber uma skill. */
  const [lit, setLit] = useState<{ id: string; at: number; n: number } | null>(null);
  const [got, setGot] = useState<{ k: Kind; n: number } | null>(null);
  const [socketed, setSocketed] = useState<{ i: number; n: number } | null>(null);
  const [scale, setScale] = useState(3);
  /** A guardada escolhida na vista das Insígnias (e de qual skill): a prévia sai do snapshot atual, nunca de uma cópia. */
  const [insSel, setInsSel] = useState<{ skill: string; id: string } | null>(null);
  const poco = useRef<HTMLSpanElement | null>(null);
  const heroBox = useRef<HTMLDivElement | null>(null);
  const seq = useRef(0);
  const drag = useRef<{ d: Drag; x0: number; y0: number; started: boolean; touch: boolean; armed: boolean; timer: ReturnType<typeof setTimeout> | null } | null>(null);
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const later = (fn: () => void, ms: number) => { const id = setTimeout(() => { timers.current.delete(id); fn(); }, ms); timers.current.add(id); };
  useEffect(() => () => { for (const id of timers.current) clearTimeout(id); }, []);

  // A heroína em escala inteira (até 3×) no espaço que sobra acima do poço, com folga para o golpe.
  useEffect(() => {
    const el = heroBox.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setScale(Math.max(1, Math.min(3, Math.floor(r.height / HERO_STRIKE_H), Math.floor(r.width / HERO_STRIKE_W))));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [!!state.tree && !!state.stats]);

  // arrastar uma skill até a vaga ou uma Insígnia até o encaixe (ponteiro: mouse e, segurando antes, toque)
  const targetAt = (x: number, y: number): string | null => {
    const el = document.elementFromPoint(x, y);
    return el instanceof Element ? el.closest<HTMLElement>('[data-drop]')?.dataset.drop ?? null : null;
  };
  const dropRef = useRef<(d: Drag, target: string) => void>(() => undefined);
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const far = Math.hypot(e.clientX - d.x0, e.clientY - d.y0);
      if (!d.started) {
        if (d.touch && !d.armed) { if (far > 8) { if (d.timer) clearTimeout(d.timer); drag.current = null; } return; }
        if (far <= 6) return;
        d.started = true;
        setHover(null);
      }
      setGhost({ drag: d.d, x: e.clientX, y: e.clientY, target: targetAt(e.clientX, e.clientY) });
    };
    const up = (e: PointerEvent) => {
      const d = drag.current;
      drag.current = null;
      if (!d) return;
      if (d.timer) clearTimeout(d.timer);
      if (!d.started) return;
      setGhost(null);
      const target = targetAt(e.clientX, e.clientY);
      if (target) dropRef.current(d.d, target);
    };
    const cancel = () => { drag.current = null; setGhost(null); };
    const touchMove = (e: TouchEvent) => { if (drag.current?.started) e.preventDefault(); };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', cancel);
    addEventListener('touchmove', touchMove, { passive: false });
    return () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel); removeEventListener('touchmove', touchMove); };
  }, []);

  if (!tree || !state.stats) return null;
  const skills = tree.skills;
  const onBar = (id: string) => tree.loadout.includes(id);
  const view = skills.find((s) => s.id === viewId) ?? skills.find((s) => s.id === tree.loadout[0]) ?? skills[0];
  if (!view) return null;
  const s = state.stats;
  const touch = isTouch();
  // pontos de skill (só ranks); os de Talento são da tela de Talentos (separados desde a F11)
  const points = tree.skillPoints;
  const talentPts = tree.talentPoints;
  const slotOf = (k: Kind) => tree.slotKinds.indexOf(k);
  const barSkill = (k: Kind) => skills.find((x) => x.id === tree.loadout[slotOf(k)]) ?? null;

  const run = async (cmd: Command): Promise<boolean> => (await act(cmd)).ok;
  const enter = (h: Hover) => { if (canHover()) setHover(h); };
  const leave = () => setHover(null);
  /** Carta ao passar o mouse ou ao chegar pelo teclado (no toque não: lá o toque seleciona e a carta fica presa). */
  const tip: Tip = (make) => {
    const show = (e: Event) => { const h = make((e.currentTarget as Element).getBoundingClientRect()); if (h) enter(h); };
    return { onMouseEnter: show, onFocus: show, onMouseLeave: leave, onBlur: leave };
  };
  const nope = (key: string) => setShake((x) => ({ key, n: (x?.n ?? 0) + 1 }));
  const look = (id: string, hit = true) => { setView(id); setPinned(null); if (hit) setStrike((n) => n + 1); };

  /** Brasa voando do poço até a marca (só aparência; com "Reduzir tremidas" não voa). */
  const fly = (to: Element | null) => {
    const a = poco.current?.getBoundingClientRect();
    const b = to?.getBoundingClientRect();
    const land = () => sfx?.play('material');
    if (!a || !b || prefs.peek().reduceFx) { land(); return; }
    const f: Flight = { id: ++seq.current, x: a.left + a.width / 2, y: a.top + a.height / 2, dx: b.left + b.width / 2 - (a.left + a.width / 2), dy: b.top + b.height / 2 - (a.top + a.height / 2) };
    setFlights((x) => [...x, f]);
    later(() => { land(); setFlights((x) => x.filter((y) => y !== f)); }, 420);
  };
  const rankUp = async (sk: SkillView, from: Element | null) => {
    if (!sk.canRankUp) { nope(`m-${sk.rankWithItems + 1}`); return; }
    setUsed(true);
    if (!(await run({ type: 'allocNode', nodeId: sk.id }))) return;
    fly(from);
    const at = sk.rankWithItems + 1;
    if (sk.milestones.some((m) => m.at === at)) { setLit((x) => ({ id: sk.id, at, n: (x?.n ?? 0) + 1 })); sfx?.play('unlock'); }
  };
  const equip = async (sk: SkillView) => {
    const slot = slotOf(sk.kind);
    if (sk.rank <= 0 || slot < 0 || onBar(sk.id)) return;
    if (!(await run({ type: 'setLoadout', slot, skillId: sk.id }))) return;
    sfx?.play('unlock');
    look(sk.id);
    setGot((x) => ({ k: sk.kind, n: (x?.n ?? 0) + 1 }));
    // o botão "Pôr na barra" some com a troca: o foco vai para o ícone grande (o teclado não se perde)
    later(() => { if (!document.activeElement || document.activeElement === document.body) document.querySelector<HTMLElement>('.skl .grande')?.focus(); }, 0);
  };
  const socket = async (insId: string, index: number) => {
    if (!(await run({ type: 'setInsignia', skillId: view.id, index, insigniaId: insId }))) return;
    sfx?.play('unlock');
    setSocketed((x) => ({ i: index, n: (x?.n ?? 0) + 1 }));
  };
  dropRef.current = (d, target) => {
    if (d.kind === 'skill' && target.startsWith('vaga:')) {
      const sk = skills.find((x) => x.id === d.id);
      if (sk && target === `vaga:${sk.kind}`) void equip(sk);
    } else if (d.kind === 'ins' && target.startsWith('encaixe:')) {
      void socket(d.id, Number(target.slice(8)));
    }
  };
  const startDrag = (e: PointerEvent, d: Drag) => {
    if (e.button !== 0) return;
    const touchPtr = e.pointerType === 'touch';
    const st = { d, x0: e.clientX, y0: e.clientY, started: false, touch: touchPtr, armed: false, timer: null as ReturnType<typeof setTimeout> | null };
    if (touchPtr) st.timer = setTimeout(() => { st.armed = true; }, 350);
    drag.current = st;
  };

  const reset = () => {
    setHover(null);
    const price = tree.freeReset ? t('attr.reset.free.long') : t('attr.reset.cost.long', { v: fmt(tree.resetCost) });
    askConfirm(t('skl.reset.confirm', { n: tree.skillSpent, price }), () => void act({ type: 'resetTree', part: 'skills' }));
  };

  const shown = pinned ?? hover;
  const insView = skillsView.value === 'insignias';
  const insPreview = insView && insSel?.skill === view.id ? view.insigniaOptions.find((o) => o.id === insSel.id)?.preview ?? null : null;
  const preview = shown?.preview ?? insPreview;
  const current = barSkill(view.kind);

  return (
    <div class={`skl ${ghost ? 'arrastando' : ''} ${insView ? 'vista-ins' : ''}`}>
      {insView ? <InsigniaPanel key={view.id} view={view} owned={state.trades.insignia.owned} run={run} onChoose={(id) => setInsSel(id ? { skill: view.id, id } : null)} /> : (
      <section class="skl-palco" aria-label={t('skl.stage')}>
        <div class="skl-heroi">
          <div class="skl-heroina" ref={heroBox} aria-hidden="true">
            <div class="plataforma" />
            <HeroSprite scale={scale} strike={strike} />
            {strike > 0 && !prefs.value.reduceFx ? <img key={strike} class="corte" src={slashUrl} alt="" {...dims(slashUrl)} /> : null}
          </div>
          <div class="poco">
            <span class="brasas" aria-hidden="true">{Array.from({ length: Math.min(points, 5) }, (_, i) => <img key={i} src={emberUrl} alt="" {...dims(emberUrl)} />)}</span>
            <span class={`conta ${points === 0 ? 'zero' : ''}`} ref={poco} aria-live="polite">{points === 0 ? t('attr.points0') : points === 1 ? t('attr.points1') : t('attr.points', { n: points })}</span>
            {/* com nome e preço (o usuário não achou a ampulheta sozinha) */}
            <ActionButton disabled={tree.skillSpent <= 0} onClick={reset}
              {...tip((at) => ({ color: '#c4894a', title: t('skl.reset'), text: t('skl.reset.help'), at }))}>
              {glyphIcon('time') ? <img src={glyphIcon('time')} alt="" {...dims(glyphIcon('time'))} /> : null}
              {t('act.redistribute', { price: tree.freeReset ? t('attr.reset.free') : t('attr.reset.cost', { v: fmt(tree.resetCost) }) })}
            </ActionButton>
          </div>
          {tree.pointSink !== 'skills' && (points > 0 || talentPts > 0) ? (
            // ponto de skill sem skill para subir (espera o teto do nível) ou só pontos de Talento: o motivo e o caminho até
            // onde eles entram (teste do usuário); o ponto de skill nunca vai para os Talentos
            <div class="sem-destino">
              <p role="status">{points > 0 ? (tree.rankCapNext ? t('skl.cap.next', { r: tree.rankCap + 1, n: tree.rankCapNext }) : t('skl.cap.max')) : null}
                {points > 0 && tree.pointSink === 'talents' ? ' ' : null}
                {tree.pointSink === 'talents' ? t(talentPts === 1 ? 'skl.cap.talents1' : 'skl.cap.talents', { n: talentPts }) : null}</p>
              {tree.pointSink === 'talents' ? <ActionButton onClick={() => selectTab('talents')}>{t('skl.toTalents')}</ActionButton> : null}
            </div>
          ) : <p class={`dica-unica ${points > 0 && !used ? '' : 'oculta'}`}>{t(touch ? 'skl.hint.touch' : 'skl.hint')}</p>}
        </div>

        <section class="skl-foco" aria-label={names.skill(view.id)}>
          <div class="cabeca">
            <button type="button" class={`grande ${onBar(view.id) ? 'equipada' : ''} ${view.rank === 0 ? 'apagada' : ''} ${shake?.key === 'grande' ? `nega b${shake.n % 2}` : ''}`}
              aria-label={`${names.skill(view.id)}: ${view.canRankUp ? t('skl.big.up') : t('skl.big.info')}`}
              onClick={(e) => {
                // no toque, o ícone grande abre a carta com a descrição (sem passar o mouse não haveria como lê-la)
                if (!canHover()) {
                  const at = e.currentTarget.getBoundingClientRect();
                  setPinned({ color: '#f07a24', title: names.skill(view.id), base: t(`skills.slot.${view.kind}`), text: t(`skill.${view.id}.desc`), at, preview: view.canRankUp ? view.rankPreview : null,
                    actions: view.canRankUp ? <button type="button" class="btn btn-small" onClick={() => { setPinned(null); void rankUp(view, document.querySelector('.skl .marca.proxima')); }}>{t('skl.rankUp')}</button> : undefined });
                  return;
                }
                // sem duplo clique aqui: cada clique sobe 1 rank (pôr na barra é arrastar ou "Pôr na barra")
                if (view.canRankUp) void rankUp(view, document.querySelector('.skl .marca.proxima') ?? e.currentTarget);
                else nope('grande');
              }}
              onPointerDown={(e) => { if (view.rank > 0 && !onBar(view.id)) startDrag(e, { kind: 'skill', id: view.id }); }}
              {...tip((at) => ({ color: '#f07a24', title: names.skill(view.id), base: onBar(view.id) ? t('skl.onBar') : view.rank > 0 ? t('skl.dragToSlot') : t('skl.learnFirst'), text: t(`skill.${view.id}.desc`), at }))}>
              {skillIcon(view.id) ? <img src={skillIcon(view.id)} alt="" {...dims(skillIcon(view.id))} /> : null}
            </button>
            <div class="cabeca-texto">
              <h3>{names.skill(view.id)}</h3>
              <div class="tipo">
                {t(`skills.slot.${view.kind}`)} · {view.rank === 0 ? t('skl.notLearned') : <>{t('skl.rank')} <b class="num">{view.rankWithItems}</b></>}
                {view.rank > 0 && view.rankWithItems > view.rank ? <span class="mais"> ({t('skills.rankItems', { n: view.rankWithItems - view.rank })})</span> : null}
                {view.rank > 0 && !onBar(view.id) ? ` · ${t('skl.offBar')}` : null}
              </div>
              <div class="usos">{uses(view, tip, setPinned)}</div>
              {view.rank === 0 ? (
                view.canRankUp
                  ? <ActionButton onClick={() => void rankUp(view, document.querySelector('.skl .marca.proxima'))}>{t('skl.learn')}</ActionButton>
                  : <span class="trava">{view.err ? t(view.err, lockParams(view.errParams)) : t('skl.noPoints')}</span>
              ) : !onBar(view.id) ? (
                <span class="troca">
                  <ActionButton onClick={() => void equip(view)}>{t('skl.toBar')}</ActionButton>
                  {current ? <span class="sai">{t('skl.leaves', { skill: names.skill(current.id) })}</span> : null}
                </span>
              ) : null}
            </div>
            <div class="opcoes">
              <small>{t('skl.options', { slot: t(`skills.slot.${view.kind}`) })}</small>
              <div class="irmas">
                {skills.filter((x) => x.kind === view.kind).map((x) => (
                  <button key={x.id} type="button" data-skill={x.id} class={`irma ${x.rank ? '' : 'zero'} ${x.id === view.id ? 'vendo' : ''} ${onBar(x.id) ? 'na-barra' : ''}`}
                    aria-label={`${names.skill(x.id)}, ${x.rank ? t('skills.rankShort', { r: x.rankWithItems }) : t('skl.notLearned')}${onBar(x.id) ? `, ${t('skl.onBar')}` : ''}`}
                    aria-pressed={x.id === view.id}
                    onClick={() => look(x.id, false)}
                    onDblClick={() => void equip(x)}
                    onPointerDown={(e) => { if (x.rank > 0 && !onBar(x.id)) startDrag(e, { kind: 'skill', id: x.id }); }}
                    {...tip((at) => ({ color: '#c4894a', title: names.skill(x.id), base: onBar(x.id) ? t('skl.onBar') : x.rank ? t('skills.rankShort', { r: x.rankWithItems }) : t('skl.notLearned'),
                      text: t(`skill.${x.id}.desc`), note: onBar(x.id) ? undefined : x.rank ? t('skl.swapHelp') : t('skl.learnHelp'), preview: x.swapPreview, at }))}>
                    {skillIcon(x.id) ? <img src={skillIcon(x.id)} alt="" {...dims(skillIcon(x.id))} /> : null}
                    <b class="num">{x.rankWithItems}</b>
                    {onBar(x.id) ? <span class="tag">{t('skl.onBarTag')}</span> : null}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <Track view={view} tree={tree} shake={shake} lit={lit} tip={tip} rankUp={rankUp} nope={nope}
            refund={() => { setPinned(null); void run({ type: 'refundSkill', skillId: view.id }).then((ok) => { if (ok) sfx?.play('material'); }); }}
            choose={(m, optionId) => void run({ type: 'chooseBranch', skillId: view.id, at: m.at, optionId }).then((ok) => { if (ok) sfx?.play('unlock'); })}
            pin={(h) => setPinned((cur) => (cur && cur.title === h.title ? null : h))} />

          <div class="skl-insignias">
            {/* o rótulo e, embaixo, o caminho para a vista das Insígnias (na fileira ele empurrava as guardadas para 2 linhas) */}
            <div class="rotulo">
              <h4>{t('skills.insignias')}</h4>
              <span class="ver-ins"><Button small onClick={() => { setHover(null); setPinned(null); skillsView.value = 'insignias'; }}>{t('skl.toInsignias')}</Button></span>
            </div>
            {view.insignias.map((g, i) => (
              <button key={i} type="button" class={`encaixe ${g ? 'cheio' : ''} ${socketed?.i === i ? `recebe b${socketed.n % 2}` : ''} ${ghost?.drag.kind === 'ins' ? 'alvo-possivel' : ''} ${ghost?.target === `encaixe:${i}` ? 'alvo' : ''}`} data-drop={`encaixe:${i}`}
                aria-label={g ? `${names.ins(g)}. ${t('skl.unsocketKey')}` : t('skills.emptySocket')}
                onContextMenu={(e) => { e.preventDefault(); if (g) void run({ type: 'setInsignia', skillId: view.id, index: i, insigniaId: null }); }}
                onKeyDown={(e) => { if (g && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); void run({ type: 'setInsignia', skillId: view.id, index: i, insigniaId: null }); } }}
                onClick={(e) => { if (!canHover() && g) setPinned({ color: '#c07af0', title: names.ins(g), text: t(`ins.${g}.desc`, paramText(view.socketedParams[g] ?? {})), at: e.currentTarget.getBoundingClientRect(),
                  actions: <button type="button" class="btn btn-small" onClick={() => { setPinned(null); void run({ type: 'setInsignia', skillId: view.id, index: i, insigniaId: null }); }}>{t('skills.unsocket')}</button> }); }}
                {...tip((at) => ({ color: '#c07af0', title: g ? names.ins(g) : t('skills.emptySocket'), text: g ? t(`ins.${g}.desc`, paramText(view.socketedParams[g] ?? {})) : t('skl.socketHelp'), note: g ? t('skl.unsocketHelp') : undefined, at }))}>
                {g && insArt(g) ? <img src={insArt(g)} alt="" {...dims(insArt(g))} /> : null}
              </button>
            ))}
            <span class="separa" aria-hidden="true" />
            <div class="sacola" role="group" aria-label={t('skills.bag')}>
              {view.insigniaOptions.length === 0 ? <span class="vazia">{t('skl.noInsignias')}</span> : view.insigniaOptions.map((o) => (
                <button key={o.id} type="button" class="gema" aria-label={`${names.ins(o.id)}, ${o.count}. ${t('skl.gemHelp')}`}
                  onDblClick={() => void socket(o.id, o.index)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void socket(o.id, o.index); } }}
                  onClick={(e) => { if (!canHover()) setPinned({ color: '#c07af0', title: names.ins(o.id), base: t('skl.stored', { n: o.count }), text: t(`ins.${o.id}.desc`, paramText(o.params)), preview: o.preview, at: e.currentTarget.getBoundingClientRect(),
                    actions: <button type="button" class="btn btn-small" onClick={() => { setPinned(null); void socket(o.id, o.index); }}>{t('skl.socket')}</button> }); }}
                  onPointerDown={(e) => startDrag(e, { kind: 'ins', id: o.id })}
                  {...tip((at) => ({ color: '#c07af0', title: names.ins(o.id), base: t('skl.stored', { n: o.count }), text: t(`ins.${o.id}.desc`, paramText(o.params)), note: t('skl.gemHelp'), preview: o.preview, at }))}>
                  {insArt(o.id) ? <img src={insArt(o.id)} alt="" {...dims(insArt(o.id))} /> : null}
                  {o.count > 1 ? <b class="num">{o.count}</b> : null}
                  {rising(o.gain).length ? <span class="seta" aria-hidden="true">▲</span> : null}
                </button>
              ))}
            </div>
          </div>
        </section>
      </section>
      )}

      <section class="numeros" aria-label={t('equip.numbers')}>
        <Numero k="dano" icon={skillIcon('cleave')} label={t('equip.dps')} value={Math.round(s.dps)} delta={preview?.dps ?? 0} />
        <Numero k="vida" icon={glyphIcon('blood')} label={t('equip.life')} value={Math.round(s.life)} delta={preview?.life ?? 0} />
        <Numero k="defesa" icon={itemIcon('tower_shield')} label={t('equip.defense')} value={s.ehp.total} delta={preview?.ehp ?? 0} hint={t('equip.defense.hint')} />
      </section>

      <section class="skl-barra" aria-label={t('skills.loadout')}>
        {KINDS.map((k) => {
          const sk = barSkill(k);
          const locked = !sk && skills.some((x) => x.kind === k && x.err === 'err.slotLocked');
          return (
            <div key={k} class={`vaga ${view.kind === k ? 'on' : ''} ${ghost?.target === `vaga:${k}` ? 'alvo' : ''} ${ghost?.drag.kind === 'skill' && skills.find((x) => x.id === ghost.drag.id)?.kind === k ? 'alvo-possivel' : ''}`} data-drop={`vaga:${k}`}>
              <small>{t(`skills.slot.${k}`)}</small>
              <button type="button" class={`${sk ? '' : 'zero'} ${got?.k === k ? `recebe b${got.n % 2}` : ''}`}
                aria-label={sk ? `${t(`skills.slot.${k}`)}: ${names.skill(sk.id)}, ${t('skills.rankShort', { r: sk.rankWithItems })}` : `${t(`skills.slot.${k}`)}: ${locked ? t('skl.slotLocked') : t('skl.emptySlot')}`}
                onClick={() => { const first = sk ?? skills.find((x) => x.kind === k); if (first) look(first.id); }}
                {...tip((at) => (sk ? { color: '#f07a24', title: names.skill(sk.id), base: `${t(`skills.slot.${k}`)} · ${t('skills.rankShort', { r: sk.rankWithItems })}`, text: t(`skill.${sk.id}.desc`), at } : null))}>
                {sk && skillIcon(sk.id) ? <img class="ic" src={skillIcon(sk.id)} alt="" {...dims(skillIcon(sk.id))} /> : null}
                {sk && points > 0 && sk.canRankUp ? <img class="faisca" src={emberUrl} alt="" {...dims(emberUrl)} aria-hidden="true" /> : null}
                {sk ? <b class="num">{sk.rankWithItems}</b> : null}
              </button>
              <span class="pips" aria-hidden="true">{(sk?.insignias ?? [null, null]).map((g, i) => <i key={i} class={g ? 'cheia' : ''} />)}</span>
            </div>
          );
        })}
      </section>

      {shown ? <SkillCard h={shown} pinned={!!pinned} onClose={() => setPinned(null)} /> : null}
      {ghost ? <img class="arrasto" src={ghost.drag.kind === 'skill' ? skillIcon(ghost.drag.id) : insArt(ghost.drag.id)} alt="" {...dims(ghost.drag.kind === 'skill' ? skillIcon(ghost.drag.id) : insArt(ghost.drag.id))} style={{ left: `${ghost.x}px`, top: `${ghost.y}px` }} /> : null}
      {flights.map((f) => <img key={f.id} class="voo" src={emberUrl} alt="" {...dims(emberUrl)} aria-hidden="true" style={{ left: `${f.x}px`, top: `${f.y}px`, '--dx': `${f.dx}px`, '--dy': `${f.dy}px` }} />)}
    </div>
  );
}

/** Números do texto de vaga fechada: a zona vira o nome dela. */
function lockParams(p: Record<string, string | number> | null): Record<string, string | number> | undefined {
  if (!p) return undefined;
  return typeof p.zone === 'string' ? { ...p, zone: names.zone(p.zone) } : p;
}

/** Como a heroína usa a skill, em ícones com número; a frase vai para a carta. */
function uses(sk: SkillView, tip: Tip, pin: (h: Hover) => void): ComponentChildren {
  const u = sk.use;
  const out: { key: string; icon: string; text: string; help: string }[] = [];
  if (u.aura) out.push({ key: 'aura', icon: 'shield', text: t('skl.use.aura'), help: t('skills.when.aura') });
  if (u.cooldown > 0) out.push({ key: 'cd', icon: 'time', text: t('skl.use.seconds', { s: fmt(u.cooldown) }), help: t('skills.use.cooldown', { s: fmt(u.cooldown) }) });
  if (u.mana > 0) out.push({ key: 'mana', icon: 'mana', text: String(u.mana), help: t('skills.use.mana', { n: u.mana }) });
  if (u.furyCost > 0) out.push({ key: 'fury', icon: 'fury', text: String(u.furyCost), help: t('skills.use.fury', { n: u.furyCost, min: u.furyMin }) });
  if (sk.kind === 'area') out.push({ key: 'area', icon: 'area', text: `${u.minEnemies}+`, help: t('skills.when.area', { n: u.minEnemies }) });
  if (sk.kind === 'ultimate') out.push({ key: 'ult', icon: 'boss', text: `${u.minEnemies}+`, help: t('skills.when.ultimate', { n: u.minEnemies }) });
  if (u.duration > 0) out.push({ key: 'dur', icon: 'speed', text: t('skl.use.seconds', { s: fmt(u.duration) }), help: t('skills.use.duration', { s: fmt(u.duration) }) });
  return out.map((o) => (
    <button key={o.key} type="button" class={`uso uso-${o.key}`} aria-label={o.help}
      onClick={(e) => { if (!canHover()) pin({ color: '#9a8aa6', title: o.help, at: e.currentTarget.getBoundingClientRect() }); }}
      {...tip((at) => ({ color: '#9a8aa6', title: o.help, at }))}>
      {o.icon === 'mana' ? <i class="orbe-mana" aria-hidden="true" /> : glyphIcon(o.icon) ? <img src={glyphIcon(o.icon)} alt="" {...dims(glyphIcon(o.icon))} /> : null}
      {o.text}
    </button>
  ));
}

/**
 * A trilha de 10 ranks: marcas na linha (laranja os seus pontos, azul o que vem dos itens), a próxima pulsa e sobe com
 * um clique, o botão direito na última devolve, a tracejada marca o teto do nível; os marcos são medalhões com o glifo
 * do efeito, e nos ranks de escolha a trilha abre em dois (o escolhido aceso; clicar no outro troca).
 */
function Track(p: {
  view: SkillView; tree: NonNullable<StateSnapshot['tree']>; shake: { key: string; n: number } | null; lit: { id: string; at: number; n: number } | null;
  tip: Tip; rankUp: (sk: SkillView, from: Element | null) => Promise<void>; nope: (key: string) => void;
  refund: () => void; choose: (m: MilestoneView, optionId: string) => void; pin: (h: Hover) => void;
}) {
  const { view, tree } = p;
  const r = view.rankWithItems;
  const items = r - view.rank;
  const capTop = view.cap + (view.rank > 0 ? items : 0);
  const marks = Array.from({ length: 10 }, (_, k) => k + 1);
  return (
    <div class="skl-trilha" role="group" aria-label={t('skl.track', { r, cap: view.cap })} style={{ '--acesa': String(Math.min(r, 10)) }}>
      <div class="linha-base" aria-hidden="true" />
      <div class="linha-acesa" aria-hidden="true" />
      {capTop < 10 ? <div class="teto" aria-hidden="true" style={{ '--i': String(capTop) }} /> : null}
      {view.milestones.flatMap((m) => (m.options ?? [null]).map((o, k) => {
        const id = o ? o.id : m.id ?? `r${m.at}`;
        const params = o ? o.params : m.params;
        const chosen = o ? o.chosen : true;
        const reached = m.reached;
        const pending = !!m.options && reached && !m.options.some((x) => x.chosen);
        const estado = !reached ? 'apagado' : pending ? 'pendente' : chosen ? 'aceso' : 'outro';
        const g = glyphOf(params);
        const h: Hover = { color: g.el === 'fogo' ? '#f07a24' : g.el === 'gelo' ? '#8ab8ff' : g.el === 'raio' ? '#ffd84a' : '#c4894a', title: t(`branch.${id}`),
          base: `${t('skills.atRank', { n: m.at })}${o ? ` · ${t('skl.choiceOf2')}` : ''}`, text: t(`branch.${id}.desc`, paramText(params)),
          note: o && reached ? t(chosen ? 'skl.chosen' : 'skl.clickToSwap') : undefined, at: new DOMRect() };
        return (
          <span key={`${m.at}-${k}`}>
            <span class={`haste ${reached && chosen ? 'acesa' : ''} ${k === 0 ? 'cima' : 'baixo'}`} aria-hidden="true" style={{ '--i': String(m.at) }} />
            <button type="button" class={`medalhao ${estado} ${k === 0 ? 'cima' : 'baixo'} ${p.lit?.id === view.id && p.lit.at === m.at ? `acende b${p.lit.n % 2}` : ''}`} style={{ '--i': String(m.at) }}
              aria-label={`${t(`branch.${id}`)} (${t('skills.atRank', { n: m.at })})${o ? `, ${t(chosen ? 'skl.chosenShort' : 'skl.otherChoice')}` : ''}`} aria-pressed={o ? chosen : undefined}
              onClick={(e) => {
                if (o && reached && !chosen && canHover()) { p.choose(m, o.id); return; }
                if (!canHover()) p.pin({ ...h, at: e.currentTarget.getBoundingClientRect(), actions: o && reached && !chosen
                  ? <button type="button" class="btn btn-small" onClick={() => p.choose(m, o.id)}>{t('skl.choose')}</button> : undefined });
              }}
              {...p.tip((at) => ({ ...h, at }))}>
              {glyphIcon(g.icon) ? <img src={glyphIcon(g.icon)} alt="" {...dims(glyphIcon(g.icon))} /> : null}
            </button>
          </span>
        );
      }))}
      {marks.map((i) => {
        const cls = i <= view.rank ? 'cheia' : i <= r ? 'itens' : i === r + 1 && view.canRankUp ? 'proxima' : i > capTop ? 'trancada' : '';
        const last = i === r && view.canRefund;
        const label = `${t('skl.rankN', { n: i })}${cls === 'proxima' ? `. ${t('skl.clickUp')}` : last ? `. ${t('skl.refundKey')}` : cls === 'trancada' && tree.rankCapNext ? `. ${t('skl.opensAt', { n: tree.rankCapNext })}` : ''}`;
        return (
          <span key={i}>
            <button type="button" class={`marca ${cls} ${p.shake?.key === `m-${i}` ? `nega b${p.shake.n % 2}` : ''}`} style={{ '--i': String(i) }} aria-label={label}
              onClick={(e) => {
                if (cls === 'proxima') { void p.rankUp(view, e.currentTarget); return; }
                const at = e.currentTarget.getBoundingClientRect();
                // no toque não há botão direito nem carta de passar o mouse: a última marca abre a carta com "Devolver"
                if (last && !canHover()) p.pin({ color: '#f07a24', title: t('skl.rankN', { n: i }), text: t('skl.refundTouch'), at,
                  actions: <button type="button" class="btn btn-small" onClick={p.refund}>{t('skl.refund')}</button> });
                else if (cls === 'trancada' || i > r) {
                  p.nope(`m-${i}`);
                  if (!canHover() && cls === 'trancada') p.pin({ color: '#6e5f80', title: t('skl.rankN', { n: i }), text: tree.rankCapNext ? t('skl.opensAtLong', { n: tree.rankCapNext }) : t('skl.maxRank'), at });
                }
              }}
              onContextMenu={(e) => { e.preventDefault(); if (last) p.refund(); }}
              onKeyDown={(e) => { if (last && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); p.refund(); } }}
              {...p.tip((at) => {
                if (cls === 'trancada') return ({ color: '#6e5f80', title: t('skl.rankN', { n: i }), text: tree.rankCapNext ? t('skl.opensAtLong', { n: tree.rankCapNext }) : t('skl.maxRank'), at });
                if (cls === 'proxima') return ({ color: '#f07a24', title: t('skl.rankN', { n: i }), base: t('skl.clickUp'), text: milestoneText(view, i), note: view.slot === null ? t('skl.offBarNoNumbers') : undefined, preview: view.rankPreview, at });
                if (last) return ({ color: '#f07a24', title: t('skl.rankN', { n: i }), text: t('skl.refundHelp'), at });
                if (cls === 'itens') return ({ color: '#8ab8ff', title: t('skl.rankN', { n: i }), base: t('skl.fromItems'), text: t('skl.fromItemsHelp'), at });
                return null;
              })} />
            <span class="num-rank num" aria-hidden="true" style={{ '--i': String(i) }}>{i}</span>
          </span>
        );
      })}
    </div>
  );
}

function milestoneText(sk: SkillView, at: number): string {
  const m = sk.milestones.find((x) => x.at === at);
  if (!m) return t('skl.rankEffect');
  if (m.options) return t('skl.milestoneChoice', { a: t(`branch.${m.options[0]!.id}`), b: t(`branch.${m.options[1]!.id}`) });
  return `${t(`branch.${m.id ?? ''}`)}: ${t(`branch.${m.id ?? ''}.desc`, paramText(m.params))}`;
}

/** A carta da tela (mesma pele da carta do item): título, base, texto, prévia em fichas e, presa, as ações. */
function SkillCard({ h, pinned, onClose }: { h: Hover; pinned: boolean; onClose: () => void }) {
  const chip = (label: string, v: number) => <span class={v > 0 ? 'sobe' : v < 0 ? 'desce' : 'nada'}>{label} {v > 0 ? `+${fmt(v)}` : v < 0 ? `−${fmt(-v)}` : '—'}</span>;
  return (
    <div id="carta-skill" class={`carta tingida ${pinned ? 'presa' : ''}`} role={pinned ? 'dialog' : 'tooltip'} aria-label={h.title} style={{ '--cor': h.color, ...place(h.at) }}>
      <div class="faixa">
        <div class="carta-nome">{h.title}</div>
        {h.base ? <div class="carta-base">{h.base}</div> : null}
        {pinned ? <button type="button" class="fechar carta-fechar" aria-label={t('act.close')} onClick={onClose}>×</button> : null}
      </div>
      {h.text ? <ul class="carta-afixos"><li>{h.text}</li></ul> : null}
      {h.preview ? <div class="comparar">{chip(t('equip.cmp.dps'), h.preview.dps)}{chip(t('equip.cmp.life'), h.preview.life)}{chip(t('equip.cmp.def'), h.preview.ehp)}</div> : null}
      {h.actions ? <div class="carta-acoes">{h.actions}</div> : null}
      {h.note ? <div class="carta-teclas">{h.note}</div> : null}
    </div>
  );
}

/**
 * Carta embaixo do alvo, como no esqueleto (a trilha continua à vista); perto do pé da tela, em cima dele. Nunca cobre o
 * alvo, fica dentro da tela e não passa por cima dos três números (para à esquerda deles).
 */
function place(b: DOMRect): Record<string, string> {
  const w = typeof innerWidth === 'number' ? innerWidth : 1440;
  const h = typeof innerHeight === 'number' ? innerHeight : 900;
  const nums = typeof document !== 'undefined' ? document.querySelector('.skl .numeros')?.getBoundingClientRect() : undefined;
  const limit = nums && nums.width > 0 && nums.left > w / 2 ? nums.left - 8 : w - 8;
  const left = Math.max(8, Math.min(b.left, limit - 320));
  return b.bottom + 8 + CARD_H <= h ? { left: `${left}px`, top: `${b.bottom + 8}px` } : { left: `${left}px`, bottom: `${Math.max(8, h - b.top + 8)}px` };
}
/** Altura de uma carta comum (título, texto, prévia e nota), para decidir se ela cabe embaixo do alvo. */
const CARD_H = 200;
