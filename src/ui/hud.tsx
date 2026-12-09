import { useEffect, useState } from 'preact/hooks';
import { signal } from '@preact/signals';
import type { StateSnapshot } from '../bridge/snapshots';
import { fmt, names, t } from '../i18n';
import { Bar, Button, Num, Orb } from './kit';
import { itemTitle, seconds } from './format';
import { useAct, useRuntime } from './runtime';
import type { Toast } from '../sim/game';

/** HUD inferior: globos, XP em segmentos, skills com recarga, poções. Lê o frame (10/s), não o estado pesado. */
export function Hud({ state }: { state: StateSnapshot }) {
  const { client } = useRuntime();
  const act = useAct();
  const f = client.hud.value;
  const c = state.char;
  if (!c) return null;
  const h = f?.hero;
  const tree = state.tree;
  return (
    <div class="hud">
      <Orb value={h?.hp ?? 0} max={h?.maxHp ?? 1} color="var(--life)" label={t('hud.life')} />
      <div class="hud-center">
        <div class="hud-row">
          <div class="skills" aria-label={t('tab.skills')}>
            {(tree?.loadout ?? [null, null, null, null]).map((sid, i) => {
              const cd = f?.cds[i] ?? 0;
              const active = !!sid && h?.cast === sid;
              return (
                <div key={i} class={`skill-slot ${active ? 'skill-active' : ''} ${sid ? '' : 'skill-empty'}`} title={sid ? names.skill(sid) : t(`skills.slot.${tree?.slotKinds[i] ?? 'main'}`)}>
                  <span class="skill-key">{i + 1}</span>
                  <span class="skill-name">{sid ? names.skill(sid) : '—'}</span>
                  {cd > 0 ? <div class="skill-cd" style={{ height: `${(cd * 100).toFixed(0)}%` }} /> : null}
                </div>
              );
            })}
          </div>
          <div class="potions" title={t('hud.potions')} aria-label={`${t('hud.potions')} ${h?.potions ?? 0}`}>
            {Array.from({ length: h?.potionsMax ?? 3 }, (_, i) => <span key={i} class={`potion ${i < (h?.potions ?? 0) ? 'potion-full' : ''}`} />)}
          </div>
        </div>
        <Bar value={h?.fury ?? 0} max={h?.furyMax ?? 100} color="var(--fury)" slim label={`${t('hud.fury')} ${Math.round(h?.fury ?? 0)}`} />
        <Bar value={c.xp} max={c.xpNext} color="var(--xp)" segments={10} glowAt={0.9} label={`${t('hud.level', { level: c.level })} · ${t('hud.xp', { cur: fmt(c.xp), next: fmt(c.xpNext) })}`} />
        <div class="hud-row hud-actions">
          <Button primary small badge={state.upgrades || null} disabled={state.upgrades === 0} onClick={() => void act({ type: 'equipUpgrades' })}>
            {t('hud.equipUpgrades')}
          </Button>
          <Objective state={state} />
        </div>
      </div>
      <Orb value={h?.mana ?? 0} max={h?.maxMana ?? 1} color="var(--mana)" label={t('hud.mana')} />
    </div>
  );
}

function Objective({ state }: { state: StateSnapshot }) {
  const o = state.objective;
  const params: Record<string, string | number> = { ...o.params };
  if (typeof params.zone === 'string') params.zone = names.zone(params.zone);
  if (typeof params.boss === 'string') params.boss = names.mon(params.boss);
  const shards = o.key === 'obj.shards' ? { have: Number(o.params.have), need: Number(o.params.need) } : null;
  return (
    <div class="objective" aria-live="polite">
      <span class="objective-label">{t('hud.objective')}:</span> {t(o.key, params)}
      {shards ? <Bar value={shards.have} max={shards.need} color="var(--violet)" segments={4} glowAt={0.9} slim /> : null}
    </div>
  );
}

/** Barra do mapa sobre a arena: zona, sala, abates, tempo e vida do chefe. */
export function MapBar() {
  const { client } = useRuntime();
  const f = client.hud.value;
  if (!f) return null;
  const m = f.map;
  return (
    <div class="mapbar">
      <span class="mapbar-zone">{names.zone(m.zone)}{m.circle > 0 ? ` · ${t('maps.circle', { n: m.circle })}` : ''} · {t('maps.level', { n: m.level })}</span>
      <span>{m.room + 1 >= m.rooms ? t('hud.room.boss') : t('hud.room', { room: m.room + 1, rooms: m.rooms })}</span>
      <span>{t('hud.kills', { n: m.kills })} · {seconds(m.seconds)}</span>
      {m.boss ? (
        <div class="bossbar">
          <span>{names.mon(m.boss.kind)}</span>
          <Bar value={m.boss.frac} max={1} color="var(--danger)" />
        </div>
      ) : null}
      {f.phase === 'dead' ? <div class="mapbar-banner danger">{t('hud.dead')}</div> : null}
      {f.phase === 'done' ? <div class="mapbar-banner good">{t('hud.done')}</div> : null}
    </div>
  );
}

/** Resumo da morte: o que matou, tipo de dano e qual check falhou. Não bloqueia o jogo. */
export function DeathCard({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const d = state.death;
  if (!d) return null;
  return (
    <div class="death-card" role="status">
      <h3>{t('death.title')}</h3>
      <p>{t('death.by', { killer: names.mon(d.killer), amount: fmt(d.amount), dmg: t(`dmg.${d.dmgType}`) })}</p>
      {d.failed.length ? (
        <>
          <p>{t('death.failed')}</p>
          <ul>{d.failed.map((c) => <li key={c.key}>{t(`maps.check.${c.key}`, { have: fmt(c.have), need: fmt(c.need) })}</li>)}</ul>
        </>
      ) : <p class="muted">{t('death.none')}</p>}
      <p class="muted small">{t('death.hint')}</p>
      <Button small onClick={() => void act({ type: 'dismissDeath' })}>{t('act.close')}</Button>
    </div>
  );
}

/** Resumo do último mapa com o melhor drop em destaque; some sozinho (bom ponto de parada, sem empurrar). */
export function MapReportCard({ state }: { state: StateSnapshot }) {
  const r = state.report;
  const key = r ? `${r.content}:${r.ticks}:${r.kills}` : '';
  const [shownKey, setShownKey] = useState('');
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!key || key === shownKey) return;
    setShownKey(key);
    setVisible(true);
    const id = setTimeout(() => setVisible(false), 5000);
    return () => clearTimeout(id);
  }, [key]);
  if (!r || !visible) return null;
  return (
    <div class="report-card" role="status">
      <b>{t('report.title')}</b>
      <div>{t('report.line', { content: names.zone(r.content.split('@')[0] ?? r.content), secs: Math.round(r.ticks / 10), kills: r.kills, xp: fmt(r.xp), gold: fmt(r.gold), items: r.items })}</div>
      {r.best ? (
        <div class={`report-best rarity-${r.best.rarity}`}>
          {t('hud.best')}: <b>{itemTitle({ rarity: r.best.rarity, baseId: r.best.baseId, name: r.best.name, affixes: [] })}</b>
          {r.best.better ? <span class="pos"> ▲ {t('item.better')}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

// ─────────────────────────────── avisos no canto ───────────────────────────────

interface ShownToast extends Toast { until: number }
export const toastList = signal<ShownToast[]>([]);

export function pushToasts(list: readonly Toast[]): void {
  if (list.length === 0) return;
  const now = Date.now();
  const add = list.map((x) => ({ ...x, until: now + (x.kind === 'tip' ? 15000 : 4500) }));
  toastList.value = [...toastList.value.filter((x) => x.until > now), ...add].slice(-6);
}

export function Toasts() {
  const act = useAct();
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      if (toastList.value.some((x) => x.until <= now)) toastList.value = toastList.value.filter((x) => x.until > now);
      force((n) => n + 1);
    }, 1000);
    return () => clearInterval(id);
  }, []);
  const list = toastList.value;
  return (
    <div class="toasts" aria-live="polite">
      {list.map((x) => (
        <div key={x.id} class={`toast toast-${x.kind}`}>
          <span>{t(x.key, toastParams(x))}</span>
          {x.kind === 'tip' ? (
            <Button small onClick={() => {
              toastList.value = toastList.value.filter((y) => y.id !== x.id);
              void act({ type: 'markTip', id: x.key.replace('tip.', '') });
            }}>{t('ui.tip.ok')}</Button>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function toastParams(x: Toast): Record<string, string | number> {
  const p: Record<string, string | number> = { ...x.params };
  if (typeof p.boss === 'string') p.boss = names.mon(p.boss);
  if (typeof p.killer === 'string') p.killer = names.mon(p.killer);
  if (typeof p.tab === 'string') p.tab = t(`tab.${p.tab}`);
  if (typeof p.id === 'string') p.id = names.ins(p.id);
  return p;
}

/** Aviso persistente quando o save falha (o jogador precisa saber). */
export function SaveWarning() {
  const { client } = useRuntime();
  const err = client.saveError.value;
  if (!err) return null;
  return <div class="save-warning" role="alert">{t('hud.saveFailed', { msg: err })}</div>;
}

/** Linha de stats sempre visível (DPS, vida efetiva, tempo por mapa). */
export function StatLine({ state }: { state: StateSnapshot }) {
  const s = state.stats;
  if (!s) return null;
  return (
    <div class="statline">
      <span>{t('hud.dps')} <b><Num value={s.dps} /></b></span>
      <span>{t('hud.ehp')} <b><Num value={s.ehp.total} /></b></span>
      <span>{t('hud.mapTime')} <b>{state.telemetry.avgMapSeconds ? seconds(state.telemetry.avgMapSeconds) : '—'}</b></span>
      <span class="gold">{t('hud.gold')} <b>{fmt(state.wallet.gold ?? 0)}</b></span>
      <span>{t('hud.ash')} <b>{fmt(state.wallet.ash ?? 0)}</b></span>
    </div>
  );
}
