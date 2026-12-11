/**
 * Abertura e escolha do herói (F8), no desenho do esqueleto que o usuário aprovou
 * (docs/auditoria/2026-12-10-ui/prototipo-abertura): o pátio em ruínas à noite em escala inteira, o letreiro, a heroína
 * de pé com o nome numa placa gravada aos pés e a coluna "Heróis da Era" na moldura das janelas. Jogar acende a marca da
 * Era atrás da heroína e a tela escurece; criar escreve o nome na placa.
 *
 * Carregada sob demanda pelo App. A cena é decorativa (aria-hidden); o leitor de tela e o teclado andam pelo título, a
 * placa e a coluna, nessa ordem. A tela não muda o estado do jogo sozinha: escolher, criar e excluir vão ao worker.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { CharSummary, StateSnapshot } from '../bridge/snapshots';
import { t } from '../i18n';
import logoUrl from '../assets/abertura/abertura-logo.png';
import caveiraUrl from '../assets/ui/caveira.png';
import { roman } from './format';
import { GLYPH_ICON, LOCK_ICON, menuIcon, skillIcon } from './icons';
import { Button, Campo, Modal, Toggle, useEscLayer } from './kit';
import { closeWindow, toggleWindow } from './nav';
import { prefs } from './prefs';
import { useAct, useRuntime } from './runtime';
import { closeTitle, openTitle } from './title';
import { openingLayout } from './openingLayout';
import { OpeningScene } from './openingScene';
import './opening.css';

const NAME_MAX = 24;
/** Classes das próximas Eras, trancadas na criação (decisão do usuário: aparecem como "em breve"). */
export const FUTURE_CLASSES = ['hunter', 'mage', 'necromancer'] as const;
/** As quatro skills da carta da classe (as do esqueleto aprovado): o golpe do começo, duas de área e o grito. */
export const CLASS_SHOWCASE: Readonly<Record<string, readonly string[]>> = { warrior: ['cleave', 'whirlwind', 'warcry', 'seismic'] };
/** Entrada no jogo: a marca acende (1,1 s), fica acesa e a tela escurece (0,9 s a partir de 1,5 s, em opening.css). */
export const ENTER_MS = 2400;
/** Com movimento reduzido: a marca já acesa e a frase por um instante. */
const ENTER_STILL_MS = 900;

interface Viewport { w: number; h: number; dpr: number }

function readViewport(): Viewport {
  return { w: innerWidth, h: innerHeight, dpr: globalThis.devicePixelRatio || 1 };
}

/** Tamanho da janela e devicePixelRatio; refeitos ao mudar o tamanho da janela ou o zoom. */
function useViewport(): Viewport {
  const [vp, setVp] = useState(readViewport);
  useEffect(() => {
    let lastW = innerWidth;
    const update = () => {
      // Teclado virtual (Android encolhe a altura da janela): digitando na placa com a mesma largura, o arranjo fica como
      // está, senão a tela mudaria de arranjo no meio da digitação.
      const typing = document.activeElement instanceof HTMLInputElement && !!document.activeElement.closest('.abertura');
      if (typing && innerWidth === lastW) return;
      lastW = innerWidth;
      setVp(readViewport());
    };
    addEventListener('resize', update);
    let mq: MediaQueryList | null = null;
    const watchDpr = () => {
      mq?.removeEventListener('change', onDpr);
      mq = typeof matchMedia === 'function' ? matchMedia(`(resolution: ${globalThis.devicePixelRatio || 1}dppx)`) : null;
      mq?.addEventListener('change', onDpr);
    };
    const onDpr = () => { update(); watchDpr(); };
    watchDpr();
    return () => { removeEventListener('resize', update); mq?.removeEventListener('change', onDpr); };
  }, []);
  return vp;
}

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** "Salão da Geada · Círculo II" (Círculo 0 é a campanha). */
export function whereText(h: Pick<CharSummary, 'zone' | 'circle'>): string {
  return `${t(`zone.${h.zone}`)} · ${h.circle > 0 ? t('maps.circle', { n: roman(h.circle) }) : t('opening.campaign')}`;
}

/** A frase da entrada: "Isolda volta ao Salão da Geada, no Círculo II." */
export function backText(h: Pick<CharSummary, 'name' | 'zone' | 'circle'>): string {
  const circle = h.circle > 0 ? t('opening.backCircle', { n: roman(h.circle) }) : '';
  return t(`opening.back.${h.zone}`, { name: h.name, circle });
}

interface Entering { phrase: string; name: string; classId: string; level: number }

export function Opening({ state }: { state: StateSnapshot }) {
  const { client, sfx } = useRuntime();
  const act = useAct();
  const vp = useViewport();
  const animate = !client.testMode && !prefersReducedMotion();
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const scene = useRef<OpeningScene | null>(null);

  const heroes = state.characters;
  const [mode, setMode] = useState<'lista' | 'criar'>(heroes.length ? 'lista' : 'criar');
  const [sel, setSel] = useState<string | null>(null);
  const [entering, setEntering] = useState<Entering | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [name, setName] = useState('');
  const [skip, setSkip] = useState(false);
  const [busy, setBusy] = useState(false);
  const focusRow = useRef(false);
  const corpo = useRef<HTMLDivElement | null>(null);
  // Em tela muito baixa a criação rola: um sinal embaixo diz que há mais, e some no fim.
  const [more, setMore] = useState(false);
  const timer = useRef(0);

  // Sem herói, só a criação; o escolhido cai no ativo quando o escolhido some (excluído).
  const view = heroes.length ? mode : 'criar';
  const chosen = heroes.find((h) => h.id === sel) ?? heroes.find((h) => h.active) ?? heroes[0] ?? null;
  const creating = view === 'criar' && !entering;
  const skipShown = creating && state.canSkipCampaign;
  const layout = useMemo(() => openingLayout(vp.w, vp.h, vp.dpr, creating, skipShown), [vp, creating, skipShown]);
  const layoutNow = useRef(layout);
  layoutNow.current = layout;
  const portrait = layout.mode === 'retrato';

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let alive = true;
    OpeningScene.create(el, { animate, reduce: prefs.value.reduceFx })
      .then((s) => {
        if (!alive) { s?.destroy(); return; }
        scene.current = s;
        s?.setLayout(layoutNow.current);
        s?.start();
      })
      // Sem a cena (imagem que não carregou, navegador sem canvas) a tela continua usável: só fica o escuro.
      .catch(() => undefined);
    return () => { alive = false; scene.current?.destroy(); scene.current = null; clearTimeout(timer.current); };
  }, []);
  useEffect(() => { scene.current?.setLayout(layout); }, [layout]);

  useEffect(() => {
    const el = corpo.current;
    if (!el) { setMore(false); return; }
    const check = () => setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 2);
    check();
    el.addEventListener('scroll', check, { passive: true });
    // o conteúdo muda de altura sem a caixa mudar (fontes e ícones chegando): observa os filhos também
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(check) : null;
    if (ro) { ro.observe(el); for (const c of Array.from(el.children)) ro.observe(c); }
    return () => { el.removeEventListener('scroll', check); ro?.disconnect(); };
  }, [view, layout]);

  // Voltar à lista devolve o foco ao herói escolhido.
  useEffect(() => {
    if (view !== 'lista' || !focusRow.current) return;
    focusRow.current = false;
    document.querySelector<HTMLElement>('.ab-heroi[aria-pressed="true"]')?.focus();
  }, [view]);

  // A confirmação de excluir abre com o foco em "Manter" e, ao fechar, devolve o foco a quem abriu (ou ao herói escolhido).
  useEffect(() => {
    if (!deleting) return;
    const back = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.querySelector<HTMLElement>('.ab-excluir-modal .btn-primary')?.focus();
    return () => {
      if (back?.isConnected && !back.matches(':disabled')) back.focus();
      else document.querySelector<HTMLElement>('.ab-heroi[aria-pressed="true"], .abertura .campo input')?.focus();
    };
  }, [deleting]);

  const toList = () => { focusRow.current = true; setMode('lista'); setName(''); setSkip(false); };
  useEscLayer(view === 'criar' && heroes.length > 0 && !entering, toList);

  const enter = (e: Entering) => {
    closeWindow();
    setEntering(e);
    scene.current?.ignite();
    sfx?.play('unlock');
    timer.current = window.setTimeout(closeTitle, animate ? ENTER_MS : client.testMode ? 0 : ENTER_STILL_MS);
  };

  const choose = (h: CharSummary) => {
    if (h.id === chosen?.id) return;
    setSel(h.id);
    scene.current?.stoke();
    sfx?.play('click');
  };

  const play = async () => {
    if (!chosen || entering || busy) return;
    openTitle(); // a tela fica até a marca acender, mesmo que o herói ativo mude agora
    if (!chosen.active) {
      setBusy(true); // clique duplo: um selectChar só (cada um reinicia o mapa do herói)
      const r = await act({ type: 'selectChar', id: chosen.id });
      setBusy(false);
      if (!r.ok) return;
    }
    enter({ phrase: backText(chosen), name: chosen.name, classId: chosen.classId, level: chosen.level });
  };

  const create = async () => {
    const n = name.trim();
    if (!n || busy || entering) return;
    setBusy(true);
    openTitle(); // na primeira vez, sem isto o jogo entraria assim que o herói existisse, sem a marca
    const r = await act({ type: 'createChar', name: n, skipCampaign: skip && state.canSkipCampaign });
    if (!r.ok) { setBusy(false); return; }
    // A lista já com o herói novo (o ativo, aceso) enquanto a marca acende.
    setSel(null);
    setMode('lista');
    setBusy(false);
    enter({ phrase: t('opening.awakens', { name: n }), name: n, classId: 'warrior', level: 1 });
  };

  const remove = async () => {
    const h = chosen;
    setDeleting(false);
    if (!h) return;
    const r = await act({ type: 'deleteChar', id: h.id });
    if (r.ok) setSel(null);
  };

  const px = (n: number) => `${n}px`;
  const plateShown = entering ?? (view === 'lista' && chosen ? { name: chosen.name, classId: chosen.classId, level: chosen.level } : null);
  const opcoes = (
    <Button cls="ab-opcoes" title={t('tab.settings')} onClick={() => toggleWindow('settings')}>
      <img src={menuIcon('settings')} alt={t('tab.settings')} width={35} height={36} />
    </Button>
  );
  const free = state.maxCharacters - heroes.length;
  const ui = layout.ui;

  return (
    <main class={`abertura ab-${layout.mode}${creating ? ' ab-criando' : ''}`}>
      <canvas ref={canvas} class="ab-cena" aria-hidden="true" />
      <h1 class="ab-titulo" style={{ left: px(layout.logo.left), top: px(layout.logo.top), width: px(layout.logo.width) }}>
        <img src={logoUrl} alt={t('game.title')} width={layout.logo.width} height={layout.logo.height}
          style={{ width: px(layout.logo.width), height: px(layout.logo.height) }} />
        {layout.logo.sub ? <span class="ab-sub">{t('game.subtitle')}</span> : null}
      </h1>

      <div class="ab-placa" style={{ left: px(layout.plate.cx), top: px(layout.plate.top), width: px(layout.plate.width), height: px(layout.plate.height) }}>
        {creating ? (
          <>
            <Campo label={t('opening.nameLabel')} placeholder={t('opening.nameLabel')} value={name} maxLength={NAME_MAX}
              onInput={setName} onEnter={() => void create()} autoFocus={!portrait} />
            <span class="ab-placa-linha">{plateLine('warrior', 1)}</span>
          </>
        ) : plateShown ? (
          <>
            <b key={plateShown.name}>{plateShown.name}</b>
            <span class="ab-placa-linha">{plateLine(plateShown.classId, plateShown.level)}</span>
          </>
        ) : null}
      </div>

      {/* a abertura é o main; a coluna não é outro ponto de referência (o section dentro já tem o nome do título) */}
      <div class="ab-coluna" inert={!!entering}
        style={{ left: px(ui.left), width: px(ui.width), bottom: px(ui.bottom), maxHeight: px(ui.maxHeight), ...(ui.top !== undefined ? { top: px(ui.top) } : {}) }}>
        {view === 'lista' ? (
          <section class="ab-modo" aria-labelledby="ab-lista-titulo">
            <header class="ab-cab">
              <h2 id="ab-lista-titulo">{t('char.select')}</h2>
              <span class="ab-vagas-era">{t('opening.slots', { n: heroes.length, max: state.maxCharacters })}</span>
              {opcoes}
            </header>
            <ul class="ab-herois">
              {heroes.map((h) => (
                <li key={h.id}>
                  <Button cls="ab-heroi" pressed={h.id === chosen?.id} onClick={() => choose(h)}>
                    <span class="ab-rosto" aria-hidden="true" />
                    <span class="ab-info">
                      <b>{h.name}</b>
                      <span class="ab-classe-linha">{t(`char.class.${h.classId}`)}</span>
                      <span class="ab-onde">{whereText(h)}</span>
                    </span>
                    <span class="ab-nv"><span class="so-leitor">{t('char.level', { n: h.level })}</span><span aria-hidden="true">{h.level}</span></span>
                  </Button>
                </li>
              ))}
              {free > 0 ? (
                <li>
                  <Button cls="ab-novo" onClick={() => setMode('criar')}>
                    <span class="ab-mais" aria-hidden="true">+</span>
                    <span><b>{t('char.new')}</b><span class="ab-novo-vagas">{t(free === 1 ? 'opening.freeOne' : 'opening.freeMany', { n: free })}</span></span>
                  </Button>
                </li>
              ) : null}
            </ul>
            <div class="ab-rodape">
              <Button danger cls="ab-excluir" disabled={!chosen} title={t('opening.deleteHint')} onClick={() => setDeleting(true)}>
                <img src={caveiraUrl} alt="" width={18} height={18} />{t('char.delete')}
              </Button>
              <Button primary cls="ab-jogar" disabled={!chosen || busy} onClick={() => void play()}>{t('char.play')}</Button>
            </div>
          </section>
        ) : (
          <section class="ab-modo" aria-labelledby="ab-criar-titulo">
            <header class="ab-cab">
              <h2 id="ab-criar-titulo">{heroes.length ? t('char.new') : t('opening.firstTitle')}</h2>
              {opcoes}
            </header>
            <div class={`ab-corpo${more ? ' ab-ha-mais' : ''}`} ref={corpo}>
              <p class="ab-rotulo" id="ab-classe-rotulo">{t('opening.class')}</p>
              <div class="ab-classes" role="group" aria-labelledby="ab-classe-rotulo">
                <Button cls="ab-classe" pressed>
                  <img src={GLYPH_ICON.fury} alt="" width={22} height={28} />{t('char.class.warrior')}
                </Button>
                {FUTURE_CLASSES.map((c) => (
                  <Button key={c} cls="ab-classe" disabled title={t('opening.soonTitle', { cls: t(`char.class.${c}`) })}>
                    <img class="ab-cadeado" src={LOCK_ICON} alt="" width={32} height={32} />
                    <span class="ab-classe-nome">{t(`char.class.${c}`)}</span>
                    <small>{t('opening.soon')}</small>
                  </Button>
                ))}
              </div>
              <p class="ab-breve">{t('opening.soonLine')}</p>
              <div class="ab-carta">
                <h3>{t('char.class.warrior')}</h3>
                <p class="ab-assin"><img src={GLYPH_ICON.fury} alt="" width={22} height={28} />{t('opening.sig.warrior')}</p>
                {/* em pé, a carta compacta: descrição curta (2 linhas) e as skills só com o ícone (o nome no alt e no title) */}
                <p class="ab-desc">{t(portrait ? 'opening.descShort.warrior' : 'opening.desc.warrior')}</p>
                <ul class="ab-skills">
                  {(CLASS_SHOWCASE.warrior ?? []).map((id) => (
                    <li key={id}>
                      <img src={skillIcon(id)} alt={portrait ? t(`skill.${id}`) : ''} title={t(`skill.${id}`)} width={48} height={48} />
                      <span class="ab-skill-nome">{t(`skill.${id}`)}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {state.canSkipCampaign ? <Toggle label={t('opening.skip')} hint={t('opening.skipHint')} checked={skip} onChange={setSkip} /> : null}
            </div>
            {more ? <p class="ab-mais-sinal" aria-hidden="true">{t('opening.more')}</p> : null}
            <div class="ab-rodape">
              {heroes.length ? <Button onClick={toList}>{t('opening.back')}</Button> : null}
              <Button primary cls="ab-jogar" disabled={!name.trim() || busy} onClick={() => void create()}>{t('opening.create')}</Button>
            </div>
          </section>
        )}
      </div>

      {deleting && chosen ? (
        <div class="ab-excluir-modal">
          <Modal title={t('opening.deleteTitle')} onClose={() => setDeleting(false)} actions={<>
            <Button primary onClick={() => setDeleting(false)}>{t('opening.keep')}</Button>
            <Button danger onClick={() => void remove()}>{t('opening.deleteForever')}</Button>
          </>}>
            <p>{t('opening.deleteText', { name: chosen.name, n: chosen.level })}</p>
          </Modal>
        </div>
      ) : null}

      {entering ? <div class={`ab-entrada${animate ? '' : ' ab-parada'}`} role="status"><p>{entering.phrase}</p></div> : null}
    </main>
  );
}

function plateLine(classId: string, level: number): string {
  return `${t(`char.class.${classId}`)} · ${t('char.level', { n: level })}`;
}
