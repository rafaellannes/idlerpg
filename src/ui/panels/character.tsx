import { useState } from 'preact/hooks';
import type { StateSnapshot } from '../../bridge/snapshots';
import { fmt, t } from '../../i18n';
import { Button, Num, Panel, Toggle } from '../kit';
import { askConfirm, useAct } from '../runtime';
import { attrHintText, dec1, seconds } from '../format';

const ATTRS = ['str', 'dex', 'int', 'vit'] as const;

export function CharacterPanel({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const s = state.stats;
  const c = state.char;
  const tree = state.tree;
  if (!s || !c || !tree) return null;
  const pct = (v: number) => `${String(v).replace('.', ',')}%`;
  return (
    <div class="char">
      <Panel title={`${c.name} · ${t(`char.class.${c.classId}`)} · ${t('char.level', { n: c.level })}`}
        actions={tree.attrPoints > 0 ? <Button small primary onClick={() => void act({ type: 'suggest' })}>{t('act.suggest')}</Button> : null}>
        <p class={tree.attrPoints > 0 ? 'pulse' : 'muted'}>{t('char.points', { n: tree.attrPoints })}</p>
        <table class="attrs">
          <tbody>
            {ATTRS.map((a) => (
              <tr key={a}>
                <th scope="row" title={attrHintText(s.attrPerPoint[a])}>{t(`char.attr.${a}`)}</th>
                <td><b>{s.attrs[a]}</b> <span class="muted small">({s.baseAttrs[a]})</span></td>
                <td class="muted small">{attrHintText(s.attrPerPoint[a])}</td>
                <td>
                  <Button small disabled={tree.attrPoints <= 0} onClick={() => void act({ type: 'allocAttr', attr: a, n: 1 })}>+1</Button>
                  <Button small disabled={tree.attrPoints <= 0} onClick={() => void act({ type: 'allocAttr', attr: a, n: tree.attrPoints })}>{t('ui.allocAll')}</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Button small onClick={() => void act({ type: 'resetAttrs' })}>
          {t('char.resetAttrs')} · {tree.freeReset ? t('skills.resetFree') : t('skills.resetCost', { v: fmt(tree.resetCost) })}
        </Button>
      </Panel>

      <Panel title={t('char.offense')}>
        <dl class="stats">
          <dt>{t('char.dps')}</dt><dd><Num value={s.dps} /></dd>
          <dt>{t('char.weapon')}</dt><dd>{s.weapon.min}–{s.weapon.max}</dd>
          <dt>{t('char.aps')}</dt><dd>{String(s.aps).replace('.', ',')}</dd>
          <dt>{t('char.crit')}</dt><dd>{pct(s.critChance)}</dd>
          <dt>{t('char.critMulti')}</dt><dd>{pct(s.critMulti)}</dd>
          <dt>{t('char.added')}</dt><dd>{(['phys', 'fire', 'cold', 'light'] as const).map((k) => `${dec1(s.breakdown.added[k])} ${t(`dmg.${k}`)}`).join(' · ')}</dd>
          <dt>{t('char.inc')}</dt><dd>{s.breakdown.physInc}% / {s.breakdown.eleInc}% / {s.breakdown.damageInc}%</dd>
        </dl>
      </Panel>

      <Panel title={t('char.defense')}>
        <dl class="stats">
          <dt>{t('char.life')}</dt><dd>{fmt(s.life)}</dd>
          <dt>{t('char.mana')}</dt><dd>{fmt(s.mana)}</dd>
          <dt title={t('hud.ehpHint')}>{t('char.ehp')}</dt><dd><Num value={s.ehp.total} /> <span class="muted small">({fmt(s.ehp.phys)} / {fmt(s.ehp.fire)} / {fmt(s.ehp.cold)} / {fmt(s.ehp.light)})</span>
            <small class="muted dica-ehp">{t('hud.ehpHint')}</small></dd>
          <dt>{t('char.armor')}</dt><dd>{fmt(s.armor)} ({s.armorReduction}%)</dd>
          <dt>{t('char.evade')}</dt><dd>{pct(s.evade)}</dd>
          <dt>{t('char.block')}</dt><dd>{pct(s.block)}</dd>
          <dt>{t('char.res', { p: s.resPenalty })}</dt>
          <dd>
            <span class="el-fire">{s.resEff.fire}%</span> · <span class="el-cold">{s.resEff.cold}%</span> · <span class="el-light">{s.resEff.light}%</span>
          </dd>
          <dt>{t('char.regen')}</dt><dd>{String(s.lifeRegen).replace('.', ',')}/s · {pct(s.leech)}</dd>
        </dl>
      </Panel>

      <Panel title={t('char.utility')}>
        <dl class="stats">
          <dt>{t('char.move')}</dt><dd>{String(s.moveSpeed).replace('.', ',')}</dd>
          <dt>{t('char.find')}</dt><dd>{s.itemFind}% / {s.goldFind}%</dd>
          <dt>{t('char.cdr')}</dt><dd>{s.cdr}%</dd>
        </dl>
      </Panel>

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

      <Heroes state={state} />
    </div>
  );
}

export function Heroes({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const [name, setName] = useState('');
  const [skip, setSkip] = useState(false);
  return (
    <Panel title={t('char.list')}>
      <ul class="heroes">
        {state.characters.map((h) => (
          <li key={h.id} class={h.active ? 'active' : ''}>
            <span>{h.name} · {t(`char.class.${h.classId}`)} · {t('char.level', { n: h.level })}</span>
            {h.active ? <b>✓</b> : (
              <>
                <Button small onClick={() => void act({ type: 'selectChar', id: h.id })}>{t('char.play')}</Button>
                <Button small danger onClick={() => askConfirm(t('char.deleteConfirm', { name: h.name }), () => void act({ type: 'deleteChar', id: h.id }))}>{t('char.delete')}</Button>
              </>
            )}
          </li>
        ))}
      </ul>
      {state.characters.length < state.maxCharacters ? (
        <form class="row wrap gap" onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          void act({ type: 'createChar', name: name.trim(), skipCampaign: skip });
          setName('');
        }}>
          <input class="input" maxLength={24} placeholder={t('char.create.placeholder')} value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} aria-label={t('char.name')} />
          {state.canSkipCampaign ? (
            <Toggle label={t('char.skip')} checked={skip} onChange={setSkip} />
          ) : null}
          <Button type="submit" primary>{t('char.new')}</Button>
        </form>
      ) : null}
    </Panel>
  );
}
