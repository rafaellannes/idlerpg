import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { CheckResult } from '../../sim/game';
import type { MapsView, StateSnapshot, ZoneCard } from '../../bridge/snapshots';
import { fmt, names, t } from '../../i18n';
import { MONSTER_ART } from '../../render/zoneArt';
import { Bar, Brasas, Button, Choice, Numero, Toggle } from '../kit';
import { dec1, roman } from '../format';
import { dims, GEM_ICON, glyphIcon, itemIcon, LOCK_ICON, matIcon, menuIcon, skillIcon } from '../icons';
import { rovingIndex } from '../roving';
import { askConfirm, useAct, useRuntime } from '../runtime';
import { canHover } from '../touch';

/**
 * Mapas (Tela do Herói), no desenho do esqueleto aprovado (docs/auditoria/2026-12-10-ui/prototipo-mapas): a rota do
 * Ato I no alto, o poço dos Círculos (10 degraus que descem, esqueleto de 2026-12-14) no centro, o destino escolhido à direita (chefe, ganhos,
 * zonas do Círculo, checks em três ícones, Fervor em brasas e "Ir para cá"), os três números e, embaixo, o automático,
 * o Covil da Ruptura e a escolha das Rupturas (a antiga janela da Ruptura mora aqui). Tudo vem pronto do worker
 * (`maps`, com a pior resistência e o limite do Fervor por Círculo); a tela só desenha, escolhe o que mostrar e manda
 * comandos.
 */
interface Sel { circle: number; zone: string }
type Hover = { title: string; base?: string; rows: string[]; color: string; at: DOMRect; key: string };

const AUTO_MODES = ['advance', 'repeat'] as const;
const RUPTURE = ['enter', 'ignore'] as const;
/** Posição das zonas na estrada (caixa de 620 × 150 do esqueleto), em fração da caixa. */
const ROAD: readonly [number, number][] = [[50, 95], [170, 75], [290, 100], [410, 75], [530, 95]];
const ROAD_PATH = 'M50 95 C110 60, 120 60, 170 75 S 250 120, 290 100 S 370 55, 410 75 S 490 115, 530 95';
const RES_GLYPH: Record<string, string> = { resFire: 'fire', resCold: 'cold', resLight: 'light' };

/** Onde a heroína está (o texto ao lado do nome da tela). */
export function mapsSubtitle(state: StateSnapshot): string | null {
  const m = state.maps;
  if (!m) return null;
  if (m.lair.pending) return t('maps.where.lair');
  const zone = names.zone(m.choice.zone);
  if (m.choice.circle <= 0) return t('maps.where', { zone });
  const f = m.fervor.running ?? m.fervor.byCircle.find((b) => b.n === m.choice.circle)?.level ?? 0;
  return t('maps.where.circle', { zone, n: roman(m.choice.circle), f });
}

export function MapsPanel({ state }: { state: StateSnapshot }) {
  const m = state.maps;
  const [sel, setSel] = useState<Sel>(() => (m ? { ...m.choice } : { circle: 0, zone: 'z1' }));
  const [hover, setHover] = useState<Hover | null>(null);
  const [pinned, setPinned] = useState<Hover | null>(null);
  if (!m) return null;
  const s = state.stats;
  const tip = {
    enter: (h: Hover) => { if (canHover()) setHover(h); },
    leave: () => setHover(null),
    pin: (h: Hover) => setPinned((cur) => (cur?.key === h.key ? null : h)),
  };
  const pick = (next: Sel) => { setSel(next); setPinned(null); setHover(null); };
  const shown = pinned ?? hover;
  return (
    <div class="mapas">
      <section class="mp-mesa" aria-label={t('tab.maps')}>
        <Road m={m} sel={sel} onPick={pick} tip={tip} />
        <Pit m={m} sel={sel} onPick={pick} tip={tip} />
        <Destination m={m} sel={sel} onPick={pick} tip={tip} />
      </section>
      {s ? (
        <section class="numeros" aria-label={t('equip.numbers')}>
          <Numero k="dano" icon={skillIcon('cleave')} label={t('equip.dps')} value={Math.round(s.dps)} delta={0} />
          <Numero k="vida" icon={glyphIcon('blood')} label={t('equip.life')} value={Math.round(s.life)} delta={0} />
          <Numero k="defesa" icon={itemIcon('tower_shield')} label={t('equip.defense')} value={s.ehp.total} delta={0} hint={t('equip.defense.hint')} />
        </section>
      ) : null}
      <Base state={state} m={m} />
      {shown ? <MapCard h={shown} pinned={!!pinned} onClose={() => setPinned(null)} /> : null}
    </div>
  );
}

interface Tip { enter: (h: Hover) => void; leave: () => void; pin: (h: Hover) => void }

/** Abre a carta no foco e no mouse (o alvo é `e.currentTarget`). */
function hoverProps(tip: Tip, make: (at: DOMRect) => Hover) {
  return {
    onMouseEnter: (e: MouseEvent) => tip.enter(make((e.currentTarget as Element).getBoundingClientRect())),
    onMouseLeave: tip.leave,
    onFocus: (e: FocusEvent) => tip.enter(make((e.currentTarget as Element).getBoundingClientRect())),
    onBlur: tip.leave,
  };
}

// ───────────────────────── rota do Ato I ─────────────────────────

function Road({ m, sel, onPick, tip }: { m: MapsView; sel: Sel; onPick: (s: Sel) => void; tip: Tip }) {
  const lastCleared = m.campaign.reduce((acc, z, i) => (z.state === 'cleared' ? i : acc), -1);
  const here = m.choice.circle === 0 && !m.lair.pending ? m.choice.zone : null;
  return (
    <section class="mp-rota" aria-labelledby="mp-rota-titulo">
      <h3 id="mp-rota-titulo">{t('maps.act')}</h3>
      <div class="mp-estrada">
        <svg viewBox="0 0 620 150" aria-hidden="true">
          <path d={ROAD_PATH} />
          {/* a estrada fica bronze até a última zona vencida (4 trechos iguais pelo pathLength) */}
          {lastCleared > 0 ? <path class="feita" d={ROAD_PATH} pathLength={ROAD.length - 1} style={{ strokeDasharray: `${lastCleared} ${ROAD.length}` }} /> : null}
        </svg>
        {m.campaign.slice(0, ROAD.length).map((z, i) => {
          const [x, y] = ROAD[i]!;
          const on = sel.circle === 0 && sel.zone === z.zone;
          const name = names.zone(z.zone);
          return (
            <button key={z.zone} type="button" class={`mp-zona z-${z.state} ${on ? 'on' : ''}`} style={{ left: `${(x / 620) * 100}%`, top: `${(y / 150) * 100}%` }}
              aria-pressed={on} aria-label={t('maps.zone.aria', { zone: name, level: z.level, state: t(`maps.state.${z.state}`) })}
              onClick={() => onPick({ circle: 0, zone: z.zone })}
              {...hoverProps(tip, (at) => ({ key: `zona-${z.zone}`, at, color: '#c4894a', title: name, base: t('maps.zone.card', { level: z.level }),
                rows: [t('maps.boss', { boss: names.mon(z.boss) }), destNote(z)] }))}>
              <b>{z.level}</b>
              <span class="mp-zona-nome" aria-hidden="true">{shortName(name)}</span>
              {here === z.zone ? <img class="mp-elmo" src={menuIcon('character')} alt="" {...dims(menuIcon('character'))} /> : null}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** "Regra: Vingança. Quando um monstro morre..." com os números dos dados (do worker). */
function ruleText(c: MapsView['circles'][number]): string {
  return c.rule ? t('maps.rule', { name: t(`rule.${c.rule}`), desc: t(`rule.${c.rule}.desc`, c.ruleParams) }) : '';
}

/**
 * A segunda regra em três partes: o rótulo (já valendo, ou depois de quantos mapas neste Círculo), o nome e a descrição.
 * Falta: só o nome, para a regra não crescer a ponto de empurrar o botão (o texto inteiro vem quando ela vale).
 */
function lateParts(c: MapsView['circles'][number]): { label: string; name: string; desc: string | null } | null {
  const l = c.late;
  if (!l) return null;
  const label = l.mapsLeft === 0 ? t('maps.late.label.on') : t(l.mapsLeft === 1 ? 'maps.late.label.next' : 'maps.late.label.soon', { n: l.mapsLeft });
  return { label, name: t(`rule.${l.rule}`), desc: l.mapsLeft === 0 ? t(`rule.${l.rule}.desc`, l.ruleParams) : null };
}

function lateText(c: MapsView['circles'][number]): string {
  const p = lateParts(c);
  return p ? `${p.label} ${p.name}.${p.desc ? ` ${p.desc}` : ''}` : '';
}

/** A segunda regra numa linha só dela, abaixo da regra do Círculo: rótulo, nome em destaque e, valendo, a descrição. */
function LateRule({ circle }: { circle: MapsView['circles'][number] }) {
  const p = lateParts(circle);
  if (!p) return null;
  return (
    <p class="mp-regra mp-regra-extra">
      <span class="mp-regra-rotulo">{p.label}</span> <strong class="mp-regra-nome">{p.name}</strong>{p.desc ? `. ${p.desc}` : ''}
    </p>
  );
}

/** O que a zona da campanha é para a heroína agora (vencida, aberta, bloqueada ou fora desta versão). */
function destNote(z: ZoneCard): string {
  return z.state === 'soon' ? t('maps.soon') : t(`maps.dest.${z.state}`, { level: z.level });
}

/** "Pátio em Cinzas" → "Pátio" (o nome inteiro está no rótulo e no destino). */
function shortName(name: string): string {
  return name.split(' ')[0] ?? name;
}

// ───────────────────────── poço dos Círculos ─────────────────────────

function ringState(m: MapsView, n: number, checks: readonly CheckResult[]): 'atual' | 'passa' | 'falha' {
  if (m.circlesUnlocked && m.choice.circle === n && !m.lair.pending) return 'atual';
  return m.circlesUnlocked && checks.every((c) => c.ok) ? 'passa' : 'falha';
}

/** O ícone da regra de cada Círculo no degrau (glifos de src/assets/glyphs); o teste confere que toda regra tem um. */
export const RULE_GLYPH: Readonly<Record<string, string>> = {
  vengeful: 'fury', embers: 'fire', frost: 'cold', volatile: 'area', warded: 'shield', swift: 'speed', storm: 'light', inferno: 'fire', hunt: 'targets', doom: 'time',
};

/**
 * O poço em degraus (esqueleto aprovado em 2026-12-14, docs/auditoria/2026-12-14-mapas/prototipo-poco, direção A): dez
 * patamares que estreitam para baixo, um alvo inteiro por Círculo. Os anéis de antes se cobriam e o clique na frente de um
 * escolhia outro. Cores separadas: brasa onde a heroína está, dourado no escolhido, bronze com o mouse, ciano no foco.
 */
function Pit({ m, sel, onPick, tip }: { m: MapsView; sel: Sel; onPick: (s: Sel) => void; tip: Tip }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const total = m.circles.length;
  const choose = (n: number) => onPick({ circle: n, zone: defaultZone(m, n, sel) });
  const go = (n: number) => {
    choose(n);
    refs.current[n - 1]?.focus();
  };
  const card = (c: MapsView['circles'][number], at: DOMRect): Hover => {
    const best = m.fervor.byCircle.find((b) => b.n === c.n)?.best ?? 0;
    const failed = c.checks.filter((k) => !k.ok).length;
    return {
      key: `anel-${c.n}`, at, color: '#f07a24', title: t('maps.circle', { n: roman(c.n) }), base: t('maps.ring.card', { level: c.level, best }),
      rows: [t('maps.ring.text', { q: pct(c.quant), r: pct(c.rarity), p: c.resPenalty }), ...(c.rule ? [ruleText(c)] : []), ...(c.late ? [lateText(c)] : []),
        !m.circlesUnlocked ? t(m.circlesSoon ? 'maps.circlesSoon' : 'maps.dest.circlesLocked') : failed ? t('maps.ring.fail', { n: failed }) : t('maps.ring.pass')],
    };
  };
  return (
    <section class={`mp-poco ${m.circlesUnlocked ? '' : 'fechado'}`} aria-labelledby="mp-poco-titulo">
      <h3 id="mp-poco-titulo">{t('maps.circles')}</h3>
      <div class="mp-degraus" role="radiogroup" aria-labelledby="mp-poco-titulo" style={{ '--n': String(total) }}>
        {m.circles.map((c, i) => {
          const on = sel.circle === c.n;
          const state = ringState(m, c.n, c.checks);
          const failed = c.checks.filter((k) => !k.ok).length;
          const status = !m.circlesUnlocked ? 'locked' : state === 'atual' ? 'here' : failed ? 'fail' : 'pass';
          const glyph = c.rule ? glyphIcon(RULE_GLYPH[c.rule] ?? '') : undefined;
          const rule = c.rule ? t(`rule.${c.rule}`) : '';
          return (
            <button key={c.n} ref={(el) => { refs.current[i] = el; }} type="button" role="radio" aria-checked={on}
              tabIndex={on || (sel.circle === 0 && i === 0) ? 0 : -1} class={`mp-degrau ${state} ${on ? 'on' : ''}`} style={{ '--i': String(i) }}
              aria-label={[t('maps.circle', { n: roman(c.n) }), t('maps.step.level', { level: c.level }), ...(rule ? [rule] : []), t(`maps.step.aria.${status}`, { n: failed })].join(', ')}
              onClick={() => choose(c.n)}
              onKeyDown={(e) => {
                const next = rovingIndex(e.key, i, total);
                if (next !== null) { e.preventDefault(); go(next + 1); }
              }}
              {...hoverProps(tip, (at) => card(c, at))}>
              <span class="mp-degrau-rom" aria-hidden="true">{roman(c.n)}</span>
              <span class="mp-degrau-nv num" aria-hidden="true">{t('maps.step.level', { level: c.level })}</span>
              {glyph ? <img class="mp-degrau-gl" src={glyph} alt="" {...dims(glyph)} /> : <span aria-hidden="true" />}
              <span class="mp-degrau-regra" aria-hidden="true">{rule}</span>
              <span class={`mp-degrau-est ${status}`} aria-hidden="true">
                <img src={status === 'locked' ? LOCK_ICON : status === 'fail' ? GEM_ICON.alerta : GEM_ICON.bom} alt="" />
                {t(`maps.step.${status}`, { n: failed })}
              </span>
              {status === 'here' ? <img class="mp-elmo" src={menuIcon('character')} alt="" {...dims(menuIcon('character'))} /> : null}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** Zona que o destino mostra ao escolher um Círculo: a mesma se já estava nele, a atual, ou a do bônus. */
function defaultZone(m: MapsView, n: number, sel: Sel): string {
  if (sel.circle === n) return sel.zone;
  if (m.choice.circle === n) return m.choice.zone;
  const zones = m.circles.find((c) => c.n === n)?.zones ?? [];
  return zones.find((z) => z.bonus)?.zone ?? zones[0]?.zone ?? m.choice.zone;
}

// ───────────────────────── destino ─────────────────────────

function Destination({ m, sel, onPick, tip }: { m: MapsView; sel: Sel; onPick: (s: Sel) => void; tip: Tip }) {
  const act = useAct();
  const { sfx } = useRuntime();
  const circle = sel.circle > 0 ? m.circles.find((c) => c.n === sel.circle) ?? null : null;
  const card: ZoneCard | undefined = circle ? circle.zones.find((z) => z.zone === sel.zone) ?? circle.zones[0] : m.campaign.find((z) => z.zone === sel.zone);
  if (!card) return <section class="mp-destino" />;
  const name = names.zone(card.zone);
  const here = !m.lair.pending && m.choice.zone === card.zone && m.choice.circle === sel.circle;
  const failed = card.checks.filter((k) => !k.ok).length;
  const closed = circle ? !m.circlesUnlocked : card.state === 'locked' || card.state === 'soon';
  const go = () => {
    const send = async () => { const r = await act({ type: 'selectMap', zone: card.zone, circle: sel.circle }); if (r.ok) sfx?.play('click'); };
    // RF-42: aviso antes de entrar sem o check; o jogador sempre pode tentar, e a confirmação diz o que o automático faz depois das mortes
    if (failed > 0) askConfirm(t('maps.risk', { n: failed, auto: t(`maps.risk.${m.autoMode}`, { k: m.fallbackAfter }) }), () => void send());
    else void send();
  };
  const goText = closed ? t(card.state === 'soon' || m.circlesSoon ? 'maps.go.soon' : 'maps.go.locked') : here ? t('maps.go.here')
    : failed > 0 ? t('maps.go.try') : t('maps.go');
  const risk = failed > 0 && !closed && !here ? t(failed === 1 ? 'maps.go.risk1' : 'maps.go.riskN', { n: failed }) : null;
  const fervor = circle && m.fervor.unlocked ? m.fervor.byCircle.find((b) => b.n === circle.n) ?? null : null;
  return (
    <section class="mp-destino" aria-labelledby="mp-destino-titulo">
      {/* o corpo rola por dentro e o botão fica embaixo dele, fora da rolagem: nada do destino passa por trás do botão
          (antes ele ficava preso no pé por cima do conteúdo e cobria a chave do Fervor em 1440 × 900 no Círculo X) */}
      <div class="mp-destino-corpo">
      <div class="mp-cab" aria-live="polite">
        <BossPortrait boss={card.boss} />
        <div>
          <h3 id="mp-destino-titulo">{circle ? t('maps.circle', { n: roman(circle.n) }) : name}</h3>
          <div class="mp-sub">{circle ? t('maps.dest.circleSub', { zone: name, level: circle.level }) : t('maps.zone.card', { level: card.level })}</div>
          <div class="mp-sub">{t('maps.boss', { boss: names.mon(card.boss) })}</div>
          {/* a chance de Abrasado do chefe (frente F5), pronta do worker com a proteção; ao lado do retrato, onde sobra altura */}
          {card.unique ? <div class="mp-sub mp-abrasado">{t('maps.uniqueShort', { p: dec1(card.unique.chance * 100), n: card.unique.guaranteeIn })}</div> : null}
        </div>
      </div>
      {circle ? (
        <>
          {/* a regra do Círculo antes de entrar (achado D1, frente F4) */}
          {circle.rule ? <p class="mp-regra">{ruleText(circle)}</p> : null}
          <LateRule circle={circle} />
          <div class="mp-ganhos">
            <span>{t('maps.gain.quant', { v: pct(circle.quant) })}</span>
            <span>{t('maps.gain.rarity', { v: pct(circle.rarity) })}</span>
            {circle.resPenalty > 0 ? <span class="ruim">{t('maps.gain.res', { v: circle.resPenalty })}</span> : null}
            {card.bonus ? <span class="bom">{t('maps.gain.bonus', { q: pct(m.bonusGain.quant), r: pct(m.bonusGain.rarity) })}</span> : null}
          </div>
          <div class="mp-zonas">
            <Choice label={t('maps.zones')} value={card.zone} options={circle.zones.map((z) => z.zone)}
              text={(z) => <>{shortName(names.zone(z))}{circle.zones.find((x) => x.zone === z)?.bonus ? <span class="mp-bonus" title={t('maps.bonus.card', { m: m.bonusMinutesLeft })}>{t('maps.bonusTag')}</span> : null}</>}
              name={(z) => `${names.zone(z)}${circle.zones.find((x) => x.zone === z)?.bonus ? ` (${t('maps.bonusTag')})` : ''}`}
              onChange={(z) => onPick({ circle: circle.n, zone: z })} />
          </div>
        </>
      ) : null}
      <CheckTiles card={card} penalty={circle?.resPenalty ?? 0} fervor={fervor?.level ?? 0} tip={tip} />
      {circle && !m.circlesUnlocked ? <p class="mp-nota">{t(m.circlesSoon ? 'maps.circlesSoon' : 'maps.dest.circlesLocked')}</p> : null}
      {!circle ? <p class="mp-nota">{destNote(card)}</p> : null}
      {circle && fervor ? <FervorBlock m={m} n={circle.n} f={fervor} /> : null}
      </div>
      <button type="button" class={`mp-ir ${here ? 'aqui' : failed && !closed ? 'aviso' : ''}`} disabled={here || closed} onClick={go}>
        {risk ? <><span>{goText}</span><small class="mp-ir-risco">{risk}</small></> : goText}
      </button>
    </section>
  );
}

/** Vida, dano e a pior resistência (o worker diz qual), verdes ou vermelhos, com "precisa N". */
function CheckTiles({ card, penalty, fervor, tip }: { card: ZoneCard; penalty: number; fervor: number; tip: Tip }) {
  const list = [card.checks.find((k) => k.key === 'life'), card.checks.find((k) => k.key === 'dps'), card.worst ? card.checks.find((k) => k.key === card.worst) : undefined]
    .filter((k): k is CheckResult => !!k);
  if (list.length === 0) return <p class="mp-nota">{t('maps.noChecks')}</p>;
  return (
    <div class="mp-checks">
      {list.map((k) => {
        const res = k.key.startsWith('res');
        const icon = k.key === 'life' ? glyphIcon('blood') : k.key === 'dps' ? skillIcon('cleave') : glyphIcon(RES_GLYPH[k.key] ?? 'fire');
        const value = (v: number) => `${fmt(v)}${res ? '%' : ''}`;
        const label = t(`maps.checkName.${k.key}`);
        const verdict = t(k.ok ? 'maps.checkPass' : 'maps.checkFail');
        const make = (at: DOMRect): Hover => ({
          key: `check-${k.key}`, at, color: k.ok ? '#7cf08a' : '#ff7a6a', title: label, base: verdict,
          rows: [res ? t('maps.checkHelp.res', { p: penalty }) : t(`maps.checkHelp.${k.key}`), ...(fervor > 0 && !res ? [t('maps.checkHelp.fervor', { f: fervor })] : [])],
        });
        return (
          <button key={k.key} type="button" class={`mp-check ${k.ok ? 'ok' : 'falha'}`}
            aria-label={t('maps.checkAria', { name: label, have: value(k.have), need: value(k.need), verdict })}
            onClick={(e) => tip.pin(make(e.currentTarget.getBoundingClientRect()))} {...hoverProps(tip, make)}>
            {icon ? <img src={icon} alt="" {...dims(icon)} class={k.key === 'dps' ? 'metade' : undefined} /> : null}
            <b>{value(k.have)}</b>
            <small>{t('maps.checkNeed', { v: value(k.need) })}</small>
          </button>
        );
      })}
    </div>
  );
}

/** O Fervor do Círculo: brasas com o recorde, o limite dos checks e o teto do automático; o que dá; a chave. */
function FervorBlock({ m, n, f }: { m: MapsView; n: number; f: MapsView['fervor']['byCircle'][number] }) {
  const act = useAct();
  const fx = m.fervor.points[f.level]?.effect;
  const marks: Record<number, { cls: string; title: string }[]> = {};
  const mark = (at: number, cls: string, key: string) => { if (at > 0) (marks[at] ??= []).push({ cls, title: t(key) }); };
  mark(f.best, 'recorde', 'maps.fervor.mark.record');
  mark(f.target, 'limite', 'maps.fervor.mark.limit');
  if (m.fervor.auto) mark(f.autoCap, 'teto', 'maps.fervor.mark.cap');
  return (
    <div class="mp-fervor">
      <div class="mp-fervor-linha">
        <span>{t('maps.fervor.label', { f: f.level })}</span>
        <Brasas label={t('maps.fervor')} value={f.level} max={m.fervor.max} marks={marks} text={t('maps.fervor.valuetext', { f: f.level, max: m.fervor.max })}
          onChange={(level) => void act({ type: 'setFervor', circle: n, level })} />
      </div>
      <p class="mp-desc">
        {!fx || fx.level === 0 ? t('maps.fervor.none') : `${[
          ...(fx.packs > 0 ? [t('maps.fervor.part.packs', { n: fx.packs })] : []),
          ...(fx.rares > 0 ? [t('maps.fervor.part.rares', { n: fx.rares })] : []),
          ...(fx.waves > 0 ? [t('maps.fervor.part.waves', { n: fx.waves })] : []),
          t('maps.fervor.part.loot', { q: pct(fx.quant), r: pct(fx.rarity) }),
        ].join('; ')}.`}
        {fx && fx.xp > 0 ? <> {t('maps.fervor.xp', { xp: pct(fx.xp) })}.</> : null}
      </p>
      <p class={`mp-desc ${f.level > f.target ? 'ruim' : ''}`}>
        {f.level > f.target ? t('maps.fervor.above') : f.target > 0 ? t('maps.fervor.limit', { target: f.target, cap: f.autoCap, below: m.fervor.below }) : t('maps.fervor.limit0')}
      </p>
      <Toggle label={t('maps.fervor.auto')} checked={m.fervor.auto} hint={m.fervor.auto && !m.fervor.autoActive ? t('maps.fervor.autoIdle') : undefined}
        onChange={(on) => void act({ type: 'setFervorAuto', on })} />
    </div>
  );
}

/** Retrato do chefe: o primeiro quadro andando de frente, em escala 1 (corte no alto); glifo de chefe sem atlas. */
function BossPortrait({ boss }: { boss: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const art = MONSTER_ART[boss];
  const frame = art ? (art.data as { frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }> }).frames['andar/south/000']?.frame : undefined;
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d') ?? null;
    if (!canvas || !ctx || !art || !frame) return;
    let alive = true;
    const img = new Image();
    img.addEventListener('load', () => {
      if (!alive) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, frame.x, frame.y, frame.w, frame.h, 0, 0, frame.w, frame.h);
    }, { once: true });
    img.src = art.url;
    return () => { alive = false; };
  }, [boss]);
  return (
    <div class="mp-retrato" aria-hidden="true">
      {frame ? <canvas ref={ref} width={frame.w} height={frame.h} /> : glyphIcon('boss') ? <img class="glifo" src={glyphIcon('boss')} alt="" {...dims(glyphIcon('boss'))} /> : null}
    </div>
  );
}

// ───────────────────────── embaixo: automático, Covil e Rupturas ─────────────────────────

function Base({ state, m }: { state: StateSnapshot; m: MapsView }) {
  const act = useAct();
  const l = m.lair;
  const rupture = state.tabs.includes('league');
  const lairFailed = l.checks.filter((k) => !k.ok).length;
  const enter = () => {
    const send = () => void act({ type: 'enterLair' });
    if (lairFailed > 0) askConfirm(t('maps.lair.risk', { n: lairFailed }), send);
    else send();
  };
  const note = l.pending ? t('league.pending') : l.auto ? (l.wait > 0 ? t('maps.lair.autoWait', { n: l.wait }) : t('maps.lair.auto')) : t('maps.lair.manual');
  return (
    <section class="mp-base" aria-label={t('maps.autoTitle')}>
      <div class="mp-coluna mp-auto">
        <h3>{t('maps.autoTitle')}</h3>
        <Choice label={t('maps.autoTitle')} value={m.autoMode} options={AUTO_MODES} text={(k) => t(`maps.autoShort.${k}`)} name={(k) => t(`maps.autoDesc.${k}`, { k: m.fallbackAfter })}
          onChange={(mode) => void act({ type: 'setAutoMode', mode })} />
      </div>
      <div class="mp-coluna mp-covil">
        <h3>{t('maps.lairTitle')}</h3>
        {rupture ? (
          <div class="mp-covil-grade">
            <div class="mp-lascas">
              {matIcon('shard') ? <img src={matIcon('shard')} alt="" {...dims(matIcon('shard'))} /> : null}
              <b class="num">{fmt(l.shards)}</b>
              <Bar value={l.shards} max={l.cost} color="linear-gradient(90deg, #6a2aa0, #c07af0)" glowAt={1} slim name={t('maps.lair.shards', { n: l.shards, cost: l.cost })} />
              <b class="num">{l.cost}</b>
            </div>
            <Button disabled={l.shards < l.cost} title={t('maps.lair.forgeHint', { cost: l.cost })} onClick={() => void act({ type: 'forgeHeart' })}>
              {matIcon('heart') ? <img src={matIcon('heart')} alt="" {...dims(matIcon('heart'))} /> : null}{t('maps.lair.forge')}
            </Button>
            <div class="mp-lascas">
              {matIcon('heart') ? <img src={matIcon('heart')} alt="" {...dims(matIcon('heart'))} /> : null}
              <b>{l.hearts === 1 ? t('maps.lair.hearts1') : t('maps.lair.heartsN', { n: l.hearts })}</b>
            </div>
            <Button primary disabled={l.hearts <= 0 || l.pending} onClick={enter}
              title={`${lairFailed ? t('maps.ring.fail', { n: lairFailed }) : t('maps.checksOk')} ${t('league.rewards')}`}>{t('maps.lair.enter', { level: l.level })}</Button>
            <p class="mp-nota mp-covil-nota">{note}</p>
          </div>
        ) : <p class="mp-nota">{t('maps.lair.locked')}</p>}
      </div>
      <div class="mp-coluna mp-ruptura">
        <h3>{t('maps.rupture.title')}</h3>
        {rupture ? (
          <Choice label={t('maps.rupture.label')} value={state.settings.ruptureChoice} options={RUPTURE} text={(c) => t(`maps.rupture.${c}`)}
            name={(c) => t(`maps.rupture.desc.${c}`)} onChange={(c) => void act({ type: 'setSettings', settings: { ruptureChoice: c } })} />
        ) : <p class="mp-nota">{t('maps.rupture.locked')}</p>}
      </div>
    </section>
  );
}

// ───────────────────────── a carta ─────────────────────────

function MapCard({ h, pinned, onClose }: { h: Hover; pinned: boolean; onClose: () => void }) {
  return (
    <div id="carta-mapas" class={`carta tingida ${pinned ? 'presa' : ''}`} role={pinned ? 'dialog' : 'tooltip'} aria-label={h.title}
      style={{ '--cor': h.color, ...placeCard(h.at) }}>
      <div class="faixa">
        <div class="carta-nome">{h.title}</div>
        {h.base ? <div class="carta-base">{h.base}</div> : null}
        {pinned ? <button type="button" class="fechar carta-fechar" aria-label={t('act.close')} onClick={onClose}>×</button> : null}
      </div>
      {h.rows.length ? <ul class="carta-afixos">{h.rows.map((r): ComponentChildren => <li key={r}>{r}</li>)}</ul> : null}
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

function pct(x: number): number {
  return Math.round(x * 100);
}
