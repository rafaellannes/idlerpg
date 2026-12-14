import { useEffect, useRef, useState } from 'preact/hooks';
import type { StateSnapshot } from '../bridge/snapshots';
import { t } from '../i18n';
import { Button, Toggle, useEscLayer } from './kit';
import { dims, menuIcon } from './icons';
import { openWindow } from './nav';
import { portraitStyle } from './portrait';
import { useAct } from './runtime';

/**
 * "Como você quer jogar?" e o lembrete do modo (esqueleto aprovado: docs/esqueletos/aviso-modo-de-jogo.html; proposta em
 * docs/propostas/aviso-modo-de-jogo.md). Fica na pilha de avisos, no alto e no meio (em pé, embaixo da arena), nunca no
 * centro da arena. Quem decide o que liga e quando o lembrete aparece é o worker (`playStyle` no snapshot); aqui só os
 * comandos `playStyle` e `playStyleNotice`.
 */
export function PlayStyleNotice({ state }: { state: StateSnapshot }) {
  const p = state.playStyle;
  if (p.ask) return <PlayStyleAsk name={state.char?.name ?? ''} />;
  if (p.reminder) return <PlayStyleReminder state={state} />;
  return null;
}

const MODES = ['auto', 'manual'] as const;

function PlayStyleAsk({ name }: { name: string }) {
  const act = useAct();
  const first = useRef<HTMLButtonElement>(null);
  const second = useRef<HTMLButtonElement>(null);
  const later = () => void act({ type: 'playStyle', mode: 'undecided' });
  // o foco vai para a primeira opção (sem rolar a página); Esc = "Decidir depois" (na pilha do Esc do kit)
  useEffect(() => { first.current?.focus({ preventScroll: true }); }, []);
  useEscLayer(true, later);
  // setas trocam de opção (1–4 e Q são as teclas das skills, por isso nada de atalho de número)
  const arrows = (e: KeyboardEvent) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    (document.activeElement === first.current ? second : first).current?.focus();
  };
  return (
    <section class="modo-jogo" role="dialog" aria-modal="false" aria-labelledby="mj-titulo" aria-describedby="mj-sub">
      <div class="mj-topo"><span class="mj-gema" aria-hidden="true" /><h2 id="mj-titulo">{t('mode.ask.title')}</h2></div>
      <p class="mj-sub" id="mj-sub">{t('mode.ask.sub', { name })}</p>
      <div class="mj-opcoes" role="group" aria-labelledby="mj-titulo">
        {MODES.map((mode, i) => (
          <button key={mode} ref={i === 0 ? first : second} type="button" class={`mj-opcao mj-${mode}`} onKeyDown={arrows}
            onClick={() => void act({ type: 'playStyle', mode })}>
            <span class="mj-icone" aria-hidden="true">
              {mode === 'auto' ? <span class="mj-rosto" style={portraitStyle(1)} /> : ['inventory', 'character'].map((id) => {
                const src = menuIcon(id);
                return src ? <img key={id} src={src} alt="" {...dims(src)} /> : null;
              })}
            </span>
            <span class="mj-texto"><b>{t(`mode.${mode}`)}</b><span>{t(`mode.${mode}.desc`)}</span></span>
          </button>
        ))}
      </div>
      <div class="mj-pe">
        <span>{t('mode.change')} <b>{t('mode.where')}</b>.</span>
        <button type="button" class="mj-depois" onClick={later}>{t('mode.later')}</button>
      </div>
    </section>
  );
}

function PlayStyleReminder({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const p = state.playStyle;
  // a chave da plaqueta é o pedido a mandar junto com "Entendi" ou "Abrir Opções" (não muda nada antes)
  const [never, setNever] = useState(false);
  const which = p.mode === 'undecided' ? 'undecided' : p.current;
  const close = (open: boolean) => {
    void act({ type: 'playStyleNotice', never, dismiss: true });
    if (open) openWindow.value = 'settings';
  };
  return (
    <section class="modo-lembrete" role="status" aria-labelledby="ml-texto">
      <span class="mj-gema" aria-hidden="true" />
      <p id="ml-texto"><b>{t('mode.reminder.label')}</b> {t(`mode.reminder.${which}`, { on: p.on, total: p.total })}.<br />{t('mode.reminder.where')}</p>
      <div class="ml-acoes">
        <Button small onClick={() => close(true)}>{t('mode.reminder.open')}</Button>
        <Button small onClick={() => close(false)}>{t('mode.reminder.ok')}</Button>
      </div>
      <div class="ml-nunca"><Toggle label={t('mode.reminder.never')} checked={never} onChange={setNever} /></div>
    </section>
  );
}
