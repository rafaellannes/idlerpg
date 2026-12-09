import type { StateSnapshot, ZoneCard } from '../../bridge/snapshots';
import type { CheckResult } from '../../sim/game';
import { fmt, names, t } from '../../i18n';
import { Button, Panel } from '../kit';
import { askConfirm, useAct } from '../runtime';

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
      <Panel title={t('maps.title')}>
        <label class="field">
          {t('maps.auto')}
          <select class="input" value={m.autoMode} onChange={(e) => void act({ type: 'setAutoMode', mode: (e.target as HTMLSelectElement).value === 'repeat' ? 'repeat' : 'advance' })}>
            <option value="advance">{t('maps.auto.advance')}</option>
            <option value="repeat">{t('maps.auto.repeat')}</option>
          </select>
        </label>
        {m.current ? <Checks list={m.current.checks} /> : null}
      </Panel>

      <Panel title={t('maps.act1')}>
        <ul class="zones">
          {m.campaign.map((z) => (
            <li key={z.zone} class={`zone zone-${z.state} ${isCurrent(z.zone, 0) ? 'zone-current' : ''}`}>
              <div class="row gap">
                <b>{names.zone(z.zone)}</b>
                <span class="muted small">{t('maps.level', { n: z.level })} · {t('maps.boss', { boss: names.mon(z.boss) })}</span>
              </div>
              <div class="row gap">
                <span class="small">{z.state === 'locked' ? t('maps.locked') : z.state === 'cleared' ? `✓ ${t('maps.cleared')}` : ''}</span>
                {isCurrent(z.zone, 0) ? <b class="small">{t('maps.current')}</b> : (
                  <Button small disabled={z.state === 'locked'} onClick={() => go(z.zone, 0, z)}>{t('maps.go')}</Button>
                )}
              </div>
              {z.state !== 'locked' ? <Checks list={z.checks} /> : null}
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title={t('maps.circles')}>
        {m.circlesUnlocked ? (
          <>
            <p class="small">{t('maps.bonus', { zone: names.zone(m.bonusZone), m: m.bonusMinutesLeft })}</p>
            {m.circles.map((c) => (
              <div key={c.n} class="circle">
                <h3>{t('maps.circle', { n: c.n })}</h3>
                <p class="muted small">{t('maps.circleDesc', { level: c.level, p: c.resPenalty, q: Math.round(c.quant * 100), r: Math.round(c.rarity * 100) })}</p>
                <Checks list={c.checks} />
                <div class="row wrap gap">
                  {c.zones.map((z) => (
                    isCurrent(z.zone, c.n)
                      ? <b key={z.zone} class="small">{names.zone(z.zone)} · {t('maps.current')}</b>
                      : <Button key={z.zone} small onClick={() => go(z.zone, c.n, z)}>{names.zone(z.zone)}{z.bonus ? ` · ${t('maps.bonusTag')}` : ''}</Button>
                  ))}
                </div>
              </div>
            ))}
          </>
        ) : <p class="muted">{t('maps.circlesLocked')}</p>}
      </Panel>
    </div>
  );
}
