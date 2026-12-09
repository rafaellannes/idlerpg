import type { ItemView, StateSnapshot } from '../../bridge/snapshots';
import type { Command } from '../../bridge/protocol';
import { fmt, names, t } from '../../i18n';
import { Button, ItemCard, ItemSlot, MaterialList, Panel, TierBadge } from '../kit';
import { costText } from '../format';
import { useAct, useSfx } from '../runtime';

const RECIPES = ['ascension', 'reforge', 'polish', 'temper'] as const;

export function BenchPanel({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const play = useSfx();
  const b = state.bench;
  const equipped = Object.values(state.equipment).filter((x): x is ItemView => !!x);
  const pick = (id: string) => void act({ type: 'benchSelect', itemId: id });
  const craft = async (recipe: (typeof RECIPES)[number], itemId: string) => {
    const cmd: Command = { type: 'craft', recipe, itemId };
    const r = await act(cmd);
    if (r.ok) play(recipe === 'temper' ? 'material' : 'drop1');
  };
  return (
    <div class="bench">
      <Panel title={t('bench.title')}>
        {b ? (
          <div class="bench-work">
            {/* key muda a cada ação: os afixos novos reaparecem um a um (revelação com antecipação) */}
            <ItemCard key={`${b.item.id}:${b.item.affixes.map((a) => `${a.id}${a.tier}${a.value}`).join()}:${b.item.temper}`} item={b.item} />
            <div class="recipes">
              {RECIPES.map((r) => {
                const rec = b.recipes.find((x) => x.id === r);
                if (!rec) return null;
                return (
                  <div key={r} class={`recipe ${rec.ok ? '' : 'recipe-off'}`}>
                    <div class="row gap">
                      <b>{t(`recipe.${r}`)}</b>
                      <span class="muted small">{costText(rec.costs)}</span>
                    </div>
                    <p class="small muted">{t(`recipeDesc.${r}`)}</p>
                    <div class="row gap">
                      <Button small primary disabled={!rec.ok} onClick={() => void craft(r, b.item.id)}>{t('bench.do')}</Button>
                      {rec.reason ? <span class="neg small">{t(rec.reason)}</span> : null}
                    </div>
                  </div>
                );
              })}
            </div>
            {b.preview.pool.length ? (
              <details class="preview" open>
                <summary>{t('bench.pool')}</summary>
                <p class="small">{t('bench.tiers', { t: b.preview.bestTier })}: {b.preview.tiers.map((x) => (
                  <span key={x.tier} class="tier-chance"><TierBadge tier={x.tier} /> {Math.round(x.chance * 100)}%</span>
                ))}</p>
                <ul class="pool">
                  {b.preview.pool.map((p) => <li key={p.id}><span>{t(`stat.${p.stat}`, { v: '#' })}</span> <b>{Math.round(p.chance * 1000) / 10}%</b></li>)}
                </ul>
              </details>
            ) : null}
          </div>
        ) : <p class="muted">{t('bench.pick')}</p>}
      </Panel>

      <Panel title={t('inv.equipment')}>
        <div class="grid">
          {equipped.map((it) => <ItemSlot key={it.id} item={it} selected={b?.item.id === it.id} onClick={() => pick(it.id)} />)}
        </div>
      </Panel>
      <Panel title={t('inv.title', { n: state.inventory.length, max: state.inventorySize })}>
        <div class="grid">
          {state.inventory.map((it) => <ItemSlot key={it.id} item={it} selected={b?.item.id === it.id} onClick={() => pick(it.id)} />)}
        </div>
        <div class="row wrap gap">
          <Button small onClick={() => void act({ type: 'disenchantAll', rarityMax: 0 })}>{t('bench.disenchantAll')} ({t('rarity.0')})</Button>
          <Button small onClick={() => void act({ type: 'disenchantAll', rarityMax: 1 })}>{t('bench.disenchantAll')} ({t('rarity.1')})</Button>
        </div>
      </Panel>

      <Panel title={t('bench.vendor')}>
        <ul class="vendor">
          {state.vendor.map((v) => (
            <li key={v.id} class="row gap">
              <span>{t(`vendor.${v.id}`)}</span>
              <b>{fmt(v.price)} {names.mat('gold')}</b>
              <Button small disabled={(state.wallet.gold ?? 0) < v.price} onClick={() => void act({ type: 'buy', id: v.id as 'polish' | 'reforge' | 'ascension' | 'insignia' })}>{t('bench.buy')}</Button>
            </li>
          ))}
        </ul>
        <MaterialList wallet={state.wallet} />
      </Panel>

      <Panel title={t('bench.journal')}>
        <dl class="journal">
          {[...RECIPES, 'disenchant'].map((r) => (
            <div key={r}><dt>{t(`recipe.${r}`)}</dt><dd class="small">{t(`recipeDesc.${r}`)}</dd></div>
          ))}
        </dl>
      </Panel>
    </div>
  );
}
