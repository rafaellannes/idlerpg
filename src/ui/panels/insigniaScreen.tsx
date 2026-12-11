import { useEffect, useState } from 'preact/hooks';
import type { Command } from '../../bridge/protocol';
import type { SkillView } from '../../bridge/snapshots';
import { names, t } from '../../i18n';
import { dims, insigniaArt, insigniaGlyph, skillIcon } from '../icons';
import { LegendaSobe, PrateleiraInsignias, PreviaTres, sacolaDaSkill } from '../insigniaKit';
import { ActionButton, Button } from '../kit';
import { useRuntime } from '../runtime';
import { paramText } from './skills';

/**
 * Vista "Insígnias" da tela de Skills, pelo esqueleto aprovado (docs/auditoria/2026-12-10-ui/prototipo-insignias): os
 * dois encaixes da skill em foco, as guardadas por família com a legenda do ▲, e a carta fixa (no celular em pé, uma
 * folha que sobe ao escolher). Cabe ou não, motivo, dependência, ganho e em que encaixe entra vêm do worker (F13).
 */

/** O que a carta mostra: uma guardada (`socket` null) ou a de um encaixe. */
type Sel = { id: string; socket: number | null };

export function InsigniaPanel({ view, owned, run, onChoose }: {
  view: SkillView; owned: readonly { id: string; count: number }[]; run: (cmd: Command) => Promise<boolean>;
  /** A guardada escolhida agora (null: nenhuma, ou a de um encaixe): a tela tira dela a prévia dos três números. */
  onChoose?: (id: string | null) => void;
}) {
  const { sfx } = useRuntime();
  const [sel, setSel] = useState<Sel | null>(null);
  const [pulse, setPulse] = useState<{ i: number; n: number } | null>(null);
  const items = sacolaDaSkill(view, owned);
  const option = (id: string) => view.insigniaOptions.find((o) => o.id === id);
  // a escolha some quando o snapshot muda por baixo (a guardada acabou, o encaixe trocou)
  const cur = sel && (sel.socket === null ? items.some((i) => i.id === sel.id) : view.insignias[sel.socket] === sel.id) ? sel : null;
  const chosen = cur && cur.socket === null ? cur.id : null;
  // a tela fica sabendo o que está escolhido agora (e que nada fica escolhido quando a vista sai): a prévia nunca envelhece
  useEffect(() => { onChoose?.(chosen); }, [chosen]);
  useEffect(() => () => onChoose?.(null), []);

  const choose = (s: Sel | null) => setSel(s);
  /** Fechar a folha devolve o foco ao medalhão escolhido (o botão some com ela). */
  const close = () => {
    const id = cur?.socket === null ? cur.id : null;
    choose(null);
    if (id) document.querySelector<HTMLElement>(`.ins-medalhao[data-ins="${id}"]`)?.focus();
  };
  const socket = async (id: string) => {
    const o = option(id);
    if (!o || !(await run({ type: 'setInsignia', skillId: view.id, index: o.index, insigniaId: id }))) return;
    sfx?.play('unlock');
    setPulse((x) => ({ i: o.index, n: (x?.n ?? 0) + 1 }));
    choose(null);
  };
  const unsocket = async (index: number) => {
    if (await run({ type: 'setInsignia', skillId: view.id, index, insigniaId: null })) choose(null);
  };

  return (
    <section class="ins-corpo" aria-label={t('ins.view', { skill: names.skill(view.id) })}>
      <section class="ins-painel ins-encaixes" aria-labelledby="h-ins-enc">
        <h3 id="h-ins-enc">{t('ins.socketsTitle')}</h3>
        <div class="ins-foco">
          {skillIcon(view.id) ? <img src={skillIcon(view.id)} alt="" {...dims(skillIcon(view.id))} /> : null}
          <div><b>{names.skill(view.id)}</b><small>{t(`skills.slot.${view.kind}`)}</small></div>
        </div>
        {view.use.aura ? <p class="ins-aura">{t('ins.auraSockets')}</p> : (
          <div class="ins-par">
            {view.insignias.map((g, i) => {
              const label = `${t('ins.socketN', { n: i + 1 })}: ${g ? names.ins(g) : t('skills.emptySocket')}`;
              const cls = `ins-encaixe${pulse?.i === i ? ` pulsa p${pulse.n % 2}` : ''}`;
              return g ? (
                <button key={i} type="button" class={`${cls} cheio`} aria-label={label} aria-pressed={cur?.socket === i} onClick={() => choose({ id: g, socket: i })}>
                  <img src={insigniaArt(g, 64) ?? insigniaGlyph(g)} alt="" {...dims(insigniaArt(g, 64) ?? insigniaGlyph(g))} />
                  <span class="rot">{names.ins(g)}</span>
                </button>
              ) : (
                <div key={i} class={`${cls} vazio`} role="img" aria-label={label}>
                  <span class="aro" aria-hidden="true" />
                  <span class="rot" aria-hidden="true">{t('skills.insigniaEmpty')}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section class="ins-painel ins-guardadas" aria-labelledby="h-ins-guard">
        <h3 id="h-ins-guard">{t('ins.storedTitle')}</h3>
        <LegendaSobe />
        <PrateleiraInsignias label={t('ins.storedTitle')} items={items} selected={cur && cur.socket === null ? cur.id : null}
          onSelect={(id) => choose({ id, socket: null })} onUse={(id) => void socket(id)} />
      </section>

      <section class={`ins-painel ins-carta${cur ? ' aberta' : ''}`} aria-live="polite" aria-label={t('ins.card')}>
        {cur ? <Carta view={view} sel={cur} count={items.find((i) => i.id === cur.id)?.count ?? 0} onSocket={() => void socket(cur.id)}
          onUnsocket={(i) => void unsocket(i)} onClose={close} /> : <p class="vazio-carta">{t('ins.card.empty')}</p>}
      </section>
    </section>
  );
}

/** A carta: nome e família, a descrição com os números, o motivo ou a dependência, a prévia e o botão com o nome da ação. */
function Carta({ view, sel, count, onSocket, onUnsocket, onClose }: {
  view: SkillView; sel: Sel; count: number; onSocket: () => void; onUnsocket: (i: number) => void; onClose: () => void;
}) {
  const rule = view.insigniaRules.find((r) => r.id === sel.id);
  if (!rule) return null;
  const o = sel.socket === null ? view.insigniaOptions.find((x) => x.id === sel.id) : undefined;
  const params = sel.socket !== null ? view.socketedParams[sel.id] ?? rule.params : o?.params ?? rule.params;
  const out = o ? view.insignias[o.index] : null;
  return (
    <>
      <div class={`ins-faixa fam-${rule.family}`}>
        <img src={insigniaArt(sel.id, 64) ?? insigniaGlyph(sel.id)} alt="" {...dims(insigniaArt(sel.id, 64) ?? insigniaGlyph(sel.id))} />
        <div>
          <h3 class="nome">{names.ins(sel.id)}</h3>
          <div class="fam">{t(`ins.family.${rule.family}`)} · {sel.socket !== null ? t('ins.card.socketed') : t('skl.stored', { n: count })}</div>
        </div>
      </div>
      <p class="ins-desc">{t(`ins.${sel.id}.desc`, paramText(params))}</p>
      {rule.reason && sel.socket === null ? <p class="ins-motivo">{t('ins.card.reason', { why: t(rule.reason) })}</p> : null}
      {!rule.reason && rule.need ? (
        <p class={`ins-precisa ${rule.need.warn ? 'falta' : 'ok'}`}>
          {rule.need.warn ? t(rule.need.warn) : t(`ins.needs.${rule.need.kind}`, { chance: Math.round(rule.need.chance * 100) })}
        </p>
      ) : null}
      {o ? <PreviaTres gain={o.gain} label={t('ins.previewLabel', { skill: names.skill(view.id) })} /> : null}
      <div class="ins-acoes">
        <span class="so-retrato"><Button onClick={onClose}>{t('act.close')}</Button></span>
        {sel.socket !== null ? <ActionButton onClick={() => onUnsocket(sel.socket ?? 0)}>{t('skills.unsocket')}</ActionButton>
          : o ? <ActionButton onClick={onSocket}>{out ? t('ins.replace', { old: names.ins(out) }) : t('ins.socketIn', { skill: names.skill(view.id) })}</ActionButton> : null}
      </div>
    </>
  );
}
