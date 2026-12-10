import type { StateSnapshot, ZoneCard } from '../../bridge/snapshots';
import type { CheckResult } from '../../sim/game';
import { fmt, names, t } from '../../i18n';
import { Button } from '../kit';
import { roman } from '../format';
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
      <div class="mapas-modo">
        <label for="mapas-auto">{t('maps.auto')}</label>
        <select id="mapas-auto" class="input" value={m.autoMode} onChange={(e) => void act({ type: 'setAutoMode', mode: (e.target as HTMLSelectElement).value === 'repeat' ? 'repeat' : 'advance' })}>
          <option value="advance">{t('maps.auto.advance')}</option>
          <option value="repeat">{t('maps.auto.repeat')}</option>
        </select>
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
            {m.circles.map((c) => (
              <div key={c.n} class="circle">
                <h3>{t('maps.circle', { n: roman(c.n) })}</h3>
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
        ) : <p class="mapas-trancado">{t(m.circlesSoon ? 'maps.circlesSoon' : 'maps.circlesLocked')}</p>}
      </div>
    </div>
  );
}
