import type { FervorView, StateSnapshot, ZoneCard } from '../../bridge/snapshots';
import type { CheckResult } from '../../sim/game';
import { fmt, names, t } from '../../i18n';
import { Button, Choice, Panel, Stepper, Toggle } from '../kit';
import { dec1, roman, seconds } from '../format';
import { askConfirm, useAct } from '../runtime';

const AUTO_MODES = ['advance', 'repeat'] as const;

export function Checks({ list }: { list: readonly CheckResult[] }) {
  if (list.length === 0) return null;
  const failed = list.filter((c) => !c.ok).length;
  return (
    <div class="checks">
      <span class={failed ? 'neg small' : 'pos small'}>{failed ? t('maps.checksFail', { n: failed }) : t('maps.checksOk')}</span>
      <ul>
        {list.map((c) => (
          <li key={c.key} class={c.ok ? 'pos' : 'neg'}>{c.ok ? '✓' : '✗'} {t(`maps.check.${c.key}`, { have: fmt(c.have), need: fmt(c.need) })}</li>
        ))}
      </ul>
    </div>
  );
}

/** Fervor do mapa (nome provisório): controle mínimo até a janela de Mapas ganhar o esqueleto novo (F10). */
export function FervorControl({ f }: { f: FervorView }) {
  const act = useAct();
  const pt = f.points[f.level];
  const pct = (x: number) => Math.round(x * 100);
  const records = f.byCircle.filter((c) => c.best > 0).map((c) => `${roman(c.n)} ${c.best}`).join(' · ');
  return (
    <div class="fervor">
      <h3>{t('maps.fervor')}</h3>
      <p class="muted small">{t('maps.fervor.desc')}</p>
      {f.circle > 0 ? (
        <>
          <div class="row wrap gap">
            <span>{t('maps.fervor.now', { f: f.level, n: roman(f.circle) })}</span>
            <Stepper label={t('maps.fervor')} value={f.level} min={0} max={f.max}
              onChange={(level) => void act({ type: 'setFervor', circle: f.circle, level })} />
          </div>
          {pt ? (
            <p class="small">
              {pt.effect.level === 0 ? t('maps.fervor.none') : t('maps.fervor.gives', {
                packs: pt.effect.packs, size: pct(pt.effect.packSize), rares: pt.effect.rares, waves: pt.effect.waves,
                q: pct(pt.effect.quant), r: pct(pt.effect.rarity),
              })}
              {pt.effect.xp > 0 ? <> · {t('maps.fervor.xp', { xp: pct(pt.effect.xp) })}</> : null}
              {pt.effect.level > 0 ? <> · {t('maps.fervor.checks', { life: pct(pt.effect.checks.life), dps: pct(pt.effect.checks.dps) })}</> : null}
            </p>
          ) : null}
          <p class={f.level > f.target ? 'neg small' : 'pos small'}>
            {f.level > f.target ? t('maps.fervor.above') : t('maps.fervor.target', { f: f.target })}
          </p>
          {pt && pt.checks.length > 0 ? <Checks list={pt.checks} /> : null}
        </>
      ) : <p class="small">{t('maps.fervor.outside')}</p>}
      <Toggle label={t('maps.fervor.auto')} checked={f.auto} hint={f.auto && !f.autoActive ? t('maps.fervor.autoIdle') : t('maps.fervor.autoHint', { f: f.autoCap, b: f.below, n: f.target })}
        onChange={(on) => void act({ type: 'setFervorAuto', on })} />
      {records ? <p class="muted small">{t('maps.fervor.records', { list: records })}</p> : null}
    </div>
  );
}

export function MapsPanel({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const m = state.maps;
  if (!m) return null;
  const go = (zone: string, circle: number, card: ZoneCard) => {
    const failed = card.checks.filter((c) => !c.ok).length;
    const send = () => void act({ type: 'selectMap', zone, circle });
    if (failed > 0) askConfirm(t('maps.warnCheck', { n: failed }), send); // RF-42: aviso antes de entrar sem o check
    else send();
  };
  const isCurrent = (zone: string, circle: number) => m.choice.zone === zone && m.choice.circle === circle;
  return (
    <div class="maps">
      <div class="mapas-modo">
        <span>{t('maps.auto')}</span>
        <Choice label={t('maps.auto')} value={m.autoMode} options={AUTO_MODES} text={(k) => t(`maps.auto.${k}`)} onChange={(mode) => void act({ type: 'setAutoMode', mode })} />
      </div>
      {m.current ? <Checks list={m.current.checks} /> : null}

      {/* Rota do Ato: zonas em sequência, ligadas por uma linha que fica bronze até onde já se venceu. */}
      <h2 class="mapas-ato">{t('maps.act1')}</h2>
      <ol class="rota">
        {m.campaign.map((z) => {
          const current = isCurrent(z.zone, 0);
          return (
            <li key={z.zone} class={`rota-no zona-${z.state} ${current ? 'zona-atual' : ''}`}>
              <span class="rota-medalha" aria-hidden="true"><b>{z.level}</b></span>
              <div class="rota-info">
                <div class="rota-linha">
                  <b class="rota-nome">{names.zone(z.zone)}</b>
                  {current ? <span class="rota-selo">{t('maps.current')}</span> : null}
                  {z.state === 'cleared' ? <span class="rota-feito">✓ {t('maps.cleared')}</span> : null}
                </div>
                <span class="rota-chefe">{t('maps.level', { n: z.level })} · {t('maps.boss', { boss: names.mon(z.boss) })}</span>
                {z.state === 'soon' ? <span class="rota-trava">{t('maps.soon')}</span>
                  : z.state === 'locked' ? <span class="rota-trava">{t('maps.locked')}</span> : <Checks list={z.checks} />}
              </div>
              {!current && (z.state === 'open' || z.state === 'cleared') ? <Button small onClick={() => go(z.zone, 0, z)}>{t('maps.go')}</Button> : null}
            </li>
          );
        })}
      </ol>

      <h2 class="mapas-ato">{t('maps.circles')}</h2>
      <div class="circulos">
        {m.circlesUnlocked ? (
          <>
            <p class="small">{t('maps.bonus', { zone: names.zone(m.bonusZone), m: m.bonusMinutesLeft })}</p>
            <FervorControl f={m.fervor} />
            {m.circles.map((c) => (
              <div key={c.n} class="circle">
                <h3>{t('maps.circle', { n: roman(c.n) })}</h3>
                <p class="muted small">{t('maps.circleDesc', { level: c.level, p: c.resPenalty, q: Math.round(c.quant * 100), r: Math.round(c.rarity * 100) })}</p>
                {c.rule ? <p class="small">{t('maps.rule', { name: t(`rule.${c.rule}`), desc: t(`rule.${c.rule}.desc`, c.ruleParams) })}</p> : null}
                <Checks list={c.checks} />
                <div class="row wrap gap">
                  {c.zones.map((z) => (
                    isCurrent(z.zone, c.n)
                      ? <b key={z.zone} class="small">{names.zone(z.zone)} · {t('maps.current')}</b>
                      : <Button key={z.zone} small onClick={() => go(z.zone, c.n, z)}>{names.zone(z.zone)}{z.bonus ? ` · ${t('maps.bonusTag')}` : ''}</Button>
                  ))}
                </div>
                {c.zones.map((z) => (z.unique ? (
                  <p key={`u-${z.zone}`} class="small rarity-3">
                    {t('maps.uniqueOdds', { boss: names.mon(z.boss), p: dec1(z.unique.chance * 100), n: z.unique.guaranteeIn })}
                  </p>
                ) : null))}
              </div>
            ))}
          </>
        ) : <p class="mapas-trancado">{t(m.circlesSoon ? 'maps.circlesSoon' : 'maps.circlesLocked')}</p>}
      </div>
      <Telemetry state={state} />
    </div>
  );
}

/**
 * Ritmo da sessão (abates, XP e ouro por hora, tempo por mapa, mapas com morte). Saiu da ficha de Atributos
 * (esqueleto aprovado) e fica aqui até Mapas ganhar o seu esqueleto.
 */
function Telemetry({ state }: { state: StateSnapshot }) {
  const c = state.char;
  if (!c) return null;
  return (
    <Panel title={t('char.telemetry')}>
      <dl class="stats">
        <dt>{t('char.kph')}</dt><dd>{fmt(state.telemetry.killsPerHour)}</dd>
        <dt>{t('char.xph')}</dt><dd>{fmt(state.telemetry.xpPerHour)}</dd>
        <dt>{t('char.gph')}</dt><dd>{fmt(state.telemetry.goldPerHour)}</dd>
        <dt>{t('char.mapAvg')}</dt><dd>{state.telemetry.avgMapSeconds ? seconds(state.telemetry.avgMapSeconds) : '—'}</dd>
        <dt>{t('char.deathRate')}</dt><dd>{Math.round(state.telemetry.deathRate * 100)}%</dd>
      </dl>
      <p class="muted small">{t('char.totals', { kills: fmt(c.kills), deaths: c.deaths, maps: c.maps })}</p>
    </Panel>
  );
}
