import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { GoalView, RoomPlanView, StateSnapshot } from '../bridge/snapshots';
import type { EventView } from '../sim/events/types';
import { fmt, names, pct, t } from '../i18n';
import barraUrl from '../assets/ui/barra.png';
import globoUrl from '../assets/ui/globo.png';
import chefeOrnamento from '../assets/ui/chefe-ornamento.png';
import chefePontaD from '../assets/ui/chefe-ponta-d.png';
import chefePontaE from '../assets/ui/chefe-ponta-e.png';
import pocao from '../assets/ui/pocao.png';
import retratoUrl from '../assets/ui/retrato.png';
import { chronicle, recentDrops, type ChronEntry } from './chronicle';
import { coinIcon, glyphIcon, itemIcon, menuIcon, routeIcon, skillIcon } from './icons';
import { MapReportCard, Objective, toastText } from './hud';
import { KEY_OF, openWindow, toggleWindow, type TabId } from './nav';
import { tabLabel } from './heroScreen';
import { portraitStyle } from './portrait';
import { prefs } from './prefs';
import { shortcutLabel } from './hotkeys';
import { itemTitle, roman } from './format';
import { useEscLayer } from './kit';
import { useAct, useRuntime } from './runtime';
import { canHover, touchKey } from './touch';

/**
 * HUD sobre o mundo em tela cheia (ver docs/ux-hud.md e o mockup art/raw/mockup2/v4.html):
 * cartão da heroína, chefe, coluna direita (trilha das salas e objetivo), Crônica, o bloco de baixo
 * (vida, barra de habilidades com poção e fúria, mana, XP) e o menu de janelas com as moedas no canto de baixo.
 * O topo fica limpo (sem logo nem faixa de menu: era o topo do Ashensfall). Só lê estado e frame; ações viram comandos.
 * Cada ritmo fica junto do que mede: tempo e abates na trilha, XP/h na barra de XP, ouro/h ao lado do ouro
 * (não há painel de estatísticas da sessão: era a peça mais parecida com o Ashensfall).
 */

/** Esquerda de cada espaço da barra de ferro (pixels da arte, 688×192). */
const SLOT_LEFT = [89, 181, 273, 365, 457, 549];

/** Ritmo por hora para mostrar ao lado do valor; nada enquanto o worker ainda não tem amostras. */
export function rateText(samples: number, perHour: number, key: 'hud.rate.xp' | 'hud.rate.gold'): string | null {
  return samples > 0 ? t(key, { v: fmt(perHour) }) : null;
}

export function clock(s: number): string {
  const v = Math.max(0, Math.floor(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
}

// ─────────────────────────────── passo guiado da primeira hora ───────────────────────────────

/**
 * Balão do passo guiado (docs/jornada-progressiva.md): o que fazer agora, com a tecla da janela (no toque, onde tocar). O ícone da janela
 * pulsa no menu e o alvo pulsa dentro dela (classe `guia-<passo>` na raiz). O worker decide o passo; aqui só desenha.
 */
/**
 * Quanto tempo o balão do guia fica inteiro sem o jogador seguir o passo. Depois ele encolhe para uma marca com o título
 * (o botão alvo segue pulsando no menu): "Bancada aberta" ficou de 10 a 35 min sobre a borda da arena, cobrindo monstros
 * perto da heroína, com o jogador sem abrir a Bancada. Só apresentação: o passo continua o mesmo, um por vez.
 */
export const GUIDE_IDLE_MS = 60_000;

export function GuideBubble({ state, tabs = [] }: { state: StateSnapshot; tabs?: readonly TabId[] }) {
  const act = useAct();
  const g = state.guide;
  const [recolhido, setRecolhido] = useState(false);
  const [espiando, setEspiando] = useState(false);
  const [prazo, setPrazo] = useState(0); // tocar na marca reabre o balão por mais um prazo
  // reaberto pela marca, o balão recebe o foco (a marca some; sem isso o foco do teclado cairia no começo da página)
  const caixa = useRef<HTMLElement | null>(null);
  const focar = useRef(false);
  useLayoutEffect(() => {
    if (!focar.current || !caixa.current) return;
    focar.current = false;
    caixa.current.focus();
  });
  useEffect(() => {
    setRecolhido(false);
    setEspiando(false);
    if (!g) return;
    const id = setTimeout(() => setRecolhido(true), GUIDE_IDLE_MS);
    return () => clearTimeout(id);
  }, [g?.id, prazo]);
  if (!g) return null;
  // A seta aponta o ícone da janela alvo na grade do menu (célula de 56 px + 4 de vão): 4 colunas na caixa larga e 5
  // na estreita (o CSS escolhe a variável). No arranjo baixo e em pé o balão fica sem seta (o botão alvo pulsa).
  const i = Math.max(0, tabs.indexOf(g.target));
  const seta = (cols: number) => `${(cols - 1 - (i % cols)) * 60 + 21}px`;
  const title = t(`onb.${g.id}.title`);
  if (recolhido && !espiando) {
    // A marca fica no mesmo canto do balão, sem a região "status" (encolher não é novidade para o leitor de tela).
    return (
      <section class="guia-balao recolhido">
        <button type="button" class="guia-marca" aria-expanded={false} aria-label={t('onb.reopen', { title })}
          onClick={() => { focar.current = true; setPrazo((n) => n + 1); }} onMouseEnter={() => { if (canHover()) setEspiando(true); }}>
          <span class="guia-brasa" aria-hidden="true" />{title}
        </button>
      </section>
    );
  }
  return (
    <section class="guia-balao" role="status" aria-live="polite" ref={caixa} tabIndex={-1} style={{ '--seta': seta(4), '--seta-estreito': seta(5) }}
      onMouseLeave={espiando ? () => setEspiando(false) : undefined}>
      <b>{title}</b>
      {/* no toque, sem tecla: o texto diz onde tocar (todo passo tem a variante `.touch`; skill game-ui) */}
      <p>{t(touchKey(`onb.${g.id}`, true), { key: shortcutLabel(g.target, prefs.value.singleKey) })}</p>
      {g.first ? <button type="button" class="guia-pular" onClick={() => void act({ type: 'skipOnboarding' })}>{t('onb.skip')}</button> : null}
    </section>
  );
}

// ─────────────────────────────── menu de janelas (canto inferior direito) ───────────────────────────────

/** Moedas (com o ouro por hora) sobre uma grade de botões de ícone com a tecla no canto, como no PoE e no Hero Siege. */
/**
 * Altura da caixa numa variável CSS do <html>, acompanhando o tamanho dela. Só medida da caixa, nenhuma regra de jogo: o
 * arranjo em pé desconta essas alturas (a faixa das salas e a barra de navegação).
 */
function useHeightVar(box: { current: HTMLElement | null }, name: string, on = true): void {
  useLayoutEffect(() => {
    const el = box.current;
    const root = document.documentElement.style;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const set = () => root.setProperty(name, `${Math.ceil(el.offsetHeight)}px`);
    // A variável muda a altura de outras caixas observadas (em pé, --direita-h dá a altura da arena). Escrita dentro da
    // entrega do observador, a arena mudava no mesmo ciclo e o navegador avisava "ResizeObserver loop completed"; no
    // quadro seguinte ela entra numa entrega nova (tests/browser/altura-coluna).
    let frame = 0;
    const ro = new ResizeObserver(() => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; set(); }); });
    ro.observe(el);
    set();
    return () => { ro.disconnect(); cancelAnimationFrame(frame); root.removeProperty(name); };
  }, [on]); // `on`: o grupo pode começar sem elemento (sem quadro ou sem heroína) e aparecer depois
}

export function MenuDock({ state, tabs, dots, counts = {} }: {
  state: StateSnapshot; tabs: readonly TabId[]; dots: Partial<Record<TabId, 'dot' | 'good' | 'warn'>>; counts?: Partial<Record<TabId, number>>;
}) {
  const open = openWindow.value;
  const single = prefs.value.singleKey;
  const w = state.wallet;
  const goldRate = rateText(state.telemetry.samples, state.telemetry.goldPerHour, 'hud.rate.gold');
  const box = useRef<HTMLElement | null>(null);
  // Em pé a barra de navegação tem uma ou duas fileiras: a barra de skills, os cartões e a arena descontam a altura dela.
  useHeightVar(box, '--nav-h');
  return (
    <section class="dock" ref={box}>
      <div class="moedas num">
        <span class={`m-ouro ${coinIcon('gold') ? 'com-icone' : ''}`} title={t('hud.gold')}><CoinIcon kind="gold" />{fmt(w.gold ?? 0)}{goldRate ? <small class="ritmo" title={t('hud.rate.goldTitle')}>{goldRate}</small> : null}</span>
        <span class={`m-cinza ${coinIcon('ash') ? 'com-icone' : ''}`} title={names.mat('ash')}><CoinIcon kind="ash" />{fmt(w.ash ?? 0)}</span>
        <span class={`m-lascas ${coinIcon('shard') ? 'com-icone' : ''}`} title={names.mat('shard')}><CoinIcon kind="shard" />{fmt(w.shard ?? 0)}</span>
      </div>
      <nav class="menu" aria-label={t('hud.windows')} data-abas={tabs.length} style={{ '--abas': String(tabs.length) }}>
        {tabs.map((id) => {
          const icon = menuIcon(id);
          return (
            <button key={id} type="button" aria-pressed={open === id} aria-label={tabLabel(id, counts[id] ?? 0)} title={`${t(`tab.${id}`)} (${shortcutLabel(id, single)})`}
              class={`${open === id ? 'ativo' : ''} ${state.guide?.target === id ? 'guia-alvo' : ''}`} onClick={() => toggleWindow(id)}>
              {icon ? <img src={icon} alt="" /> : <span class="menu-sigla">{t(`tab.${id}`).slice(0, 2)}</span>}
              {single ? <kbd>{KEY_OF[id]}</kbd> : null}
              {dots[id] ? <span class={`ponto ponto-${dots[id]}`} title={t(`hud.attention.${id}.${dots[id]}`)} /> : null}
              {counts[id] ? <span class="selo num" aria-hidden="true">{counts[id]}</span> : null}
            </button>
          );
        })}
      </nav>
    </section>
  );
}

/** Ícone da moeda na barra (a peça 1× do HUD); sem arte, fica o losango do CSS. */
function CoinIcon({ kind }: { kind: string }) {
  const src = coinIcon(kind);
  return src ? <img class="moeda-icone" src={src} alt="" /> : null;
}

export function HeroCard({ state }: { state: StateSnapshot }) {
  const { client } = useRuntime();
  const c = state.char;
  const buffs = client.hud.value?.hero.buffs ?? [];
  const ins = state.tree?.insignias ?? {};
  const box = useRef<HTMLElement | null>(null);
  // no arranjo baixo o menu fica logo abaixo do cartão (--heroi-h)
  useHeightVar(box, '--heroi-h', !!c);
  if (!c) return null;
  return (
    <section class="heroi" aria-label={c.name} ref={box}>
      <div class="heroi-retrato"><span class="retrato-img" style={portraitStyle(2)} /><img class="retrato-moldura" src={retratoUrl} alt="" /><span class="nivel num">{c.level}</span></div>
      <div>
        <div class="nome">{c.name}</div>
        <div class="classe">{t(`char.class.${c.classId}`)} · <b class="nivel-txt">{t('hud.level', { level: c.level })}</b></div>
        {/* Celular em pé: os globos não cabem, a vida vem aqui. */}
        <div class="heroi-vida" role="meter" aria-label={t('hud.life')} aria-valuemin={0} aria-valuemax={Math.round(client.hud.value?.hero.maxHp ?? 1)} aria-valuenow={Math.round(client.hud.value?.hero.hp ?? 0)}>
          <i style={{ width: `${Math.round(100 * Math.max(0, Math.min(1, (client.hud.value?.hero.hp ?? 0) / Math.max(1, client.hud.value?.hero.maxHp ?? 1))))}%` }} />
        </div>
        {state.stats ? (
          <div class="heroi-stats num">
            <span>{t('hud.dps')} <b>{fmt(state.stats.dps)}</b></span>
            <span title={t('hud.ehpHint')}>{t('hud.ehp')} <b>{fmt(state.stats.ehp.total)}</b></span>
          </div>
        ) : null}
        {buffs.length ? (
          <div class="efeitos">
            {buffs.map((b) => (
              // Constância (Insígnia de duração) na skill do efeito: marcas de tempo na barra.
              <span key={b.id} class={`efeito ${b.id.startsWith('shrine') ? 'efeito-brasa' : ''} ${slotted(ins, b.id, 'duration') ? 'efeito-constancia' : ''}`}>
                {t(`buff.${b.id}`)}<i style={{ width: `${Math.round(b.frac * 100)}%` }} />
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/**
 * Nome da área no alto, em destaque (antes pequeno e sem peso), com o nível. Ao entrar numa área nova, o nome aparece
 * grande no centro por alguns segundos, como nos ARPGs de referência.
 */
export function ZoneName({ zone, circle, level }: { zone: string; circle: number; level: number }) {
  const key = `${zone}:${circle}`;
  const prev = useRef(key);
  const [announce, setAnnounce] = useState<string | null>(null);
  useEffect(() => {
    if (prev.current === key) return;
    prev.current = key;
    setAnnounce(key);
    const id = setTimeout(() => setAnnounce(null), 3600);
    return () => clearTimeout(id);
  }, [key]);
  const name = `${names.zone(zone)}${circle > 0 ? `, ${t('maps.circle', { n: roman(circle) })}` : ''}`;
  return (
    <>
      <div class="nome-zona"><span>{name}</span><small>{t('hud.zoneLevel', { n: level })}</small></div>
      {announce ? (
        <div key={announce} class="zona-anuncio" role="status">
          <b>{name}</b>
          <small>{t('hud.zoneLevel', { n: level })}</small>
        </div>
      ) : null}
    </>
  );
}

/** Raro vivo na sala: barra dourada com o nome e os afixos (Veloz, Em chamas...), como a barra do chefe. */
export function RareBar({ rare }: { rare: { kind: string; mods: string[]; frac: number } }) {
  const name = t('hud.rareOf', { name: names.mon(rare.kind) });
  const mods = rare.mods.map((id) => t(`rmod.${id}`)).join(', ');
  return (
    <div class="raro-barra" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(rare.frac * 100)} aria-label={`${name}: ${mods}`}>
      <i style={{ width: `${(rare.frac * 100).toFixed(1)}%` }} />
      <span><b>{name}</b>{mods ? <small>{mods}</small> : null}</span>
    </div>
  );
}

/** Quando um reforço entra na sala: "Onda 2 de 3!" no alto por um instante. */
export function WaveBanner({ room, wave }: { room: number; wave: { n: number; of: number } }) {
  const key = `${room}:${wave.n}`;
  const prev = useRef(key);
  const [show, setShow] = useState<string | null>(null);
  useEffect(() => {
    if (prev.current === key) return;
    prev.current = key;
    if (wave.n <= 1) return;
    setShow(key);
    const id = setTimeout(() => setShow(null), 2200);
    return () => clearTimeout(id);
  }, [key, wave.n]);
  return show ? <div key={show} class="onda-anuncio" role="status">{t('hud.waveIn', { n: wave.n })} <small>{t('hud.trail.wave', { n: wave.n, of: wave.of })}</small></div> : null;
}

/**
 * Contagem da sala de enxame, como o quadro manda (crias mortas e o total; a UI não conta nada). O worker só manda o
 * enxame na sala dele, então achar o evento já é estar nela.
 */
export function swarmCount(events: readonly EventView[]): { n: number; of: number } | null {
  const e = events.find((x) => x.id === 'swarm');
  return e && typeof e.n === 'number' && typeof e.of === 'number' && e.of > 0 ? { n: e.n, of: e.of } : null;
}

/** Aviso antes da luta na sala de enxame: o total de crias que vem, uma vez, quando a sala abre. */
export function SwarmBanner({ room, swarm }: { room: number; swarm: { n: number; of: number } | null }) {
  const key = swarm ? `${room}` : '';
  // Só números (o quadro traz um objeto novo 10 vezes por segundo, e um efeito preso a ele cancelava o temporizador).
  const fresh = swarm !== null && swarm.n === 0;
  const of = swarm?.of ?? 0;
  const prev = useRef(key);
  const [show, setShow] = useState<number | null>(null);
  useEffect(() => {
    if (prev.current === key) return;
    prev.current = key;
    if (fresh) setShow(of);
  }, [key, fresh, of]);
  useEffect(() => {
    if (show === null) return;
    const id = setTimeout(() => setShow(null), 2600);
    return () => clearTimeout(id);
  }, [show]);
  return show !== null ? <div class="onda-anuncio enxame-anuncio" role="status">{t('hud.swarmIn')} <small>{t('hud.swarmTotal', { of: show })}</small></div> : null;
}

/** Topo central: zona e, quando há chefe, a barra com o nome dentro. */
export function ZoneBoss() {
  const { client } = useRuntime();
  const f = client.hud.value;
  const box = useRef<HTMLElement | null>(null);
  // os avisos ficam logo abaixo do nome da zona e da barra do chefe (--zona-h), longe da faixa da heroína
  useHeightVar(box, '--zona-h', !!f);
  if (!f) return null;
  const m = f.map;
  return (
    <section class="zona" ref={box}>
      <ZoneName zone={m.zone} circle={m.circle} level={m.level} />
      <WaveBanner room={m.room} wave={m.wave} />
      <SwarmBanner room={m.room} swarm={swarmCount(f.events)} />
      {!m.boss && m.rare ? <RareBar rare={m.rare} /> : null}
      {m.boss ? (
        <div class="chefe" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(m.boss.frac * 100)} aria-label={names.mon(m.boss.kind)}>
          <i style={{ width: `${(m.boss.frac * 100).toFixed(1)}%` }} />
          <span>{names.mon(m.boss.kind)} <small class="num">{Math.round(m.boss.frac * 100)}%</small></span>
          <img class="chefe-ornamento" src={chefeOrnamento} alt="" />
          <img class="chefe-ponta chefe-ponta-e" src={chefePontaE} alt="" />
          <img class="chefe-ponta chefe-ponta-d" src={chefePontaD} alt="" />
        </div>
      ) : null}
      {f.phase === 'dead' ? <div class="faixa-aviso perigo">{t('hud.dead')}</div> : null}
      {f.phase === 'done' ? <div class="faixa-aviso bom">{t('hud.done')}</div> : null}
    </section>
  );
}

// ─────────────────────────────── direita ───────────────────────────────

export function RightColumn({ state }: { state: StateSnapshot }) {
  const { client } = useRuntime();
  const m = client.hud.value?.map;
  const box = useRef<HTMLElement | null>(null);
  // Celular em pé: a arena vai até a faixa das salas (--arena-h no styles.css desconta a altura dela).
  useHeightVar(box, '--direita-h');
  return (
    <section class="direita" aria-label={t('hud.route')} ref={box}>
      {m ? <RoomTrail room={m.room} rooms={m.rooms} seconds={m.seconds} kills={m.kills} bossRoom={m.bossRoom} foes={m.foes} wave={m.wave} plan={m.plan}
        swarm={swarmCount(client.hud.value?.events ?? [])} goal={m.goal} /> : null}
      <div class="objetivo-hud"><Objective state={state} /></div>
      <MapReportCard state={state} />
    </section>
  );
}

/** Trilha das salas do mapa: as salas são fixas, então é um mapa em linha (não um minimapa livre). */
/**
 * Trilha das salas: uma coluna por sala, com o rótulo embaixo da própria sala (antes "Você está aqui" ficava sempre
 * no meio). Vencida leva ✓, a atual tem a marca da heroína, a última diz se é chefe ou saída, e embaixo vai quantos
 * inimigos faltam na sala atual.
 */
export function RoomTrail({ room, rooms, seconds, kills, bossRoom = true, foes, wave, plan = [], swarm = null, goal = null }: {
  room: number; rooms: number; seconds: number; kills: number; bossRoom?: boolean; foes?: { left: number; total: number }; wave?: { n: number; of: number };
  plan?: RoomPlanView[];
  /** Sala de enxame: crias mortas e o total (do quadro). */
  swarm?: { n: number; of: number } | null;
  /** Objetivo pequeno do mapa, dentro do cartão (solto embaixo dele, ficava em letra miúda sobre o chão da sala). */
  goal?: GoalView | null;
}) {
  const swarmIcon = routeIcon('swarm');
  const n = Math.max(1, rooms);
  const endKey = bossRoom ? 'hud.trail.boss' : 'hud.trail.exit';
  const bossIcon = glyphIcon('boss_room'); // versão de 20 px do crânio, para o losango (sem escala fracionada)
  // O que vem na próxima sala (como os raros e as mecânicas sempre visíveis no minimapa do PoE 2).
  const ahead = plan[room + 1];
  const aheadText = ahead ? contentsText(ahead) : '';
  // Na penúltima sala os dois rótulos não cabem lado a lado ("Você está aquiSaída"): fica o da última, o único que diz o
  // que vem no fim; a sala atual continua acesa, no título e no nome dela.
  const hereLabel = room !== n - 2;
  return (
    <section class="moldura trilha-caixa" aria-label={t('hud.trail', { room: room + 1, rooms: n })}>
      <span class="trilha-titulo">{t('hud.trail', { room: room + 1, rooms: n })}</span>
      <ol class="trilha">
        {Array.from({ length: n }, (_, i) => {
          const last = i === n - 1;
          const state = i < room ? 'feita' : i === room ? 'aqui' : 'vem';
          const label = state === 'feita' ? t('hud.trail.done') : state === 'aqui' ? t('hud.trail.here') : last ? t(endKey) : t('hud.trail.next');
          const cls = ['sala', state, last && bossRoom ? 'sala-chefe' : '', last && !bossRoom ? 'sala-saida' : ''].filter(Boolean).join(' ');
          return (
            <li key={i} class={`sala-col ${state}`} aria-label={t('hud.trail.room', { n: i + 1, state: label.toLowerCase() })} aria-current={state === 'aqui' ? 'step' : undefined}>
              {i > 0 ? <span class={`liga ${i <= room ? 'feita' : ''}`} aria-hidden="true" /> : null}
              <span class={cls} aria-hidden="true">
                {last && bossRoom && bossIcon ? <img src={bossIcon} alt="" /> : <b>{i + 1}</b>}
              </span>
              <RoomContents info={plan[i]} done={state === 'feita'} />
              {state === 'aqui' ? (hereLabel ? <small class="sala-rotulo aqui-rotulo">{t('hud.trail.here')}</small> : null) : last ? <small class="sala-rotulo">{t(endKey)}</small> : null}
            </li>
          );
        })}
      </ol>
      {swarm ? (
        <div class="trilha-inimigos trilha-crias" role="meter" aria-valuemin={0} aria-valuemax={swarm.of} aria-valuenow={swarm.n} aria-label={t('hud.trail.broodOf', { n: swarm.n, of: swarm.of })}>
          {swarmIcon ? <img src={swarmIcon} alt="" /> : null}
          <span class="num">{t('hud.trail.brood', { n: swarm.n, of: swarm.of })}</span>
          <i style={{ width: `${((swarm.n / swarm.of) * 100).toFixed(1)}%` }} />
        </div>
      ) : null}
      {foes && foes.total > 0 ? (
        <div class="trilha-inimigos" role="meter" aria-valuemin={0} aria-valuemax={foes.total} aria-valuenow={foes.left} aria-label={t('hud.trail.foes', { left: foes.left, total: foes.total })}>
          <span class="trilha-longo">{wave && wave.of > 1 ? `${t('hud.trail.wave', { n: wave.n, of: wave.of })} · ` : ''}{foes.left > 0 ? t('hud.trail.foes', { left: foes.left, total: foes.total }) : t('hud.trail.clear')}</span>
          {/* Celular em pé: a rota é uma linha só (Sala, losangos e este contador), então o texto curto. */}
          <span class="trilha-curto">{foes.left > 0 ? t('hud.trail.foesShort', { left: foes.left, total: foes.total }) : t('hud.trail.clearShort')}</span>
          <i style={{ width: `${((1 - foes.left / foes.total) * 100).toFixed(1)}%` }} />
        </div>
      ) : null}
      {goal ? <GoalLine goal={goal} /> : null}
      {aheadText ? <p class="trilha-proxima">{t('hud.trail.ahead', { list: aheadText })}</p> : null}
      <div class="trilha-ritmo num"><span>{t('hud.trail.time', { t: clock(seconds) })}</span><span>{t('hud.trail.kills', { n: fmt(kills) })}</span></div>
    </section>
  );
}

/**
 * Objetivo pequeno do mapa (proposta de salas, 3.4), dentro do cartão das salas: o que fazer e o prêmio sorteado ao
 * cumprir, com a chance de cada um à vista (contrato ético) num formato curto. O detalhe (para que é a barra, quantos
 * itens no baú, os materiais possíveis e as chances deles) fica na dica e para o leitor de tela.
 */
export function GoalLine({ goal }: { goal: GoalView }) {
  const p = (x: number) => Math.round(x * 100);
  const odds = goal.rewards.map((r) => (r.kind === 'bar'
    ? t('hud.goal.bar', { p: p(r.chance), have: goal.bar.have, need: goal.bar.need, mat: t(`mat.${goal.bar.kind}`) })
    : r.kind === 'chest' ? t('hud.goal.chest', { p: p(r.chance), n: goal.chestItems }) : t('hud.goal.material', { p: p(r.chance) }))).join(' · ');
  const short = goal.rewards.map((r) => (r.kind === 'bar'
    ? t('hud.goal.barShort', { p: p(r.chance), have: goal.bar.have, need: goal.bar.need })
    : r.kind === 'chest' ? t('hud.goal.chestShort', { p: p(r.chance) }) : t('hud.goal.material', { p: p(r.chance) }))).join(' · ');
  const mats = goal.materials.map((m) => `${m.amount} ${t(`mat.${m.kind}`)} ${p(m.chance)}%`).join(' · ');
  const detail = `${t('hud.goal.reward', { list: odds })}. ${t('hud.goal.materials', { list: mats })}`;
  return (
    <div class={`trilha-objetivo objetivo-mapa ${goal.done ? 'feito' : ''}`} title={detail}>
      <b>{goal.done ? t('hud.goal.done') : t('hud.goal', { goal: t(`goal.${goal.kind}`) })}</b>{' '}
      <span aria-hidden="true">{t('hud.goal.rewardShort', { list: short })}</span>
      <span class="so-leitor">{detail}</span>
    </div>
  );
}

/** Marcas do que há na sala: losango dourado do raro (com quantos) e os eventos com o desenho da arena. */
function RoomContents({ info, done }: { info: RoomPlanView | undefined; done: boolean }) {
  if (!info || (info.rares === 0 && info.events.length === 0)) return <span class="sala-conteudo vazio" aria-hidden="true" />;
  return (
    // role=img: um <span> sem papel não aceita aria-label (axe, aria-prohibited-attr); as marcas dentro são o desenho
    <span class={`sala-conteudo ${done ? 'feita' : ''}`} role="img" aria-label={contentsText(info)}>
      {info.rares > 0 ? <i class="sala-raro" title={rareText(info.rares)}>{info.rares > 1 ? <b>{info.rares}</b> : null}</i> : null}
      {info.events.map((id) => (routeIcon(id) ? <img key={id} src={routeIcon(id)} alt="" title={t(`event.${id}`)} /> : null))}
    </span>
  );
}

function rareText(n: number): string {
  return n === 1 ? t('hud.trail.rare1') : t('hud.trail.rare', { n });
}

/** "raro, Cofre Selado" — o conteúdo da sala em palavras (para a linha "a seguir" e para quem usa leitor de tela). */
function contentsText(info: RoomPlanView): string {
  const parts: string[] = [];
  if (info.boss) parts.push(t('hud.trail.boss'));
  if (info.rares > 0) parts.push(rareText(info.rares));
  for (const id of info.events) parts.push(t(`event.${id}`));
  return parts.join(', ');
}

// ─────────────────────────────── esquerda ───────────────────────────────

export function Chronicle() {
  const list = chronicle.value;
  const drops = recentDrops.value;
  return (
    <section class="cronica" aria-label={t('hud.chronicle')} aria-live="polite">
      <h2>{t('hud.chronicle')}</h2>
      {drops.length ? (
        <div class="drops" aria-label={t('hud.drops')}>
          {drops.map((d) => (
            <span key={d.id} class={`drop r-${d.rarity}`} title={names.base(d.base)}>
              {itemIcon(d.base) ? <img src={itemIcon(d.base)} alt={names.base(d.base)} /> : names.base(d.base)}
            </span>
          ))}
        </div>
      ) : null}
      {list.length ? (
        <ul>{list.map((e) => { const text = chronText(e); return <li key={e.id} class={`tom-${e.tone}`} title={text}><time class="num">{clock(e.at)}</time>{text}</li>; })}</ul>
      ) : <p class="vazio">{t('hud.chronicle.empty')}</p>}
    </section>
  );
}

export function chronText(e: ChronEntry): string {
  const p = e.params;
  switch (e.key) {
    case 'chron.drop': return t(e.key, { base: names.base(String(p.base)), rarity: t(`rarity.${p.rarity}`) });
    case 'chron.boss': return t(e.key, { boss: names.mon(String(p.kind)) });
    case 'chron.event.shrine': return t(e.key, { shrine: t(`buff.shrine_${p.kind}`) });
    default: return toastText(e.key, p);
  }
}

// ─────────────────────────────── bloco de baixo ───────────────────────────────

/** Ganho de uma troca em texto ("+14% DPS, −3% vida efetiva"), só com o que muda. */
function gainText(p: { dps: number; ehp: number }): string {
  const part = (v: number, key: string) => (Math.abs(v) >= 0.005 ? t(key, { v: pct(v).replace('-', '−') }) : null);
  return [part(p.dps, 'hud.upgrade.dps'), part(p.ehp, 'hud.upgrade.ehp')].filter(Boolean).join(', ');
}

/**
 * "Equipar melhorias": o número conta espaços que vão mudar; passar o mouse ou focar mostra o que entra em cada um. Esc
 * fecha a lista sem mexer o mouse nem o foco (WCAG 1.4.13) e deixa o foco no botão; ela abre de novo quando o mouse e o
 * foco saem e voltam (tests/browser/melhorias-esc).
 */
export function UpgradeButton({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const btn = useRef<HTMLButtonElement | null>(null);
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  const [shut, setShut] = useState(false);
  const has = state.upgradePlan.length > 0;
  useEscLayer(has && (hover || focused) && !shut, () => { setShut(true); btn.current?.focus(); });
  useEffect(() => { if (!hover && !focused) setShut(false); }, [hover, focused]);
  if (!has) return null;
  const byId = new Map(state.inventory.map((i) => [i.id, i]));
  return (
    <div class={`acoes ${shut ? 'fechada' : ''}`} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      {/* com a automação de equipar ligada ("a heroína joga sozinha") não é uma ação pendente: ela veste no fim do mapa;
          o botão fica discreto e o clique ainda veste agora (dito ao leitor de tela; na lista, a linha a mais a tirava da
          tela no arranjo baixo, tests/browser/layout) */}
      <button ref={btn} type="button" class={state.upgradesAuto ? 'melhorias auto' : 'melhorias'} aria-describedby="melhorias-lista"
        onClick={() => void act({ type: 'equipUpgrades' })} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
        {t(state.upgradesAuto ? 'hud.upgradesAuto' : 'hud.equipUpgrades')}<b class="num">{state.upgrades}</b>
        {state.upgradesAuto ? <span class="so-leitor">{t('hud.upgradesAuto.now')}</span> : null}
      </button>
      {/* a dica é um div: role=tooltip não cabe num <ul> (axe, achado da F10c); a lista vai dentro */}
      <div id="melhorias-lista" class="melhorias-lista" role="tooltip">
        <ul>
        {state.upgradePlan.map((p) => {
          const it = byId.get(p.itemId);
          return (
            <li key={p.slot}>
              <span class="m-slot">{t(`slot.${p.slot}`)}</span>
              <span class={`m-nome rarity-${it?.rarity ?? 0}`}>{it ? itemTitle(it) : ''}</span>
              <span class="m-ganho">{gainText(p)}</span>
            </li>
          );
        })}
        </ul>
      </div>
    </div>
  );
}

function Globe({ value, max, label, kind }: { value: number; max: number; label: string; kind: 'vida' | 'mana' | 'furia' }) {
  const frac = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <div class={`globo g-${kind}`} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={Math.round(max)} aria-valuenow={Math.round(value)}>
      <div class="liquido"><i style={{ height: `${(frac * 100).toFixed(1)}%` }} /></div>
      <img src={globoUrl} alt="" />
      <div class="valor num">{fmt(value)}</div>
      <div class="nome-g">{label}</div>
    </div>
  );
}

export function BottomBlock({ state }: { state: StateSnapshot }) {
  const { client } = useRuntime();
  const f = client.hud.value;
  const c = state.char;
  if (!c) return null;
  const h = f?.hero;
  const loadout = state.tree?.loadout ?? [null, null, null, null];
  const ins = state.tree?.insignias ?? {};
  const xpFrac = c.xpNext > 0 ? Math.min(1, c.xp / c.xpNext) : 0;
  const xpRate = rateText(state.telemetry.samples, state.telemetry.xpPerHour, 'hud.rate.xp');
  // O globo da direita é a Fúria (identidade do Guerreiro, ux-hud.md); a mana, que as skills gastam, é a barra fina.
  const manaFrac = h && h.maxMana > 0 ? Math.min(1, h.mana / h.maxMana) : 0;
  return (
    <section class="bloco" aria-label={t('tab.skills')}>
      <UpgradeButton state={state} />
      <Globe kind="vida" value={h?.hp ?? 0} max={h?.maxHp ?? 1} label={t('hud.life')} />
      <img class="ferro" src={barraUrl} alt="" />
      {loadout.map((sid, i) => {
        const cd = f?.cds[i] ?? 0;
        const sec = f?.cdSec[i] ?? 0;
        const block = f?.block[i] ?? null;
        const icon = sid ? skillIcon(sid) : undefined;
        // Recarga: relógio que gira (fração do worker) e os segundos em cima; sem mana ou sem Fúria, o ícone apaga
        // com a cor do que falta; pronta, a borda acende (e pisca uma vez quando volta).
        const slotState = !sid ? '' : block === 'mana' ? 'sem-mana' : block === 'fury' ? 'sem-furia' : block === 'cd' ? 'recarregando' : 'pronta';
        // Ritmo (Insígnia de recarga) encaixado: a volta da recarga pisca duas vezes na cor da Insígnia.
        const rhythm = sid && slotted(ins, sid, 'quick_cd') ? ' ritmo' : '';
        return (
          <Slot key={i} left={SLOT_LEFT[i] ?? 0} keyLabel={String(i + 1)} title={sid ? names.skill(sid) : t(`skills.slot.${state.tree?.slotKinds[i] ?? 'main'}`)}
            active={!!sid && h?.cast === sid} state={slotState + rhythm}>
            {icon ? <img src={icon} alt="" /> : sid ? <span class="hab-sigla">{names.skill(sid).slice(0, 2)}</span> : null}
            {cd > 0 ? <span class="recarga" style={`--cd:${(cd * 360).toFixed(0)}deg`} /> : null}
            {sec > 0 ? <span class="recarga-seg num" aria-label={t('hud.cooldown', { s: sec })}>{sec >= 10 ? Math.ceil(sec) : sec.toFixed(1).replace('.', ',')}</span> : null}
            {block === 'mana' || block === 'fury' ? <span class="falta">{t(block === 'mana' ? 'hud.noMana' : 'hud.noFury')}</span> : null}
          </Slot>
        );
      })}
      <Slot left={SLOT_LEFT[4] ?? 0} keyLabel="Q" title={t('hud.potions')}>
        {(h?.potions ?? 0) > 0 ? <img src={pocao} alt="" /> : null}
        <span class="qtd num">{h?.potions ?? 0}</span>
      </Slot>
      <div class="furia mana-barra" role="meter" aria-label={t('hud.manaOf', { cur: Math.round(h?.mana ?? 0), max: Math.round(h?.maxMana ?? 1) })}
        aria-valuemin={0} aria-valuemax={Math.round(h?.maxMana ?? 1)} aria-valuenow={Math.round(h?.mana ?? 0)}
        title={t('hud.manaOf', { cur: Math.round(h?.mana ?? 0), max: Math.round(h?.maxMana ?? 1) })}><i style={{ width: `${(manaFrac * 100).toFixed(1)}%` }} /></div>
      <div class="xp" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(xpFrac * 100)} aria-label={t('hud.levelPct', { level: c.level, pct: Math.floor(xpFrac * 100) })}>
        <i style={{ width: `${(xpFrac * 100).toFixed(1)}%` }} />
        <span class="num">{t('hud.levelPct', { level: c.level, pct: Math.floor(xpFrac * 100) })}{xpRate ? ` · ${xpRate}` : ''}</span>
      </div>
      <Globe kind="furia" value={h?.fury ?? 0} max={h?.furyMax ?? 100} label={t('hud.fury')} />
    </section>
  );
}

/** A skill tem a Insígnia `id` encaixada (lido do snapshot da árvore; a UI só mostra). */
export function slotted(ins: Record<string, readonly (string | null)[]>, skill: string, id: string): boolean {
  return ins[skill]?.includes(id) ?? false;
}

function Slot(p: { left: number; keyLabel: string; title: string; active?: boolean; state?: string; children?: ComponentChildren }) {
  return (
    <div class={`hab ${p.active ? 'hab-ativo' : ''} ${p.state ?? ''}`} style={{ left: `${p.left}px` }} title={p.title}>
      <kbd>{p.keyLabel}</kbd>
      {p.children}
    </div>
  );
}
