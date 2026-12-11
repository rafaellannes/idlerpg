/**
 * IA do herói (a aba que sobrou da antiga janela de Skills, num botão da tela de Talentos até ganhar lugar próprio) e os
 * textos que a tela de Skills e a de Talentos usam daqui: os números dos textos (paramText) e o glifo dos marcos (glyphOf).
 * Nada de menu do navegador: escolher é clicar num ícone ou numa opção. Tudo que é regra vem pronto do worker.
 */
import type { StateSnapshot } from '../../bridge/snapshots';
import { names, t } from '../../i18n';
import { Button, Choice, Panel } from '../kit';
import type { AiConfig, PotionSlotConfig } from '../../sim/state';
import { useAct } from '../runtime';

/** Chaves que os dados guardam em fração e o texto mostra em %. */
const PCT_KEYS = new Set([
  'critMore', 'bleed', 'ignite', 'shock', 'chill', 'vuln', 'bossMore', 'comboMore', 'empowerMore', 'effMore', 'projSpeedMore',
  'convertFire', 'convertCold', 'convertLight', 'cryWeak', 'durationMore', 'reflect', 'pulseEff', 'stunChance', 'executeBelow', 'fissure',
  'areaMore', 'speedMore', 'cdMore', 'executeMore', 'convert_pct', 'more_phys', 'more_fire', 'more_cold', 'more_light',
  'lifeCost', 'minLifeFrac', 'healPerStack',
]);

/** Números do texto: frações viram %, o resto vai com até 2 casas. */
export function paramText(params: Record<string, number>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) {
    const n = PCT_KEYS.has(k) ? Math.round(v * 1000) / 10 : Math.round(v * 100) / 100;
    out[k] = String(Math.abs(n)).replace('.', ',');
  }
  return out;
}

// ─────────────────────────────── glifo do efeito (marcos da tela de Skills) ───────────────────────────────

/** Glifo e cor do marco pelo efeito (só desenho; os números vêm dos dados). */
export function glyphOf(params: Record<string, number>): { icon: string; el: string } {
  const has = (...k: string[]) => k.some((x) => params[x]);
  if (has('convertFire', 'ignite')) return { icon: 'fire', el: 'fogo' };
  if (has('convertCold', 'chill')) return { icon: 'cold', el: 'gelo' };
  if (has('convertLight', 'shock')) return { icon: 'light', el: 'raio' };
  if (has('bleed', 'leech')) return { icon: 'blood', el: 'sangue' };
  if (has('targets', 'projectileEvery', 'projectiles')) return { icon: 'targets', el: 'ferro' };
  if (has('critMore')) return { icon: 'crit', el: 'ferro' };
  if (has('bossMore', 'executeBelow')) return { icon: 'boss', el: 'ferro' };
  if (has('stunChance', 'stunAll', 'vuln')) return { icon: 'stun', el: 'ferro' };
  if (has('auraBlock', 'auraDtr', 'auraThornsPerRank', 'reflect', 'cryWeak')) return { icon: 'shield', el: 'ferro' };
  if (has('durationMore', 'durationMult', 'frenzy', 'undying', 'fissureDur')) return { icon: 'time', el: 'ferro' };
  if (has('pulses', 'projSpeedMore', 'speedMore')) return { icon: 'speed', el: 'ferro' };
  if (has('furyGrant', 'empowerHits')) return { icon: 'fury', el: 'ferro' };
  if (has('radius', 'width', 'length', 'splash', 'waves', 'tornado', 'pulseEvery', 'fissure')) return { icon: 'area', el: 'ferro' };
  return { icon: 'power', el: 'ferro' };
}

// ─────────────────────────────── IA do herói ───────────────────────────────

/**
 * IA do herói: ordem das vagas, poções, modo, preset e distribuição automática. Fica num botão da tela de Talentos até
 * ganhar o lugar dela (poções no cinto do Equipamento, regras de uso nos ícones de uso da Skills).
 */
export function AiPanel({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const tree = state.tree!;
  const c = state.char;
  if (!c) return null;
  const ai = c.ai;
  const moveOrder = (idx: number, delta: number) => {
    const order = [...ai.order];
    const j = idx + delta;
    if (j < 0 || j >= order.length) return;
    [order[idx], order[j]] = [order[j]!, order[idx]!];
    void act({ type: 'setAi', ai: { ...ai, order } });
  };
  return (
    <Panel title={t('skills.ai')}>
      <p class="muted small">{t('skills.aiOrder')}</p>
      <ol class="ai-order">
        {ai.order.map((slot, idx) => (
          <li key={slot} class="row gap">
            <span>{tree.loadout[slot] ? names.skill(tree.loadout[slot]!) : t(`skills.slot.${tree.slotKinds[slot] ?? 'main'}`)}</span>
            <Button small disabled={idx === 0} onClick={() => moveOrder(idx, -1)} title={t('skills.up')}>▲</Button>
            <Button small disabled={idx === ai.order.length - 1} onClick={() => moveOrder(idx, 1)} title={t('skills.down')}>▼</Button>
          </li>
        ))}
      </ol>
      <PotionSettings state={state} ai={ai} set={(next) => void act({ type: 'setAi', ai: next })} />
      <div class="sk-escolha" role="group" aria-label={t('skills.mode')}>
        <span>{t('skills.mode')}</span>
        {(['aggressive', 'cautious'] as const).map((m) => (
          <Button key={m} small primary={ai.mode === m} onClick={() => void act({ type: 'setAi', ai: { ...ai, mode: m } })}>{t(`skills.mode.${m}`)}</Button>
        ))}
      </div>
      <div class="sk-escolha" role="group" aria-label={t('skills.preset')}>
        <span>{t('skills.preset')}</span>
        {tree.presets.map((p) => (
          <Button key={p} small primary={tree.preset === p} onClick={() => void act({ type: 'setPreset', presetId: p })}>{t(`preset.${p}`)}</Button>
        ))}
      </div>
      <div class="sk-escolha" role="group" aria-label={t('skills.autoAllocate')}>
        <span>{t('skills.autoAllocate')}</span>
        {state.automation.autoAllocate.unlocked ? (
          [true, false].map((on) => (
            <Button key={String(on)} small primary={state.settings.autoAllocate === on} onClick={() => void act({ type: 'setSettings', settings: { autoAllocate: on } })}>{t(on ? 'ui.on' : 'ui.off')}</Button>
          ))
        ) : <span class="muted small">{t('settings.lockedHint.autoAllocate', { have: state.automation.autoAllocate.have, need: state.automation.autoAllocate.need })}</span>}
      </div>
    </Panel>
  );
}

/** Porcentagem inteira de uma fração (0,45 → "45"), chave das opções de limite de vida. */
function pctKey(v: number): string {
  return String(Math.round(v * 100));
}

/**
 * Poções: a Cura (vaga fixa, bebe abaixo do limite de vida) e as vagas que o cinto abre, cada uma com tipo, gatilho e,
 * no gatilho "vida", o limite. Números e opções vêm do worker (`state.potions`); a tela só manda `setAi`.
 */
function PotionSettings({ state, ai, set }: { state: StateSnapshot; ai: AiConfig; set: (ai: AiConfig) => void }) {
  const pv = state.potions;
  if (!pv) return null;
  const blank: PotionSlotConfig = { type: null, ...pv.slotDefault };
  const levels = (at: number): string[] => [...new Set([...pv.thresholds.map(pctKey), pctKey(at)])].toSorted((a, b) => Number(a) - Number(b));
  const setSlot = (i: number, slot: PotionSlotConfig) => {
    const potions = Array.from({ length: Math.max(ai.potions.length, i + 1) }, (_, k) => (k === i ? slot : ai.potions[k] ?? blank));
    set({ ...ai, potions });
  };
  return (
    <div class="ai-pocoes">
      <h3>{t('skills.potions')}</h3>
      <div class="sk-escolha">
        <span>{t('skills.potion.heal', { n: pv.heal.charges, pct: pv.heal.pct })}</span>
        <Choice label={t('skills.potion.healAt')} value={pctKey(ai.potionAt)} options={levels(ai.potionAt)} text={(v) => `${v}%`}
          onChange={(v) => set({ ...ai, potionAt: Number(v) / 100 })} />
      </div>
      {pv.slots === 0 ? <p class="muted small">{t('skills.potion.noBelt')}</p> : null}
      {Array.from({ length: pv.slots }, (_, i) => {
        const s = ai.potions[i] ?? blank;
        const info = pv.types.find((p) => p.id === s.type);
        const type = info ? s.type : null;
        const usesLife = pv.triggers.find((g) => g.id === s.trigger)?.life ?? false;
        const n = i + 1;
        return (
          <div key={i} class="ai-vaga">
            <div class="sk-escolha">
              <span>{t('skills.potion.slot', { n })}</span>
              <Choice label={t('skills.potion.slot', { n })} value={type ?? 'none'} options={['none', ...pv.types.map((p) => p.id)]}
                text={(k) => t(`potion.${k}`)} onChange={(k) => setSlot(i, { ...s, type: k === 'none' ? null : k })} />
            </div>
            {type && info ? (
              <>
                <p class="muted small">{t(`potion.desc.${type}`, { ...info.params, n: info.charges })}</p>
                <div class="sk-escolha">
                  <span>{t('skills.potion.when')}</span>
                  <Choice label={t('skills.potion.whenSlot', { n })} value={s.trigger} options={pv.triggers.map((g) => g.id)}
                    text={(k) => t(`potion.trigger.${k}`)} onChange={(k) => setSlot(i, { ...s, trigger: k })} />
                </div>
                {usesLife ? (
                  <div class="sk-escolha">
                    <span>{t('skills.potion.at')}</span>
                    <Choice label={t('skills.potion.atSlot', { n })} value={pctKey(s.at)} options={levels(s.at)} text={(v) => `${v}%`}
                      onChange={(v) => setSlot(i, { ...s, at: Number(v) / 100 })} />
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
