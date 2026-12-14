import { useEffect, useState } from 'preact/hooks';
import type { StateSnapshot } from '../../bridge/snapshots';
import { lang, setLang, t, type Lang } from '../../i18n';
import { Button, Campo, Choice, Modal, Slider, Toggle } from '../kit';
import { dims, matIcon, menuIcon } from '../icons';
import { SHORTCUTS, closeWindow } from '../nav';
import { prefs, setPrefs } from '../prefs';
import { useAct, useRuntime } from '../runtime';
import { openTitle, titleOpen } from '../title';

/**
 * Opções (Tela do Herói), no desenho do esqueleto aprovado (docs/auditoria/2026-12-10-ui/prototipo-opcoes): as automações
 * conquistadas como selos, som e tela com os controles do kit, e a Era (salvar, erros, laboratório, atalhos, heróis e
 * apagar, que pede para escrever APAGAR). As automações e o critério vão ao worker; o resto são preferências da tela
 * (`prefs`, no localStorage).
 */
type AutoKey = keyof StateSnapshot['automation'];
const AUTO_ICON: Record<AutoKey, () => string | undefined> = {
  autoEquip: () => menuIcon('inventory'), autoAllocate: () => menuIcon('character'), autoForge: () => menuIcon('bench'),
  autoHeart: () => matIcon('heart'), autoShop: () => matIcon('gold'),
};
const EQUIP_CRITERIA = ['balanced', 'dps', 'ehp'] as const;
/** Regras da lista de compras, na ordem da tela. */
const SHOP_RULES = ['stock', 'insignias', 'shelf', 'shards', 'materials'] as const;
const LANGS: readonly Lang[] = ['pt-BR', 'en'];
/** Nome de cada idioma escrito nele mesmo (não passa pela tradução). */
const LANG_NAME: Record<Lang, string> = { 'pt-BR': 'Português', en: 'English' };
/** A palavra que a confirmação de apagar a Era pede. */
const WIPE_WORD = 'APAGAR';

export function SettingsPanel({ state }: { state: StateSnapshot }) {
  const act = useAct();
  return (
    <div class="opcoes">
      <section class="op-coluna" aria-labelledby="op-auto">
        <h3 id="op-auto">{t('settings.autos')}</h3>
        <p class="op-sub">{t('settings.autos.sub')}</p>
        <PlayMode state={state} />
        <div class="op-selos">
          {(Object.keys(state.automation) as AutoKey[]).map((key) => <Seal key={key} id={key} state={state} />)}
        </div>
        <div class="op-lembrete">
          <Toggle label={<><b>{t('settings.mode.reminder')}</b><small>{t('settings.mode.reminder.desc')}</small></>} checked={!state.playStyle.never}
            onChange={(on) => void act({ type: 'playStyleNotice', never: !on, dismiss: false })} />
        </div>
      </section>
      <SoundAndScreen />
      <Era state={state} />
    </div>
  );
}

/** O modo de jogo escolhido na pergunta "Como você quer jogar?"; com as chaves misturadas, nenhum aceso ("do seu jeito"). */
const MODE_OPTIONS: readonly ('auto' | 'manual' | 'mixed')[] = ['auto', 'manual'];
function PlayMode({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const p = state.playStyle;
  const value = p.mode === null ? 'mixed' : p.current;
  const line = p.mode === null ? t('settings.mode.none') : p.current === 'mixed' ? t('settings.mode.mixed', { on: p.on, total: p.total }) : '';
  return (
    <div class="op-modo">
      <span class="op-modo-rot" aria-hidden="true">{t('settings.mode')}</span>
      <Choice label={t('settings.mode')} value={value} options={MODE_OPTIONS} text={(k) => t(`settings.mode.${k}`)}
        onChange={(k) => { if (k !== 'mixed') void act({ type: 'playStyle', mode: k }); }} />
      <p class="op-modo-linha" aria-live="polite">{line}</p>
    </div>
  );
}

/** Uma automação: o ícone acende quando ligada; trancada, os gomos do que falta e o que fazer à mão. */
function Seal({ id, state }: { id: AutoKey; state: StateSnapshot }) {
  const act = useAct();
  const a = state.automation[id];
  const on = state.settings[id] && a.unlocked;
  const icon = AUTO_ICON[id]();
  return (
    <div class={`op-selo ${a.unlocked ? (on ? 'ligado' : '') : 'trancado'}`}>
      <span class="op-icone" aria-hidden="true">{icon ? <img src={icon} alt="" {...dims(icon)} /> : null}</span>
      <Toggle label={<><b>{t(`settings.auto.${id}`)}</b><small>{t(`settings.auto.${id}.desc`)}</small></>} checked={on} disabled={!a.unlocked}
        onChange={(v) => void act({ type: 'setSettings', settings: { [id]: v } })} />
      {a.unlocked ? null : (
        <p class="op-falta">
          <span class="op-gomos" aria-hidden="true">{Array.from({ length: a.need }, (_, i) => <i key={i} class={i < a.have ? 'cheio' : ''} />)}</span>
          {t('settings.auto.locked', { how: t(`settings.auto.${id}.how`), have: a.have, need: a.need })}
        </p>
      )}
      {id === 'autoEquip' && a.unlocked ? (
        <div class="op-subop">
          <Choice label={t('settings.equip')} value={state.settings.equipCriterion} options={EQUIP_CRITERIA} text={(k) => t(`settings.equip.${k}`)}
            onChange={(k) => void act({ type: 'setSettings', settings: { equipCriterion: k } })} />
        </div>
      ) : null}
      {id === 'autoShop' && a.unlocked ? (
        <div class="op-subop op-fichas" role="group" aria-label={t('settings.shopList')}>
          {SHOP_RULES.map((rule) => {
            const pressed = state.settings.shopList[rule];
            return (
              <button key={rule} type="button" class={`op-ficha ${pressed ? 'on' : ''}`} aria-pressed={pressed} title={t(`settings.shopList.${rule}`, state.shopListLimits)}
                onClick={() => void act({ type: 'setSettings', settings: { shopList: { ...state.settings.shopList, [rule]: !pressed } } })}>
                {t(`settings.shopChip.${rule}`, state.shopListLimits)}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function SoundAndScreen() {
  const p = prefs.value;
  const pct = (v: number) => Math.round(v * 100);
  return (
    <section class="op-coluna" aria-labelledby="op-som">
      <h3 id="op-som">{t('settings.soundScreen')}</h3>
      <div class="op-bloco">
        <h4>{t('settings.sound')}</h4>
        {(['master', 'sfx', 'loot'] as const).map((k) => (
          <div key={k} class="op-par op-volume">
            <span>{t(`settings.vol.${k}`)}</span>
            <Slider label={t('settings.volOf', { what: t(`settings.vol.${k}`) })} value={pct(p.volumes[k])} min={0} max={100} text={`${pct(p.volumes[k])}%`}
              onChange={(v) => setPrefs({ volumes: { ...prefs.value.volumes, [k]: v / 100 } })} />
            <b class="num">{pct(p.volumes[k])}%</b>
          </div>
        ))}
        <Toggle label={t('settings.muted')} checked={p.volumes.muted} onChange={(on) => setPrefs({ volumes: { ...prefs.value.volumes, muted: on } })} />
      </div>
      <div class="op-bloco">
        <h4>{t('settings.screen')}</h4>
        <div class="op-par">
          <span>{t('settings.textScale')}</span>
          <span class="op-aa">
            <Choice label={t('settings.textScale')} value={String(p.textScale) as '1' | '2' | '3'} options={['1', '2', '3'] as const}
              text={(n) => <span class={`aa${n}`}>Aa</span>} name={(n) => t(`settings.textScale.${n}`)} onChange={(n) => setPrefs({ textScale: Number(n) as 1 | 2 | 3 })} />
          </span>
        </div>
        <div class="op-par op-empilha">
          <span>{t('settings.damageNumbers')}</span>
          <Choice label={t('settings.damageNumbers')} value={p.damageNumbers} options={['all', 'crit', 'off'] as const} text={(m) => t(`settings.damageNumbers.${m}`)}
            onChange={(m) => setPrefs({ damageNumbers: m })} />
        </div>
        <Toggle label={<><b>{t('settings.reduceFx')}</b><small>{t('settings.reduceFx.desc')}</small></>} checked={p.reduceFx} onChange={(on) => setPrefs({ reduceFx: on })} />
        <div class="op-par op-volume">
          <span>{t('settings.fxIntensity')}</span>
          <Slider label={t('settings.fxIntensity')} value={pct(p.fxIntensity)} min={0} max={100} step={10} text={`${pct(p.fxIntensity)}%`}
            onChange={(v) => setPrefs({ fxIntensity: v / 100 })} />
          <b class="num">{pct(p.fxIntensity)}%</b>
        </div>
        <Toggle label={<><b>{t('settings.singleKey')}</b><small>{t(p.singleKey ? 'settings.singleKey.on' : 'settings.singleKey.off')}</small></>} checked={p.singleKey}
          onChange={(on) => setPrefs({ singleKey: on })} />
        <div class="op-par">
          <span>{t('settings.language')}</span>
          <Choice label={t('settings.language')} value={lang.value} options={LANGS} text={(k) => LANG_NAME[k]} onChange={setLang} />
        </div>
      </div>
    </section>
  );
}

/** A Era: quando salvou, salvar, erros, laboratório (só em dev), atalhos, heróis e, separado, apagar a Era. */
function Era({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const { client } = useRuntime();
  const [copied, setCopied] = useState(false);
  const [wiping, setWiping] = useState(false);
  const saved = client.lastSaved.value;
  const saveError = client.saveError.value;
  const errors = client.errors.value;
  const now = useClock();
  const ago = saved ? Math.max(0, Math.round((now - saved) / 1000)) : null;
  const single = prefs.value.singleKey;
  return (
    <section class="op-coluna op-era" aria-labelledby="op-era">
      <h3 id="op-era">{t('settings.era')}</h3>
      <div class="op-bloco">
        <p class={`op-salvo ${saveError ? 'erro' : saved ? 'ok' : ''}`} role="status">
          <span class="op-luz" aria-hidden="true" />
          {saveError ? t('settings.saveFailed') : ago === null ? t('settings.notSaved') : ago < 60 ? t('settings.savedSec', { n: ago }) : t('settings.savedMin', { n: Math.floor(ago / 60) })}
        </p>
        <Button onClick={() => client.save()}>{t('settings.save')}</Button>
        <Button onClick={async () => {
          const text = await client.report();
          try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* sem clipboard */ }
        }}>{copied ? t('ui.copied') : t('settings.export')}</Button>
        {errors.length ? <pre class="op-erros">{errors.join('\n')}</pre> : <p class="op-sub">{t('settings.noErrors')}</p>}
      </div>
      {client.lab ? (
        <div class="op-bloco op-lab">
          <h4>{t('lab.title')}</h4>
          <p class="op-sub">{t('lab.desc')}</p>
          <div class="op-botoes">
            <Button onClick={() => void act({ type: 'lab', what: 'levels' })}>{t('lab.levels')}</Button>
            <Button onClick={() => void act({ type: 'lab', what: 'materials' })}>{t('lab.materials')}</Button>
            <Button onClick={() => void act({ type: 'lab', what: 'item' })}>{t('lab.item')}</Button>
          </div>
        </div>
      ) : null}
      <div class="op-bloco">
        <h4>{t('settings.shortcutsTitle')}</h4>
        <p class="op-atalhos">
          {shortcutList().map(([key, tab]) => (
            <span key={key}><kbd>{single ? key.toUpperCase() : `Shift+${key.toUpperCase()}`}</kbd> {t(`tab.${tab}`)}</span>
          ))}
          <span><kbd>Esc</kbd> {t('settings.escCloses')}</span>
        </p>
      </div>
      {titleOpen.value || !state.char ? null : (
        <div class="op-bloco op-herois">
          <h4>{t('char.select')}</h4>
          <p class="op-sub">{t('settings.heroesText', { n: state.characters.length, max: state.maxCharacters })}</p>
          <Button onClick={() => { closeWindow(); openTitle(); }}>{t('settings.toTitle')}</Button>
        </div>
      )}
      <div class="op-apagar"><Button danger onClick={() => setWiping(true)}>{t('settings.wipe')}</Button></div>
      {wiping ? <WipeConfirm onCancel={() => setWiping(false)} onConfirm={() => { setWiping(false); client.wipe(); }} /> : null}
    </section>
  );
}

/** Um atalho por tela (o primeiro de cada uma), na ordem de `SHORTCUTS`. */
function shortcutList(): [string, string][] {
  const seen = new Set<string>();
  return Object.entries(SHORTCUTS).filter(([, tab]) => (seen.has(tab) ? false : (seen.add(tab), true)));
}

/** Apagar a Era pede para escrever a palavra: um clique sem querer não apaga nada. */
function WipeConfirm({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => void }) {
  const [typed, setTyped] = useState('');
  const ok = typed.trim().toUpperCase() === WIPE_WORD;
  return (
    <Modal title={t('settings.wipeTitle')} onClose={onCancel}
      actions={<>
        <Button danger disabled={!ok} onClick={onConfirm}>{t('settings.wipeYes')}</Button>
        {/* numa confirmação que destrói, a ação principal (brasa) é manter; apagar fica em sangue */}
        <Button primary onClick={onCancel}>{t('settings.wipeNo')}</Button>
      </>}>
      <p>{t('settings.wipeText')}</p>
      <Campo label={t('settings.wipeType', { w: WIPE_WORD })} value={typed} onInput={setTyped} autoFocus
        onEnter={() => { if (ok) onConfirm(); }} />
    </Modal>
  );
}

/** Relógio da tela para o "salvo há N s" (tempo real só na UI; a simulação não vê). */
function useClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}
