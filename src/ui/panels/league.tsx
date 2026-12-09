import type { StateSnapshot } from '../../bridge/snapshots';
import { t } from '../../i18n';
import { Bar, Button, Panel } from '../kit';
import { useAct } from '../runtime';
import { Checks } from './maps';

export function LeaguePanel({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const m = state.maps;
  if (!m) return null;
  const l = m.lair;
  return (
    <div class="league">
      <Panel title={t('league.title')}>
        <p>{t('league.desc')}</p>
        <fieldset class="choice">
          <legend>{t('league.choice')}</legend>
          {(['enter', 'ignore'] as const).map((c) => (
            <label key={c} class="check">
              <input type="radio" name="rupture" checked={state.settings.ruptureChoice === c}
                onChange={() => void act({ type: 'setSettings', settings: { ruptureChoice: c } })} />
              {t(`league.${c}`)}
            </label>
          ))}
        </fieldset>
      </Panel>
      <Panel title={t('maps.lairTitle')}>
        <p>{t('league.shards', { n: l.shards })}</p>
        <Bar value={l.shards} max={l.cost} color="var(--violet)" segments={4} glowAt={0.9} label={`${l.shards}/${l.cost}`} />
        <p>{t('league.hearts', { n: l.hearts })}</p>
        <div class="row wrap gap">
          <Button disabled={l.shards < l.cost} onClick={() => void act({ type: 'forgeHeart' })}>{t('league.forge', { cost: l.cost })}</Button>
          <Button primary disabled={l.hearts <= 0 || l.pending} onClick={() => void act({ type: 'enterLair' })}>{t('league.enterLair', { level: l.level })}</Button>
        </div>
        {l.pending ? <p class="pos">{t('league.pending')}</p> : null}
        <Checks list={l.checks} />
        <p class="muted small">{t('league.rewards')}</p>
      </Panel>
    </div>
  );
}
