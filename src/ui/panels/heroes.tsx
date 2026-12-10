import { useState } from 'preact/hooks';
import type { StateSnapshot } from '../../bridge/snapshots';
import { t } from '../../i18n';
import { Button, Panel, Toggle } from '../kit';
import { askConfirm, useAct } from '../runtime';

/**
 * Heróis desta Era: escolher, criar e excluir. Fica na criação e, dentro do jogo, em Opções, até a tela de abertura
 * (frente F8 com a F10) recebê-la (docs/auditoria/2026-12-10-ui/prototipo-atributos/README.md, "O que sai desta tela").
 */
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
