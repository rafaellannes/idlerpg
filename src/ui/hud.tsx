import { useEffect, useState } from 'preact/hooks';
import { signal } from '@preact/signals';
import type { StateSnapshot } from '../bridge/snapshots';
import { fmt, names, t } from '../i18n';
import { Bar, Button } from './kit';
import { itemTitle } from './format';
import { useAct, useRuntime } from './runtime';
import type { Toast } from '../sim/game';

export function Objective({ state }: { state: StateSnapshot }) {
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
