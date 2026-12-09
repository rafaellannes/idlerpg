import { Fragment, type ComponentChildren } from 'preact';
import type { StateSnapshot } from '../bridge/snapshots';
import { fmt, names, t } from '../i18n';
import barraUrl from '../assets/ui/barra.png';
import globoUrl from '../assets/ui/globo.png';
import chefeOrnamento from '../assets/ui/chefe-ornamento.png';
import chefePontaD from '../assets/ui/chefe-ponta-d.png';
import chefePontaE from '../assets/ui/chefe-ponta-e.png';
import pocao from '../assets/ui/pocao.png';
import retratoUrl from '../assets/ui/retrato.png';
import { chronicle, recentDrops, type ChronEntry } from './chronicle';
import { itemIcon, menuIcon, skillIcon } from './icons';
import { MapReportCard, Objective } from './hud';
import { KEY_OF, closeWindow, openWindow, toggleWindow, type TabId } from './nav';
import { portraitStyle } from './portrait';
import { useAct, useRuntime } from './runtime';
import { touchKey } from './touch';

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
 * Balão do passo guiado (docs/jornada-progressiva.md): o que fazer agora, com a tecla da janela. O ícone da janela
 * pulsa no menu e o alvo pulsa dentro dela (classe `guia-<passo>` na raiz). O worker decide o passo; aqui só desenha.
 */
export function GuideBubble({ state, tabs = [] }: { state: StateSnapshot; tabs?: readonly TabId[] }) {
  const act = useAct();
  const g = state.guide;
  if (!g) return null;
  // A seta aponta o ícone da janela alvo na grade 4×N do menu (célula de 56 px + 4 de vão).
  const col = Math.max(0, tabs.indexOf(g.target)) % 4;
  return (
    <section class="guia-balao" role="status" aria-live="polite" style={{ '--seta': `${(3 - col) * 60 + 21}px` }}>
      <b>{t(`onb.${g.id}.title`)}</b>
      <p>{t(touchKey(`onb.${g.id}`, g.id === 'equip'), { key: KEY_OF[g.target] })}</p>
      {g.first ? <button type="button" class="guia-pular" onClick={() => void act({ type: 'skipOnboarding' })}>{t('onb.skip')}</button> : null}
    </section>
  );
}

// ─────────────────────────────── menu de janelas (canto inferior direito) ───────────────────────────────

/** Moedas (com o ouro por hora) sobre uma grade de botões de ícone com a tecla no canto, como no PoE e no Hero Siege. */
export function MenuDock({ state, tabs, dots }: { state: StateSnapshot; tabs: readonly TabId[]; dots: Partial<Record<TabId, 'dot' | 'good' | 'warn'>> }) {
  const open = openWindow.value;
  const w = state.wallet;
  const goldRate = rateText(state.telemetry.samples, state.telemetry.goldPerHour, 'hud.rate.gold');
  return (
    <section class="dock">
      <div class="moedas num">
        <span class="m-ouro" title={t('hud.gold')}>{fmt(w.gold ?? 0)}{goldRate ? <small class="ritmo" title={t('hud.rate.goldTitle')}>{goldRate}</small> : null}</span>
        <span class="m-cinza" title={names.mat('ash')}>{fmt(w.ash ?? 0)}</span>
        <span class="m-lascas" title={names.mat('shard')}>{fmt(w.shard ?? 0)}</span>
      </div>
      <nav class="menu" aria-label={t('hud.windows')}>
        {tabs.map((id) => {
          const icon = menuIcon(id);
          return (
            <button key={id} type="button" aria-pressed={open === id} aria-label={t(`tab.${id}`)} title={`${t(`tab.${id}`)} (${KEY_OF[id]})`}
              class={`${open === id ? 'ativo' : ''} ${state.guide?.target === id ? 'guia-alvo' : ''}`} onClick={() => toggleWindow(id)}>
              {icon ? <img src={icon} alt="" /> : <span class="menu-sigla">{t(`tab.${id}`).slice(0, 2)}</span>}
              <kbd>{KEY_OF[id]}</kbd>
              {dots[id] ? <span class={`ponto ponto-${dots[id]}`} title={t(`hud.attention.${id}.${dots[id]}`)} /> : null}
            </button>
          );
        })}
      </nav>
    </section>
  );
}

export function HeroCard({ state }: { state: StateSnapshot }) {
  const { client } = useRuntime();
  const c = state.char;
  const buffs = client.hud.value?.hero.buffs ?? [];
  if (!c) return null;
  return (
    <section class="heroi" aria-label={c.name}>
      <div class="retrato"><span class="retrato-img" style={portraitStyle(1.95)} /><img class="retrato-moldura" src={retratoUrl} alt="" /><span class="nivel num">{c.level}</span></div>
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
            <span>{t('hud.ehp')} <b>{fmt(state.stats.ehp.total)}</b></span>
          </div>
        ) : null}
        {buffs.length ? (
          <div class="efeitos">
            {buffs.map((b) => (
              <span key={b.id} class={`efeito ${b.id.startsWith('shrine') ? 'efeito-brasa' : ''}`}>
                {t(`buff.${b.id}`)}<i style={{ width: `${Math.round(b.frac * 100)}%` }} />
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** Topo central: zona e, quando há chefe, a barra com o nome dentro. */
export function ZoneBoss() {
  const { client } = useRuntime();
  const f = client.hud.value;
  if (!f) return null;
  const m = f.map;
  return (
    <section class="zona">
      <div class="nome-zona">{names.zone(m.zone)}{m.circle > 0 ? `, ${t('maps.circle', { n: m.circle })}` : ''}</div>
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
  return (
    <aside class="direita">
      {m ? <RoomTrail room={m.room} rooms={m.rooms} seconds={m.seconds} kills={m.kills} bossRoom={m.bossRoom} /> : null}
      <div class="objetivo-hud"><Objective state={state} /></div>
      <MapReportCard state={state} />
    </aside>
  );
}

/** Trilha das salas do mapa: as salas são fixas, então é um mapa em linha (não um minimapa livre). */
export function RoomTrail({ room, rooms, seconds, kills, bossRoom = true }: { room: number; rooms: number; seconds: number; kills: number; bossRoom?: boolean }) {
  const n = Math.max(1, rooms);
  return (
    <section class="moldura trilha-caixa">
      <span class="trilha-titulo">{t('hud.trail', { room: room + 1, rooms: n })}</span>
      <div class="trilha">
        {Array.from({ length: n }, (_, i) => {
          const boss = bossRoom && i === n - 1;
          const cls = ['sala', i < room ? 'feita' : '', i === room ? 'aqui' : '', boss ? 'sala-chefe' : ''].filter(Boolean).join(' ');
          return (
            <Fragment key={i}>
              {i > 0 ? <span class={`liga ${i <= room ? 'feita' : ''}`} /> : null}
              <span class={cls} title={boss ? t('hud.trail.boss') : String(i + 1)}><b class="num">{boss ? '✕' : i + 1}</b></span>
            </Fragment>
          );
        })}
      </div>
      <div class="rotulos"><span>{t('hud.trail.start')}</span><span>{t('hud.trail.here')}</span><span>{t(bossRoom ? 'hud.trail.boss' : 'hud.trail.exit')}</span></div>
      <div class="trilha-ritmo num"><span>{t('hud.trail.time', { t: clock(seconds) })}</span><span>{t('hud.trail.kills', { n: fmt(kills) })}</span></div>
    </section>
  );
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
        <ul>{list.map((e) => <li key={e.id} class={`tom-${e.tone}`}><time class="num">{clock(e.at)}</time>{chronText(e)}</li>)}</ul>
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
    default: return t(e.key, p);
  }
}

// ─────────────────────────────── bloco de baixo ───────────────────────────────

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
  const act = useAct();
  const f = client.hud.value;
  const c = state.char;
  if (!c) return null;
  const h = f?.hero;
  const loadout = state.tree?.loadout ?? [null, null, null, null];
  const xpFrac = c.xpNext > 0 ? Math.min(1, c.xp / c.xpNext) : 0;
  const xpRate = rateText(state.telemetry.samples, state.telemetry.xpPerHour, 'hud.rate.xp');
  // O globo da direita é a Fúria (identidade do Guerreiro, ux-hud.md); a mana, que as skills gastam, é a barra fina.
  const manaFrac = h && h.maxMana > 0 ? Math.min(1, h.mana / h.maxMana) : 0;
  return (
    <section class="bloco" aria-label={t('tab.skills')}>
      {state.upgrades > 0 ? (
        <div class="acoes">
          <button type="button" class="melhorias" onClick={() => void act({ type: 'equipUpgrades' })}>{t('hud.equipUpgrades')}<b class="num">{state.upgrades}</b></button>
        </div>
      ) : null}
      <Globe kind="vida" value={h?.hp ?? 0} max={h?.maxHp ?? 1} label={t('hud.life')} />
      <img class="ferro" src={barraUrl} alt="" />
      {loadout.map((sid, i) => {
        const cd = f?.cds[i] ?? 0;
        const icon = sid ? skillIcon(sid) : undefined;
        return (
          <Slot key={i} left={SLOT_LEFT[i] ?? 0} keyLabel={String(i + 1)} title={sid ? names.skill(sid) : t(`skills.slot.${state.tree?.slotKinds[i] ?? 'main'}`)}
            active={!!sid && h?.cast === sid}>
            {icon ? <img src={icon} alt="" /> : sid ? <span class="hab-sigla">{names.skill(sid).slice(0, 2)}</span> : null}
            {cd > 0 ? <span class="recarga" style={{ height: `${(cd * 100).toFixed(0)}%` }} /> : null}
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

function Slot(p: { left: number; keyLabel: string; title: string; active?: boolean; children?: ComponentChildren }) {
  return (
    <div class={`hab ${p.active ? 'hab-ativo' : ''}`} style={{ left: `${p.left}px` }} title={p.title}>
      <kbd>{p.keyLabel}</kbd>
      {p.children}
    </div>
  );
}

// ─────────────────────────────── janela ───────────────────────────────

/** Janela presa à direita, sobre o mundo (o combate continua visível à esquerda). */
export function WindowHost({ children }: { children: (id: TabId) => ComponentChildren }) {
  const id = openWindow.value;
  if (!id) return null;
  return (
    <section class="janela moldura" role="dialog" aria-label={t(`tab.${id}`)}>
      <header class="janela-topo">
        <h2>{t(`tab.${id}`)}</h2>
        <button type="button" class="fechar" aria-label={t('act.close')} onClick={closeWindow}>×</button>
      </header>
      <div class="janela-corpo">{children(id)}</div>
    </section>
  );
}
