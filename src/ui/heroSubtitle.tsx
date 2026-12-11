import type { ComponentChildren } from 'preact';
import type { StateSnapshot } from '../bridge/snapshots';
import { t } from '../i18n';
import type { TabId } from './nav';
import { BenchPocket } from './panels/bench';
import { FilterPresets } from './panels/filter';
import { mapsSubtitle } from './panels/maps';
import { MerchantPocket } from './panels/merchant';
import { SkillsSubtitle } from './panels/skillScreen';

/** O que vai ao lado do nome da tela, no alto (o nível nas telas da heroína; cada tela acrescenta o seu caso). */
export function subtitleOf(id: TabId, state: StateSnapshot): ComponentChildren {
  switch (id) {
    case 'character': case 'talents': return state.char ? t('char.level', { n: state.char.level }) : null;
    case 'skills': return <SkillsSubtitle state={state} />;
    case 'bench': return <BenchPocket state={state} />;
    case 'merchant': return <MerchantPocket state={state} />;
    case 'maps': return mapsSubtitle(state);
    case 'filter': return <FilterPresets state={state} />;
    default: return null;
  }
}
