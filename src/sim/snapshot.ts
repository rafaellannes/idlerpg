import { DATA } from './data';
import { circleRule, lateRule, ruleParams } from './circleRules';
import type { AffixView, BagMarkedView, BenchView, CompareRow, CompareSlotView, CompareView, CrucibleView, FervorView, FilterView, FrameSnapshot, GoalView, ItemView, MapsView, OriginLine, ResCheckKey, RoomPlanView, StateSnapshot, SkillView, StatsView, TextLine, TreeView, UniqueOdds, UniqueView, ZoneCard } from '../bridge/snapshots';
import type { CircleRuleDef, ClassDef, SkillKind, SlotId, StatKey, TriggerDef, VowDef } from '../data/schemas';
import type { MapRun } from './combat';
import { PRESETS } from './bot';
import { checkCraft, craftPreview, RECIPES } from './crafting';
import { DMG_CODE, KIND_IDS } from './monsters';
import { bonusZoneAt, contentFor, fervorEffect, heatLevel, type ContentInfo } from './map';
import { attrSourceMods, modSources, originParts, type OriginPart } from './origin';
import {
  affixValue, ashValue, baseOf, baseStats, bestTierForIlvl, countTierAtMost, isFixedMod, maxAffixes, resolveAffix, sellPrice,
} from './items';
import { activeFilter, deadConditions, decideDrop } from './filter';
import { insigniaFits, insigniaRefusal, loadoutSkills, mainDps, resolveSkill, skillRankCap, socketPlan } from './skills';
import { gainOf, insigniaNeed, measure, NO_GAIN, referenceLife } from './insigniaPreview';
import { currentAreaKey, exquisiteIn, gambleChances, gamblePrice, shelfOffers, shopAreas, stockOf } from './shop';
import { armorReduction, classOf, computeEhp, computeStats, effectiveRes, skillDef, type HeroStats } from './stats';
import { equipSlotsFor, slotOf } from './items';
import { automationProgress, automationUnlocked, playStyleAsk, playStyleNow, type Automation } from './onboarding';
import { potionsView } from './potionsView';
import { checkCrucible, pieceReason, rerollFamilies } from './crucible';
import { branchProgress, vowWarnings, withRank } from './treeWhatIf';
import { awakened, awakenLevel, bossUniqueChance, candidatesAt, firstUnique, gambleUniqueChance, nextAwakenKills, sourceFor, uniqueOf, uniqueRules } from './uniques';
import { EQUIP_SLOTS, type AttrKey, type Character, type EquipSlot, type Item } from './state';
import { ELE_TYPES, zoneProfile } from './compare';
import { batchLocked, batchVictims, legendXpToNext, xpToNext, type CheckResult, type Game, type Need } from './game';

const r1 = (v: number) => Math.round(v * 10) / 10;

// ─────────────────────────────── frame ───────────────────────────────

/** O raro vivo mais perto da heroína, com os afixos (a barra do raro no alto). */
/** Conteúdo de cada sala, calculado uma vez por mapa (o plano e os eventos não mudam durante o mapa). */
const planCache = new WeakMap<MapRun, RoomPlanView[]>();
function planView(run: MapRun): RoomPlanView[] {
  const cached = planCache.get(run);
  if (cached) return cached;
  const view = run.plan.rooms.map((r, i) => ({
    boss: r.boss,
    rares: [...r.packs, ...r.waves.flat()].filter((p) => p.tier === 'rare').length,
    events: run.events.filter((e) => e.room === i).map((e) => e.id),
  }));
  planCache.set(run, view);
  return view;
}

/** Objetivo pequeno do mapa em andamento, com as chances da recompensa vindas dos dados (`events.goals`). */
function goalView(g: Game): GoalView | null {
  const active = g.mapGoal;
  const c = g.char;
  if (!active || !c) return null;
  const G = DATA.events.goals;
  const share = <T>(list: readonly T[], w: (x: T) => number) => {
    const total = list.reduce((s, x) => s + w(x), 0);
    return (x: T) => (total > 0 ? w(x) / total : 0);
  };
  const rw = share(G.rewards, (r) => r[1]);
  const mw = share(G.materials, (m) => m[2]);
  return {
    kind: active.kind,
    room: active.event.room,
    done: active.event.goalDone?.() ?? false,
    rewards: G.rewards.map((r) => ({ kind: r[0], chance: rw(r) })),
    materials: G.materials.map((m) => ({ kind: m[0], amount: m[1], chance: mw(m) })),
    bar: { have: c.goals.bar, need: G.bar.need, kind: G.bar.kind, amount: G.bar.amount },
    chestItems: G.chest.items,
  };
}

function rareInRoom(run: MapRun): { kind: string; mods: string[]; frac: number } | null {
  const m = run.mon;
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < m.n; i++) {
    if (!m.alive[i] || m.tier[i] !== 2) continue;
    const d = Math.hypot(m.x[i] - run.hero.x, m.y[i] - run.hero.y);
    if (d < bestD) { bestD = d; best = i; }
  }
  if (best < 0) return null;
  const mods = DATA.monsters.rareMods.filter((_, k) => m.modBits[best]! & (1 << k)).map((r) => r.id);
  return { kind: KIND_IDS[m.kind[best]!] ?? '', mods, frac: Math.round((m.hp[best]! / m.maxHp[best]!) * 100) / 100 };
}

export function buildFrame(g: Game): FrameSnapshot | null {
  const run = g.run;
  const c = g.char;
  if (!run || !c) return null;
  const h = run.hero;
  const st = run.stats;
  const m = run.mon;
  const mons: number[] = [];
  let boss: { kind: string; frac: number } | null = null;
  for (let i = 0; i < m.n; i++) {
    if (!m.alive[i]) continue;
    // Estado do monstro em bits: 1 atordoado, 2 preparando golpe, 4 acertado, 8 lento (frio), 16 em alerta,
    // 32 queimando, 64 chocado, 128 congelado, 256 sangrando (a arena desenha cada doença).
    const flags = (m.stun[i] > 0 ? 1 : 0) | (m.windup[i] >= 0 ? 2 : 0) | (m.flash[i] > 0 ? 4 : 0) | (m.chillStacks[i] > 0 ? 8 : 0) | (m.aggro[i] ? 16 : 0)
      | (m.burnT[i] > 0 ? 32 : 0) | (m.shockStacks[i] > 0 ? 64 : 0) | (m.freezeT[i] > 0 ? 128 : 0) | (m.bleedT[i] > 0 ? 256 : 0)
      | (m.modBits[i] << 9); // afixos de raro a partir do bit 9 (veloz, em chamas, blindado, frenético)
    const frac = m.hp[i] / m.maxHp[i];
    mons.push(m.id[i], m.kind[i], m.tier[i], Math.round(m.x[i] * 100) / 100, Math.round(m.y[i] * 100) / 100, Math.round(frac * 100) / 100, flags, m.size[i], m.event[i]);
    if (m.tier[i] === 3) boss = { kind: KIND_IDS[m.kind[i]] ?? '', frac };
  }
  const proj: number[] = [];
  for (const p of run.proj) proj.push(p.x, p.y, p.vx, p.vy, p.look, DMG_CODE[p.el]);
  const mproj: number[] = [];
  // Projétil de monstro: posição, tipo de dano, espécie (para a arte) e direção (para girar a arte).
  for (const p of run.mproj) mproj.push(p.x, p.y, DMG_CODE[p.type], KIND_IDS.indexOf(p.kind), Math.round(p.vx * 100) / 100, Math.round(p.vy * 100) / 100);
  const tele: number[] = [];
  for (const t of run.telegraphs) tele.push(t.x, t.y, t.r, 1 - t.t / t.max, DMG_CODE[t.type], t.fromHero ? 1 : 0);
  const ground: number[] = [];
  for (const gr of run.ground) ground.push(gr.x, gr.y, gr.x2, gr.y2, gr.w);
  for (const e of run.embers) ground.push(e.x, e.y, e.x, e.y, e.r);
  // Poças que machucam a heroína: campo próprio, desenhado como área de perigo (as brasas acima são da heroína).
  const haz: number[] = [];
  for (const z of run.hazards) haz.push(z.x, z.y, z.r, DMG_CODE[z.type]);
  const summons: number[] = [];
  for (const sm of run.summons) summons.push(sm.x, sm.y, sm.kind, sm.t / sm.max);
  const content = run.plan.content;
  const phaseMax = run.phase === 'dead' ? DATA.config.deathRestartTicks : run.phase === 'transition' ? DATA.config.roomTransitionTicks : DATA.config.mapEndTicks;
  const fx = run.fx;
  run.fx = [];
  return {
    tick: g.s.tick,
    roomKey: `${run.plan.seed}:${run.roomIndex}`,
    room: null,
    phase: run.phase,
    phaseFrac: run.phase === 'fight' || run.phase === 'toExit' ? 0 : 1 - run.phaseT / phaseMax,
    hero: {
      level: c.level,
      x: h.x, y: h.y, face: h.face, hp: Math.max(0, h.hp), maxHp: st.life, mana: h.mana, maxMana: st.mana,
      fury: h.fury, furyMax: st.furyMax, cast: h.castSkill ?? (h.channel ? (run.skills[h.channel.slot]?.def.id ?? null) : null),
      castFrac: h.castMax > 0 ? 1 - h.castT / h.castMax : 0, moving: h.moving, hurt: h.hurtT > 0,
      potions: h.potions, potionsMax: st.potionCharges,
      buffs: h.momentum > 0 ? [...h.buffs.map((b) => ({ id: b.id, frac: b.t / b.max })), { id: 'momentum', frac: h.momentum / DATA.config.momentum.max }]
        : h.buffs.map((b) => ({ id: b.id, frac: b.t / b.max })),
      aura: run.skills.find((s) => s?.def.shape === 'aura')?.def.id ?? null,
      air: h.leap ? Math.sin(Math.PI * Math.min(1, h.leap.t / h.leap.max)) : 0,
      leapFrac: h.leap ? Math.min(1, h.leap.t / h.leap.max) : null,
      guard: h.riposteT > 0,
      vows: st.vow.ids,
      bankMax: st.vow.bank?.max ?? 0,
    },
    bank: run.bank.flatMap((b) => [b.x, b.y]),
    mons,
    proj,
    mproj,
    tele,
    ground,
    haz,
    summons,
    events: run.events.map((e) => e.view(run)).filter((v): v is NonNullable<typeof v> => v !== null),
    fx,
    cds: run.cooldownFractions(),
    cdSec: run.cooldownSeconds(),
    block: run.blockReasons(),
    map: {
      content: content.key, zone: content.zone.id, circle: content.circle, level: content.level,
      room: run.roomIndex, rooms: run.plan.rooms.length, kills: run.kills, seconds: Math.round(run.ticks / DATA.config.tickRate), boss,
      bossRoom: run.plan.rooms.some((r) => r.boss),
      foes: { left: run.mon.aliveCount(), total: Math.max(run.roomSpawned, run.mon.aliveCount()) },
      wave: run.wave,
      rare: rareInRoom(run),
      plan: planView(run),
      heat: heatLevel(content.fervor),
      goal: goalView(g),
    },
  };
}

export function roomView(g: Game): FrameSnapshot['room'] {
  const run = g.run;
  if (!run) return null;
  const biome = DATA.rooms.biomes[run.plan.biome];
  return {
    biome: run.plan.biome, palette: biome?.palette ?? run.plan.biome, tiles: run.room.tiles, ambient: biome?.ambient.nivel ?? 0.4,
    ambientColor: biome?.ambient.cor ?? '#ffffff', heat: { color: DATA.rooms.fervorHeat.color, seconds: DATA.rooms.fervorHeat.seconds, max: DATA.rooms.fervorHeat.max, edge: DATA.rooms.fervorHeat.edge },
    seed: run.plan.seed + run.roomIndex, kinds: KIND_IDS,
    // Cada Círculo tem o seu tom por cima do bioma (proposta de salas, 3.3).
    atmosphere: { ...(biome?.atmosphere ?? DATA.rooms.atmosphereDefault), ...(run.plan.content.circle > 0 ? DATA.rooms.circleAtmosphere[run.plan.content.circle - 1] : {}) },
  };
}

// ─────────────────────────────── estado ───────────────────────────────

type CmpCache = Map<string, ItemView['cmp']>;
const cmpCaches = new WeakMap<Game, { key: string; map: CmpCache }>();

function cmpKey(g: Game, c: Character): string {
  // O nível do despertar muda a desvantagem do Abrasado (os abates em si não entram, para o cache não cair a cada abate).
  // O cadeado da vestida entra: ele veta a troca automática e muda a seta da bolsa.
  const eq = EQUIP_SLOTS.map((s) => `${c.equipment[s]?.id ?? '-'}:${c.equipment[s]?.actions ?? 0}:${awakenLevel(c.equipment[s]?.unique?.kills ?? 0)}:${c.equipment[s]?.locked ? 1 : 0}`).join(',');
  return [c.level, eq, JSON.stringify(c.tree), JSON.stringify(c.attrs), c.loadout.join(','), JSON.stringify(c.insignias),
    g.s.settings.equipCriterion, g.currentContent().key].join('|');
}

const planCaches = new WeakMap<Game, { key: string; plan: StateSnapshot['upgradePlan'] }>();

/** Plano de "Equipar melhorias", recalculado só quando o equipamento, a build ou a bolsa mudam. */
function upgradePlanOf(g: Game, c: Character, anyBetter: boolean): StateSnapshot['upgradePlan'] {
  if (!anyBetter) return [];
  const key = `${cmpKey(g, c)}|${c.inventory.map((i) => `${i.id}:${i.actions}`).join(',')}`;
  const hit = planCaches.get(g);
  if (hit && hit.key === key) return hit.plan;
  const plan = g.upgradePlan();
  planCaches.set(g, { key, plan });
  return plan;
}

/** As linhas da comparação: números da base e afixos alinhados por atributo (implícito com implícito). */
function compareRows(worn: Item | null, bag: Item): CompareRow[] {
  const rows = new Map<string, CompareRow>();
  const put = (kind: CompareRow['kind'], stat: string, fixed: boolean, side: 'worn' | 'bag', v: number) => {
    const k = `${kind}|${stat}|${fixed ? 1 : 0}`;
    const r = rows.get(k) ?? { kind, stat, fixed, worn: null, bag: null, diff: 0 };
    r[side] = (r[side] ?? 0) + v;
    rows.set(k, r);
  };
  for (const [side, it] of [['worn', worn], ['bag', bag]] as const) {
    if (!it) continue;
    const b = baseStats(it);
    if (b.dmg) put('base', 'dmg', true, side, Math.round(((b.dmg[0] + b.dmg[1]) / 2) * 10) / 10);
    if (b.armor) put('base', 'armor', true, side, b.armor);
    if (b.block) put('base', 'block', true, side, b.block);
    if (b.life) put('base', 'life', true, side, b.life);
    for (const a of [...it.implicits, ...it.affixes]) put('affix', resolveAffix(a, it).stat, a.id.startsWith('fx'), side, affixValue(a, it));
  }
  for (const r of rows.values()) r.diff = Math.round(((r.bag ?? 0) - (r.worn ?? 0)) * 10) / 10;
  return [...rows.values()];
}

/**
 * A comparação lado a lado (comando `compareItem`): a peça da bolsa em cada espaço em que cabe, com o veredito pela
 * build, o que a troca automática faz e por quê, as linhas alinhadas, as skills da barra, a defesa e as resistências.
 */
function compareView(g: Game, c: Character, plan: StateSnapshot['upgradePlan']): CompareView | null {
  const want = g.comparing;
  const item = want ? c.inventory.find((i) => i.id === want.itemId) : undefined;
  if (!want || !item) return null;
  const content = g.currentContent();
  const profile = zoneProfile(content);
  const C = DATA.config.compare;
  const planned = plan.find((p) => p.itemId === item.id);
  const r = Math.round;
  const raw = g.compareSlots(item);
  const slots = raw.map((s): CompareSlotView => {
    const worn = c.equipment[s.slot] ?? null;
    const build = s.vetoes.filter((v) => v.key !== 'locked');
    const looks = s.gains.length > 0 || s.abs.dps > 0 || s.abs.life > 0 || s.abs.ehp > 0;
    const verdict = build.length > 0 ? (looks ? 'warn' : 'worse') : s.gain > C.betterMin ? 'better' : s.gain < -C.betterMin ? 'worse' : 'same';
    // O que "Equipar melhorias" faz com ela aqui, pelo plano (a mesma conta do botão e da troca automática).
    const rival = plan.find((p) => p.slot === s.slot);
    const auto: CompareSlotView['auto'] = item.rarity === 3 ? 'unique' : worn?.locked ? 'locked' : worn?.rarity === 3 ? 'brand'
      : planned?.slot === s.slot ? 'equip' : planned ? 'elsewhere' : build.length > 0 ? 'keep'
      : verdict === 'better' ? (rival ? 'other' : 'later') : 'none';
    const autoSlot = auto === 'elsewhere' ? planned?.slot ?? null : auto === 'equip' || auto === 'other' ? s.slot : null;
    const ehp = (st: HeroStats) => computeEhp(st, content.level, content.resPenalty).total;
    return {
      slot: s.slot,
      worn: worn ? itemView(g, worn, false) : null,
      verdict, auto, autoSlot, vetoes: s.vetoes, gains: s.gains,
      rows: compareRows(worn, item),
      skills: s.before.skills.flatMap((b, i) => {
        const a = s.after.skills[i];
        if (!b || !a) return [];
        const hit = b.zone > 0 || a.zone > 0;
        return [{ id: b.id, rank: [b.rank, a.rank] as [number, number], zone: hit ? [r(b.zone), r(a.zone)] as [number, number] : null, boss: hit ? [r(b.boss), r(a.boss)] as [number, number] : null }];
      }),
      life: [r(s.before.life), r(s.after.life)],
      defense: [ehp(s.before.stats), ehp(s.after.stats)],
      zoneDefense: [r(s.before.ehpZone), r(s.after.ehpZone)],
      recovery: [Math.round(s.before.recovery * 10) / 10, Math.round(s.after.recovery * 10) / 10],
      res: ELE_TYPES.map((type) => ({
        type,
        from: effectiveRes(s.before.stats, type, content.resPenalty),
        to: effectiveRes(s.after.stats, type, content.resPenalty),
        need: content.checks[type === 'fire' ? 'resFire' : type === 'cold' ? 'resCold' : 'resLight'] ?? null,
      })),
      delta: s.abs,
    };
  });
  const chosen = want.slot && slots.some((s) => s.slot === want.slot) ? want.slot : planned?.slot ?? g.bestSlot(raw).slot;
  const dmgTypes = (['phys', 'fire', 'cold', 'light'] as const).filter((t) => profile.mix[t] > 0).toSorted((a, b) => profile.mix[b] - profile.mix[a]);
  return {
    itemId: item.id, item: itemView(g, item, true), slot: chosen, slots,
    zone: { id: content.zone.id, families: profile.families.map((f) => f.id), boss: profile.boss?.id ?? null, dmgTypes },
    autoOn: g.autoOn('autoEquip'),
  };
}

/**
 * O que a forja mudou, para a carta revelar um a um: os afixos (implícitos primeiro, como na carta) que não existiam iguais
 * antes no que a carta mostra (id, tier e valor; um sorteio novo que dá o mesmo número não conta), com o tier, se é o
 * melhor (`top`: T1, só afixo) e como eram; e os que saíram (o id sumiu).
 */
export function forgeReveal(g: Game, before: Item, after: Item): { reveal: NonNullable<BenchView['last']>['reveal']; gone: AffixView[] } {
  const old = itemView(g, before, false);
  const now = itemView(g, after, false);
  const was = new Map([...old.implicits, ...old.affixes].map((a) => [a.id, a]));
  const ids = new Set([...now.implicits, ...now.affixes].map((a) => a.id));
  const affixIds = new Set(now.affixes.map((a) => a.id));
  const reveal = [...now.implicits, ...now.affixes]
    .filter((a) => { const o = was.get(a.id); return !o || o.tier !== a.tier || o.value !== a.value; })
    .map((a) => ({ affixId: a.id, tier: a.tier, top: a.tier === 1 && affixIds.has(a.id), was: was.get(a.id) ?? null }));
  return { reveal, gone: old.affixes.filter((a) => !ids.has(a.id)) };
}

export function itemView(g: Game, it: Item, withCmp: boolean): ItemView {
  const c = g.char;
  let cmp: ItemView['cmp'] = null;
  if (withCmp && c) {
    let cache = cmpCaches.get(g);
    const key = cmpKey(g, c);
    if (!cache || cache.key !== key) {
      cache = { key, map: new Map() };
      cmpCaches.set(g, cache);
    }
    const k = `${it.id}:${it.actions}`;
    if (cache.map.has(k)) cmp = cache.map.get(k) ?? null;
    else {
      const r = g.compare(it);
      const better = g.betterCmp(r);
      // Gema de alerta: a ficha sobe (ou algo ganha), mas a build perde e a troca automática não veste.
      const looks = r.gains.length > 0 || r.abs.dps > 0 || r.abs.life > 0 || r.abs.ehp > 0;
      cmp = { dps: r.dps, ehp: r.ehp, better, warn: !better && looks && r.vetoes.some((v) => v.key !== 'locked'), slot: r.slot, delta: r.abs };
      cache.map.set(k, cmp);
    }
  }
  const affView = (a: Item['affixes'][number]) => {
    const { stat, range } = resolveAffix(a, it);
    return { id: a.id, stat, tier: a.tier, value: affixValue(a, it), min: range[0], max: range[1], fixed: a.id.startsWith('fx') };
  };
  return {
    id: it.id,
    baseId: it.baseId,
    slot: baseOf(it).slot,
    rarity: it.rarity,
    ilvl: it.ilvl,
    temper: it.temper,
    name: it.name,
    locked: it.locked,
    implicits: it.implicits.map(affView),
    affixes: it.affixes.map(affView),
    base: baseStats(it),
    sell: sellPrice(it),
    ash: ashValue(it),
    bestTier: bestTierForIlvl(it.ilvl),
    reforgeCount: it.reforgeCount,
    heat: it.heat,
    heatMax: it.heatMax,
    clamp: it.clamp,
    cmp,
    unique: uniqueView(it),
  };
}

/** Números do gatilho para o texto (`trig.<id>`): chance, raio, dano e doença em %, tempo em s, tier como id. */
export function trigParams(t: TriggerDef): Record<string, number | string> {
  const pct = (v: number) => Math.round(v * 1000) / 10;
  const out: Record<string, number | string> = { chance: pct(t.chance), icd: t.icd };
  if (t.when?.minTier) out.tier = t.when.minTier;
  for (const [k, v] of Object.entries(t.addAilment ?? {})) out[k] = pct(v ?? 0);
  switch (t.effect) {
    case 'explode': out.radius = t.radius; break;
    case 'shockwave': out.radius = t.radius; out.stun = t.stun; break;
    case 'arc': out.jumps = t.jumps; out.range = t.range; break;
    case 'shards': out.count = t.count; out.pierce = t.pierce; out.range = t.range; break;
    case 'embers': out.radius = t.radius; out.duration = t.duration; break;
    case 'summon': out.duration = t.duration; out.max = t.max; break;
    case 'grant': out.potion = t.grant.potion ?? 0; out.fury = t.grant.fury ?? 0; out.heal = pct(t.grant.heal ?? 0); break;
  }
  if ('dmg' in t) out.eff = pct(t.dmg.eff);
  return out;
}

/** Linhas da mecânica no nível: uma por gatilho e, no `grant` com cura, a linha da cura. */
export function uniqueMechLines(id: string, level: number): TextLine[] {
  const out: TextLine[] = [];
  for (const t of awakened(id, level).triggers) {
    const params = trigParams(t);
    out.push({ key: `trig.${t.id}`, params });
    if (t.effect === 'grant' && (t.grant.heal ?? 0) > 0) out.push({ key: 'trig.extra.heal', params });
  }
  return out;
}

function uniqueView(it: Item): UniqueView | null {
  const u = uniqueOf(it);
  if (!u || !it.unique) return null;
  const a = awakened(u.def.id, u.level);
  const kills = it.unique.kills;
  return {
    id: u.def.id, level: u.level, kills,
    prev: u.level > 0 ? DATA.uniques.awakenKills[u.level - 1] ?? 0 : 0,
    next: nextAwakenKills(kills),
    mech: uniqueMechLines(u.def.id, u.level),
    drawback: Object.entries(u.def.drawback.mods)
      .map(([stat, v]) => ({ stat: stat as StatKey, value: Math.round((v ?? 0) * a.drawbackMult * 10) / 10 }))
      .filter((d) => d.value !== 0),
    rules: [...uniqueRules(it)],
  };
}

/** Efeitos de 1 ponto de atributo, na ordem dos dados. */
function perPoint(mods: Partial<Record<StatKey, number>>): { stat: StatKey; v: number }[] {
  return (Object.entries(mods) as [StatKey, number][]).map(([stat, v]) => ({ stat, v }));
}

function statsView(g: Game, c: Character): StatsView {
  const st = g.stats();
  const content = g.currentContent();
  const m = st.mods;
  return {
    dps: Math.round(mainDps(st, loadoutSkills(c)[0] ?? null)),
    ehp: computeEhp(st, content.level, content.resPenalty),
    life: st.life,
    mana: st.mana,
    lifeRegen: r1(st.lifeRegen),
    manaRegen: r1(st.manaRegen),
    leech: r1(st.leech),
    armor: st.armor,
    armorReduction: Math.round(armorReduction(st.armor, content.level) * 100),
    evade: r1(st.evade),
    block: r1(st.block),
    res: { fire: st.res.fire, cold: st.res.cold, light: st.res.light },
    resEff: {
      fire: effectiveRes(st, 'fire', content.resPenalty),
      cold: effectiveRes(st, 'cold', content.resPenalty),
      light: effectiveRes(st, 'light', content.resPenalty),
    },
    resPenalty: content.resPenalty,
    critChance: r1(st.critChance),
    critMulti: Math.round(st.critMulti),
    aps: Math.round(st.weapon.aps * st.attackSpeedMult * 100) / 100,
    weapon: { min: st.weapon.min, max: st.weapon.max },
    moveSpeed: r1(st.moveSpeed),
    itemFind: Math.round(st.itemFind),
    goldFind: Math.round(st.goldFind),
    cdr: Math.round(st.cdr),
    furyMax: st.furyMax,
    attrs: st.attrs,
    baseAttrs: { ...c.attrs },
    attrPerPoint: {
      str: perPoint(DATA.progression.attrEffects.str), dex: perPoint(DATA.progression.attrEffects.dex),
      int: perPoint(DATA.progression.attrEffects.int), vit: perPoint(DATA.progression.attrEffects.vit),
    },
    breakdown: {
      added: { phys: r1(m.physAdd), fire: r1(m.fireAdd), cold: r1(m.coldAdd), light: r1(m.lightAdd) },
      physInc: Math.round(m.physInc), eleInc: Math.round(m.eleInc), damageInc: Math.round(m.damageInc),
      attackSpeedInc: Math.round(m.attackSpeedInc), critChanceInc: Math.round(m.critChanceInc),
    },
    ...attrScreen(g, c, st, content),
  };
}

/** Linhas da ficha de Atributos e os modificadores que entram em cada uma. */
const ORIGIN_STATS: Record<OriginLine, StatKey[]> = {
  crit: ['critChanceInc'], critMulti: ['critMulti'], aps: ['attackSpeedInc'], weapon: ['physAdd', 'physInc'], armor: ['armor', 'armorInc'],
  evade: ['evade'], block: ['block'], regen: ['lifeRegen', 'lifeRegenPct'], move: ['moveSpeedInc'], itemFind: ['itemFind'], goldFind: ['goldFind'],
  cdr: ['cdr'], resFire: ['resFire', 'resAll'], resCold: ['resCold', 'resAll'], resLight: ['resLight', 'resAll'],
};

/** O que a tela de Atributos mostra além dos totais: prévia de +1 ponto, pontos seus e dos itens, origem e tetos. */
function attrScreen(g: Game, c: Character, st: HeroStats, content: ContentInfo): Pick<StatsView, 'attrPreview' | 'attrSplit' | 'origin' | 'bases' | 'resZone' | 'caps'> {
  const keys: AttrKey[] = ['str', 'dex', 'int', 'vit'];
  const src = modSources(c);
  const fromAttrs = attrSourceMods(st);
  const origin = Object.fromEntries((Object.keys(ORIGIN_STATS) as OriginLine[]).map((k) => [k, originParts(src, fromAttrs, ORIGIN_STATS[k])])) as Record<OriginLine, OriginPart[]>;
  const cls = classOf(c);
  const P = DATA.progression;
  return {
    attrPreview: Object.fromEntries(keys.map((k) => [k, g.previewAttrs({ [k]: 1 })])) as StatsView['attrPreview'],
    attrSplit: Object.fromEntries(keys.map((k) => [k, { own: c.attrs[k], bonus: st.attrs[k] - c.attrs[k] }])) as StatsView['attrSplit'],
    origin,
    bases: { crit: st.weapon.crit, aps: st.weapon.aps, critMulti: P.baseCritMulti, regen: cls.base.lifeRegen, move: cls.base.moveSpeed },
    resZone: { zone: content.zone.id, circle: content.circle, penalty: content.resPenalty },
    caps: { res: P.caps.res, evade: P.caps.evade, block: P.caps.block, crit: P.caps.crit, cdr: P.caps.cdr, itemFind: P.itemFind.max },
  };
}

/** Números de um marco (o que soma e o que substitui), sem os liga/desliga. */
function stepParams(st: { set?: Record<string, number | boolean>; add?: Record<string, number>; triggers?: TriggerDef[] }): Record<string, number> {
  const out: Record<string, number> = triggerParams(st.triggers?.[0]);
  for (const [k, v] of Object.entries({ ...st.set, ...st.add })) if (typeof v === 'number') out[k] = v;
  return out;
}

/**
 * Números de um gatilho para o texto, com o prefixo `trig_`: chance e eficiência em % inteiros, os outros como estão
 * (raio, saltos, quantidade, duração, recarga; no `grant`, Fúria, poção e cura em %).
 */
export function triggerParams(def: TriggerDef | undefined): Record<string, number> {
  if (!def) return {};
  const out: Record<string, number> = { trig_chance: Math.round(def.chance * 100), trig_icd: def.icd };
  for (const [k, v] of Object.entries(def)) if (typeof v === 'number' && k !== 'chance' && k !== 'icd' && k !== 'procCoef') out[`trig_${k}`] = v;
  if (def.effect === 'grant') {
    for (const [k, v] of Object.entries(def.grant)) if (typeof v === 'number') out[`trig_${k}`] = k === 'heal' ? Math.round(v * 100) : v;
  } else if (def.effect !== 'summon') {
    out.trig_eff = Math.round(def.dmg.eff * 100);
  }
  return out;
}

/** Números de um Voto para o texto `vow.<id>.desc`: frações em % inteiros, tetos e a Pira como estão. */
export function vowParams(v: VowDef): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, x] of Object.entries({ ...v.more, ...v.less })) if (typeof x === 'number') out[k] = Math.round(x * 100);
  if (v.blockCap !== undefined) out.blockCap = v.blockCap;
  if (v.maxDepth !== undefined) out.maxDepth = v.maxDepth;
  if (v.bank) Object.assign(out, { max: v.bank.max, eff: Math.round(v.bank.eff * 100), morePer: Math.round(v.bank.morePer * 100), radius: v.bank.radius });
  return out;
}

/** Números de uma Insígnia para o texto (objetos achatados: more.phys → more_phys, convert.pct → convert_pct). */
export function insigniaParams(id: string): Record<string, number> {
  const ins = DATA.insigniaById.get(id);
  const out: Record<string, number> = {};
  if (!ins) return out;
  Object.assign(out, triggerParams(ins.triggers?.[0]));
  for (const [k, v] of Object.entries(ins)) {
    if (typeof v === 'number') out[k] = v;
    else if (v && typeof v === 'object' && !Array.isArray(v)) for (const [k2, v2] of Object.entries(v)) if (typeof v2 === 'number') out[`${k}_${k2}`] = v2;
  }
  return out;
}

function skillViews(g: Game, c: Character): SkillView[] {
  const cls = classOf(c);
  const stats = g.stats();
  const resolved = loadoutSkills(c);
  const cap = skillRankCap(c);
  return cls.skills.map((def) => {
    const rank = c.tree[def.id] ?? 0;
    const slot = c.loadout.indexOf(def.id);
    const choices = c.branches[def.id] ?? {};
    const pair = c.insignias[def.id] ?? [null, null];
    const live = slot >= 0 ? resolved[slot] : null;
    const rankWithItems = live?.rank ?? rank;
    const av = g.nodeAvailability(c, def.id);
    const locked = av.err === 'err.slotLocked' ? slotLockText(cls.slotUnlock[def.kind]) : null;
    const dpsOf = (ins: readonly (string | null)[]) => (rankWithItems > 0 && def.tags.includes('attack') ? mainDps(stats, resolveSkill(def, rankWithItems, ins, choices)) : 0);
    const dps = dpsOf(pair);
    const free = pair[0] === null ? 0 : pair[1] === null ? 1 : 0;
    const current = resolveSkill(def, Math.max(1, rankWithItems), pair, choices);
    const insigniaRules = DATA.insignias.insignias.map((ins) => {
      const reason = insigniaRefusal(ins, def);
      const need = reason ? null : insigniaNeed(stats, current, ins.id);
      return {
        id: ins.id, family: ins.family, reason, params: insigniaParams(ins.id),
        need: need ? { ...need, warn: need.chance > 0 ? null : `ins.needs.${need.kind}.none` } : null,
      };
    });
    const life = referenceLife(stats, current);
    const before = measure(stats, current, life);
    const insigniaOptions = DATA.insignias.insignias
      .filter((ins) => insigniaFits(ins, def) && g.eco.balance(`ins:${ins.id}`) > 0)
      // O elemento que já está na skill não é opção de novo.
      .filter((ins) => socketPlan(pair, free, ins.id).swaps !== ins.id)
      .map((ins) => {
        const plan = socketPlan(pair, free, ins.id);
        const next: [string | null, string | null] = [...pair];
        next[plan.index] = ins.id;
        return {
          id: ins.id, count: g.eco.balance(`ins:${ins.id}`), params: insigniaParams(ins.id), index: plan.index, swaps: plan.swaps,
          gain: rankWithItems > 0 ? gainOf(before, measure(stats, resolveSkill(def, rankWithItems, next, choices), life)) : NO_GAIN,
          // os três números da ficha com ela no 1º encaixe livre (tela de Skills)
          preview: g.previewChar((x) => ({ ...x, insignias: { ...x.insignias, [def.id]: next } })),
        };
      });
    return {
      id: def.id, kind: def.kind, rank, rankWithItems, cap, slot: slot >= 0 ? slot : null,
      canRankUp: av.ok && c.skillPoints > 0, canRefund: g.canRefundSkill(c, def.id),
      err: locked ? locked.key : av.ok ? null : av.err ?? null, errParams: locked ? locked.params : null, dps: Math.round(dps),
      milestones: def.ranks.map((r) => ({
        at: r.at, reached: rankWithItems >= r.at, id: r.id ?? null, params: stepParams(r),
        options: r.options ? r.options.map((o, k) => ({ id: o.id, chosen: choices[String(r.at)] ? choices[String(r.at)] === o.id : k === 0, params: stepParams(o) })) : null,
      })),
      insignias: [pair[0], pair[1]],
      insigniaRules,
      insigniaOptions,
      socketedParams: Object.fromEntries(pair.filter((x): x is string => !!x).map((id) => [id, insigniaParams(id)])),
      use: {
        aura: def.shape === 'aura', cooldown: def.cooldown, mana: def.mana, furyCost: def.furyCost ?? 0, furyMin: def.furyMin ?? 0,
        minEnemies: def.kind === 'ultimate' ? DATA.config.ultimatePack : def.minEnemies ?? 1, duration: live?.duration ?? def.duration ?? 0,
      },
      rankPreview: av.ok && c.skillPoints > 0 ? g.previewChar((x) => ({ ...x, tree: { ...x.tree, [def.id]: rank + 1 } })) : null,
      swapPreview: rank > 0 && slot < 0 && cls.slotKinds.includes(def.kind)
        ? g.previewChar((x) => { const loadout = [...x.loadout]; loadout[cls.slotKinds.indexOf(def.kind)] = def.id; return { ...x, loadout }; })
        : null,
    };
  });
}

/** Nível em que o rank máximo das skills sobe (classes.json → skillRankCap), ou null no teto. */
function rankCapNext(c: Character): number | null {
  const rc = classOf(c).skillRankCap;
  if (skillRankCap(c) >= rc.max) return null;
  return (Math.floor(c.level / rc.perLevels) + 1) * rc.perLevels;
}

/** Quando a vaga fechada abre, para a dica da skill (o texto vem do i18n com os números dos dados). */
function slotLockText(rule: ClassDef['slotUnlock'][SkillKind]): { key: string; params: Record<string, string | number> } | null {
  if (!rule) return null;
  if (rule.level !== undefined) return { key: 'skills.opens.level', params: { n: rule.level } };
  if (rule.cleared !== undefined) return { key: 'skills.opens.cleared', params: { zone: rule.cleared } };
  if (rule.reached !== undefined) return { key: 'skills.opens.reached', params: { zone: rule.reached } };
  if (rule.zoneMaps) return { key: 'skills.opens.zoneMaps', params: { zone: rule.zoneMaps.zone, n: rule.zoneMaps.maps } };
  return null;
}

/** A sugestão de atributos em pontos (o que o clique aplica), a prévia dela e os pontos já distribuídos. */
function attrSuggestView(g: Game, c: Character): Pick<TreeView, 'attrSuggest' | 'attrSuggestPreview' | 'attrSpent'> {
  const plan = g.attrPlan();
  const start = classOf(c).startAttrs;
  const spent = (['str', 'dex', 'int', 'vit'] as const).reduce((a, k) => a + Math.max(0, c.attrs[k] - start[k]), 0);
  return { attrSuggest: plan, attrSuggestPreview: c.attrPoints > 0 ? g.previewAttrs(plan) : { dps: 0, life: 0, ehp: 0 }, attrSpent: spent };
}

/** Por que o nó está travado, com os números para o texto (anel: quantos pontos faltam no ramo; requisito: quais nós). */
function lockReason(err: string, n: ClassDef['nodes'][number], progress: ReturnType<typeof branchProgress>, tree: Character['tree']): { key: string; params: Record<string, string | number> } {
  if (err === 'err.tierLocked') {
    // Texto novo com os números (a tela antiga mostra `err`, sem números).
    const spent = progress.find((b) => b.id === n.branch)?.spent ?? 0;
    return { key: 'tree.lock.ring', params: { need: (DATA.classes.treeTiers[n.tier] ?? 0) - spent, ring: DATA.classes.treeTiers[n.tier] ?? 0, branch: n.branch } };
  }
  if (err === 'err.needReq') {
    // reqAny: basta 1 em qualquer um da lista; req: o 1º que falta, com o rank que ele pede
    if (n.reqAny && !n.reqAny.some((id) => (tree[id] ?? 0) > 0)) return { key: 'tree.lock.reqAny', params: { ids: n.reqAny.join(',') } };
    const miss = Object.entries(n.req ?? {}).find(([id, q]) => (tree[id] ?? 0) < q);
    if (miss) return { key: 'tree.lock.req', params: { ids: miss[0], n: miss[1] } };
  }
  return { key: err, params: {} };
}

/** Soma dos efeitos por estatística dos talentos comprados (rank × valor por ponto), na ordem em que aparecem. */
function talentTotals(c: Character): TreeView['statTotals'] {
  const out = new Map<StatKey, number>();
  const nodes = classOf(c).nodes;
  for (const n of nodes) {
    const r = c.tree[n.id] ?? 0;
    if (r <= 0) continue;
    for (const [k, v] of Object.entries(n.mods)) if (v) out.set(k as StatKey, (out.get(k as StatKey) ?? 0) + v * r);
  }
  // Mão Firme comprada: nunca há crítico, então a chance e o multiplicador dos nós não valem (a tela risca a soma)
  const noCrit = nodes.some((n) => n.vow?.noCrit && (c.tree[n.id] ?? 0) > 0);
  return [...out].map(([stat, v]) => ({ stat, v: Math.round(v * 100) / 100, ...(noCrit && CRIT_STATS.has(stat) ? { off: true } : {}) }));
}
const CRIT_STATS: ReadonlySet<StatKey> = new Set<StatKey>(['critChanceInc', 'critMulti']);

function treeView(g: Game, c: Character): TreeView {
  const cls = classOf(c);
  const entries: TreeView['entries'] = [];
  for (const s of cls.skills) {
    const av = g.nodeAvailability(c, s.id);
    entries.push({
      id: s.id, isSkill: true, kind: s.kind, tier: 0, rank: c.tree[s.id] ?? 0, max: 10, available: av.ok && c.skillPoints > 0,
      err: av.ok ? null : av.err ?? null, tags: s.tags, preview: c.skillPoints > 0 ? g.previewNode(s.id) : null, req: null,
      branch: null, notable: false, mods: [],
    });
  }
  const whatIf = g.treeWhatIf();
  const progress = branchProgress(c);
  for (const n of cls.nodes) {
    const av = g.nodeAvailability(c, n.id);
    const rank = c.tree[n.id] ?? 0;
    const canBuy = av.ok && c.talentPoints > 0;
    const refundWhy = g.talentRefundWhy(c, n.id);
    const refundErr = refundWhy?.err ?? null;
    entries.push({
      id: n.id, isSkill: false, kind: null, tier: n.tier, rank, max: n.max, available: canBuy,
      err: av.ok ? null : av.err ?? null, tags: [], preview: c.talentPoints > 0 ? g.previewNode(n.id) : null, req: n.req ?? null,
      branch: n.branch, notable: n.notable ?? false, mods: perPoint(n.mods),
      trig: n.triggers?.[0] ? { id: n.triggers[0].id, params: triggerParams(n.triggers[0]) } : null,
      sub: n.sub, pos: n.pos, reqAny: n.reqAny ?? null,
      nodeKind: n.vow ? 'vow' : n.notable ? 'notable' : 'small',
      canRefund: refundErr === null, refundErr,
      refundLock: refundWhy && rank > 0 ? { key: refundWhy.key, params: refundWhy.params } : null,
      buyPreview: canBuy ? g.previewChar((x) => withRank(x, n.id, 1)) : null,
      refundPreview: refundErr === null ? g.previewChar((x) => withRank(x, n.id, -1)) : null,
      state: rank > 0 ? 'lit' : canBuy ? 'buyable' : 'locked',
      lock: av.ok ? (c.talentPoints > 0 ? null : { key: 'err.noPoints', params: {} }) : lockReason(av.err ?? 'err.unknown', n, progress, c.tree),
      whatIf: whatIf[n.id] ?? null,
      vow: n.vow ?? null,
      vowParams: n.vow ? vowParams(n.vow) : null,
      trigs: (n.triggers ?? []).map((t) => ({ id: t.id, params: triggerParams(t) })),
    });
  }
  const bag: TreeView['bag'] = [];
  for (const ins of DATA.insignias.insignias) {
    const count = g.eco.balance(`ins:${ins.id}`);
    const used = Object.values(c.insignias).some((p) => p.includes(ins.id));
    if (count <= 0 && !used) continue;
    bag.push({ id: ins.id, count, fits: cls.skills.filter((s) => insigniaFits(ins, s)).map((s) => s.id) });
  }
  return {
    skills: skillViews(g, c),
    points: c.skillPoints + c.talentPoints,
    skillPoints: c.skillPoints,
    talentPoints: c.talentPoints,
    branches: progress.map((b) => ({ ...b, vowIn: Math.max(0, (DATA.classes.treeTiers.at(-1) ?? 0) - b.spent) })),
    vowWarnings: vowWarnings(c),
    talentSpent: g.talentSpent(c),
    skillSpent: g.treeSpent(c) - g.talentSpent(c),
    statTotals: talentTotals(c),
    taken: {
      notables: cls.nodes.filter((n) => n.notable && (c.tree[n.id] ?? 0) > 0).map((n) => n.id),
      vows: cls.nodes.filter((n) => n.vow && (c.tree[n.id] ?? 0) > 0).map((n) => n.id),
    },
    attrPoints: c.attrPoints,
    spent: g.treeSpent(c),
    tiers: DATA.classes.treeTiers,
    rankCap: skillRankCap(c),
    entries,
    loadout: [...c.loadout],
    slotKinds: cls.slotKinds,
    insignias: c.insignias,
    bag,
    presets: PRESETS.filter((p) => p.classId === c.classId).map((p) => p.id),
    preset: c.preset,
    resetCost: g.resetCost(c),
    freeReset: !g.s.freeResetUsed,
    ...attrSuggestView(g, c),
    rankCapNext: rankCapNext(c),
    pointSink: pointSink(g, c),
  };
}

/**
 * A resistência com menos folga (have − need) entre os checks; no empate, a primeira na ordem fogo, frio, raio. É a que
 * a tela de Mapas mostra ao lado de vida e dano (a tela não escolhe nada). null quando o destino não pede resistência.
 */
export function worstRes(checks: readonly CheckResult[]): ResCheckKey | null {
  let worst: CheckResult | null = null;
  for (const k of checks) {
    if (k.key !== 'resFire' && k.key !== 'resCold' && k.key !== 'resLight') continue;
    if (!worst || k.have - k.need < worst.have - worst.need) worst = k;
  }
  return worst ? worst.key as ResCheckKey : null;
}

function zoneCard(g: Game, c: Character, zoneId: string, circle: number): ZoneCard {
  const z = DATA.zoneById.get(zoneId);
  if (!z) throw new Error(`zona ${zoneId}`);
  // Nos Círculos, os checks com o Fervor daquele Círculo: é o que vale no próximo mapa lá (e o aviso antes de ir).
  const content = contentFor(zoneId, circle, g.s.tick, g.s.seed, g.circleZones(), g.fervorOf(c, circle));
  const state: ZoneCard['state'] = circle > 0 ? (!g.circlesAvailable ? 'soon' : c.progress.circles ? 'open' : 'locked')
    : !g.inLimit(zoneId) ? 'soon' : c.progress.cleared.includes(zoneId) ? 'cleared' : g.zoneUnlocked(c, zoneId) ? 'open' : 'locked';
  const checks = g.evaluateChecks(content);
  return {
    zone: zoneId, level: content.level, state, boss: z.boss, biome: z.biome, checks, bonus: content.bonus, worst: worstRes(checks),
    unique: uniqueOdds(g, c, content, z.boss),
  };
}

/** Chance de Abrasado do chefe no conteúdo, pelas mesmas funções do sorteio (o 1º garantido conta como 100%). */
export function uniqueOdds(g: Game, c: Character, content: ContentInfo, boss: string): UniqueOdds | null {
  const src = sourceFor(content, boss);
  const first = firstUnique(g.s, content, c.preset);
  if (first) return { chance: 1, guaranteeIn: 1, ids: [first] };
  if (!src) return null;
  const ids = candidatesAt(src.uniques, content.level);
  if (ids.length === 0) return null;
  return { ...bossUniqueChance(g.s.pity, src), ids };
}

function mapsView(g: Game, c: Character): MapsView {
  const act = DATA.zones.acts[0]?.zones ?? [];
  const lair = DATA.zones.ruptureBoss;
  const lairContent = contentFor(lair.id, 0, g.s.tick, g.s.seed);
  const period = DATA.config.bonusZoneMinutes * 60 * DATA.config.tickRate;
  const current = g.run ? g.run.plan.content : null;
  return {
    campaign: act.map((z) => zoneCard(g, c, z, 0)),
    circlesUnlocked: c.progress.circles && g.circlesAvailable,
    circlesSoon: !g.circlesAvailable,
    circles: DATA.zones.circles.map((ci) => {
      const checks = g.evaluateChecks(contentFor(g.circleZones()[0] ?? 'z1', ci.n, g.s.tick, g.s.seed));
      return {
        n: ci.n, level: ci.level, resPenalty: ci.resPenalty, quant: ci.quant, rarity: ci.rarity,
        ...ruleView(circleRule({ circle: ci.n, lair: false })),
        late: lateView(g, c, ci.n),
        zones: g.circleZones().map((z) => zoneCard(g, c, z, ci.n)), checks, worst: worstRes(checks),
      };
    }),
    bonusGain: { quant: DATA.zones.bonusZone.quant, rarity: DATA.zones.bonusZone.rarity },
    choice: { ...c.mapChoice },
    autoMode: c.autoMode,
    fallbackAfter: DATA.config.autoProgress.fallbackAfter,
    lair: {
      shards: g.eco.balance('shard'), hearts: g.eco.balance('heart'), cost: DATA.events.rupture.heartCost, pending: g.s.pendingLair,
      level: lair.level, checks: g.evaluateChecks(lairContent), auto: c.autoMode === 'advance', wait: c.lairWait,
      unique: uniqueOdds(g, c, lairContent, lair.boss),
    },
    bonusZone: bonusZoneAt(g.s.tick, g.s.seed, g.circleZones()),
    bonusMinutesLeft: Math.ceil((period - (g.s.tick % period)) / DATA.config.tickRate / 60),
    current: current ? { key: current.key, level: current.level, checks: g.evaluateChecks(current) } : null,
    fervor: fervorView(g, c, current?.lair ? null : current?.circle ? current.fervor : null),
  };
}

function fervorView(g: Game, c: Character, running: number | null): FervorView {
  const F = DATA.zones.fervor;
  const n = c.mapChoice.circle;
  const unlocked = c.progress.circles && g.circlesAvailable;
  const zone = g.circleZones()[0] ?? c.mapChoice.zone;
  const points: FervorView['points'] = [];
  for (let f = 0; f <= F.max; f++) {
    const checks = unlocked && n > 0 ? g.evaluateChecks(contentFor(zone, n, g.s.tick, g.s.seed, g.circleZones(), f)) : [];
    points.push({ effect: fervorEffect(f), checks, ok: checks.every((x) => x.ok) });
  }
  return {
    unlocked,
    auto: c.fervor.auto,
    autoActive: c.fervor.auto && c.autoMode === 'advance' && unlocked,
    max: F.max,
    circle: n,
    level: g.fervorOf(c, n),
    running,
    target: unlocked ? g.fervorTarget(c, n) : 0,
    autoCap: unlocked ? g.fervorAutoCap(c, n) : 0,
    below: F.auto.below,
    wait: c.fervor.wait,
    byCircle: DATA.zones.circles.map((ci) => {
      const target = unlocked ? g.fervorTarget(c, ci.n) : 0;
      return { n: ci.n, level: g.fervorOf(c, ci.n), best: c.fervor.best[String(ci.n)] ?? 0, target, autoCap: unlocked ? g.fervorAutoCap(c, ci.n) : 0 };
    }),
    points,
  };
}

/** Crisol: a seleção guardada (`crucibleSet`), validada pela mesma função do comando, e a última fusão. */
function crucibleView(g: Game): CrucibleView {
  const c = g.char;
  const sel = g.crucibleSel;
  const empty: CrucibleView = { sel, eligible: [], affixes: [], preview: null, last: null };
  if (!c) return empty;
  const pieces = g.cruciblePieces(c);
  const base = sel.baseId ? pieces.get(sel.baseId)?.item ?? null : null;
  const inSel = [base, ...sel.donorIds.map((id) => pieces.get(id)?.item ?? null)].filter((x): x is Item => x !== null);
  const keptIds = new Set(sel.keep.map((k) => `${k.itemId}:${k.affixId}`));
  const keptStats = new Set(sel.keep.map((k) => {
    const a = inSel.find((i) => i.id === k.itemId)?.affixes.find((x) => x.id === k.affixId);
    return a ? DATA.affixById.get(a.id)?.stat : undefined;
  }));
  const keepMax = base ? maxAffixes(base.rarity) : 0;
  const chk = base ? checkCrucible(sel, pieces) : null;
  const last = g.crucibleLast;
  const lastItem = last ? pieces.get(last.itemId)?.item : undefined;
  return {
    sel,
    eligible: [...pieces.values()].map(({ item, equipped }) => {
      const reason = pieceReason(item, base, base !== null && item.id !== base.id);
      return { itemId: item.id, equipped, ok: reason === null, reason };
    }),
    affixes: inSel.flatMap((it) => it.affixes.map((a) => {
      const { stat, range } = resolveAffix(a, it);
      const kept = keptIds.has(`${it.id}:${a.id}`);
      const blocked = kept ? null : keptStats.has(stat) ? 'crucible.blocked.stat' : sel.keep.length >= keepMax ? 'crucible.blocked.max' : null;
      return { itemId: it.id, affixId: a.id, stat, tier: a.tier, value: affixValue(a, it), min: range[0], max: range[1], kept, blocked };
    })),
    preview: chk && base ? {
      ok: chk.ok, reason: chk.reason, needsConfirm: chk.needsConfirm, perAffix: chk.perAffix, all: chk.all,
      rolledMin: chk.rolledMin, rolledMax: chk.rolledMax, keepMax: chk.keepMax,
      costs: chk.costs.map((x) => ({ ...x, have: g.eco.balance(x.kind) })),
      families: rerollFamilies(baseOf(base).slot, chk.kept, inSel),
    } : null,
    last: last && lastItem ? { item: itemView(g, lastItem, false), fate: last.fate, delta: last.delta, n: last.n, top: forgeReveal(g, last.before, lastItem).reveal.some((r) => r.top) } : null,
  };
}

/**
 * Filtro: os últimos itens que caíram, cada um pelo filtro em uso (`decideDrop`, a mesma regra do jogo), e o rendimento
 * por hora dessa amostra (itens guardados, ouro das vendas e Cinza dos desmanches; a bolsa cheia fica de fora).
 */
function filterView(g: Game): FilterView {
  const cfg = activeFilter(g.s);
  const recent: FilterView['recent'] = g.recentDrops.map(({ item, better }) => {
    const d = decideDrop(cfg, item, better);
    const tiers = item.affixes.filter((a) => !isFixedMod(a.id)).map((a) => a.tier);
    const tier = tiers.length ? Math.min(...tiers) : null;
    return {
      item: itemView(g, item, false), better, action: d.action, by: d.by, tier, tierCount: tier === null ? 0 : countTierAtMost(item, tier),
      value: d.action === 'sell' ? sellPrice(item) : d.action === 'disenchant' ? ashValue(item) : 0,
    };
  });
  const oldest = g.recentDrops.at(-1);
  const minutes = oldest ? (g.s.tick - oldest.tick) / DATA.config.tickRate / 60 : 0;
  const k = minutes >= 1 ? 60 / minutes : 0;
  const sum = (a: FilterView['recent'][number]['action']) => recent.filter((r) => r.action === a).reduce((acc, r) => acc + r.value, 0);
  return {
    preset: g.s.filter.preset, custom: g.s.filter.custom, presets: Object.keys(DATA.filters.presets), active: cfg, recent, dead: deadConditions(cfg),
    perHour: { keep: Math.round(recent.filter((r) => r.action === 'keep').length * k), gold: Math.round(sum('sell') * k), ash: Math.round(sum('disenchant') * k), minutes: Math.round(minutes) },
  };
}

function benchView(g: Game): BenchView | null {
  const id = g.benchItem;
  const c = g.char;
  if (!id || !c) return null;
  const it = [...c.inventory, ...EQUIP_SLOTS.map((s) => c.equipment[s])].find((x): x is Item => !!x && x.id === id);
  if (!it) return null;
  const pv = craftPreview('reforge', it);
  const pvAsc = craftPreview('ascension', it);
  const slot = EQUIP_SLOTS.find((sl) => c.equipment[sl]?.id === it.id) ?? null;
  const equipped = slot !== null;
  const counts = DATA.items.affixCount;
  const count = it.rarity === 1 ? counts.enchanted : counts.exquisite;
  const last = g.benchLast && g.benchLast.itemId === it.id ? g.benchLast : null;
  return {
    item: itemView(g, it, !equipped),
    equipped,
    recipes: RECIPES.map((r) => {
      const chk = checkCraft(r, it, g.eco);
      const costs = chk.costs.map((x) => ({ ...x, have: g.eco.balance(x.kind) }));
      return { id: r, ok: chk.ok, reason: chk.reason ?? null, costs, needsConfirm: chk.needsConfirm };
    }),
    temper: it.temper < DATA.items.temper.max ? {
      before: baseStats(it), after: baseStats({ ...it, temper: it.temper + 1 }),
      delta: slot ? g.swapDelta(slot, { ...it, temper: it.temper + 1 }) : null,
    } : null,
    // O sorteio novo é uniforme: a chance de sair maior que o atual é 1 − sorteio atual.
    polish: [...it.implicits, ...it.affixes].map((a) => ({ id: a.id, improve: 1 - a.roll })),
    ascension: it.rarity < 2 ? { rarityTo: (it.rarity + 1) as 1 | 2, adds: 1 }
      : it.affixes.length < maxAffixes(2) ? { rarityTo: 2, adds: 1 } : null,
    refine: it.affixes.map((a) => {
      const chk = checkCraft('refine', it, g.eco, a.id);
      return { affixId: a.id, ok: chk.ok, reason: chk.reason ?? null, costs: chk.costs.map((x) => ({ ...x, have: g.eco.balance(x.kind) })), toTier: a.tier - 1 };
    }),
    maxAffixes: maxAffixes(it.rarity),
    heatCost: { refine: DATA.economy.recipes.refine.heat, clamp: DATA.economy.recipes.clamp.heat },
    reforge: it.rarity === 0 ? null : { lose: it.affixes.length, min: Math.min(count[0], maxAffixes(it.rarity)), max: Math.min(count[1], maxAffixes(it.rarity)) },
    last: last ? { recipe: last.recipe, before: itemView(g, last.before, !equipped), dps: last.dps, ehp: last.ehp, delta: last.delta, n: last.n, ...forgeReveal(g, last.before, it) } : null,
    preview: {
      bestTier: pv.bestTier,
      tiers: pv.tiers,
      pool: (it.rarity === 0 ? pvAsc.pool : pv.pool).map((p) => ({ id: p.id, stat: (DATA.affixById.get(p.id)?.stat ?? 'life') as StatKey, chance: p.chance })),
    },
  };
}

/**
 * O que pede atenção em cada janela: ponto livre, Insígnia guardada que cabe num encaixe livre de skill equipada,
 * item melhor na bolsa, bolsa cheia. (Antes a UI só olhava pontos e melhorias; as Insígnias ficavam paradas.)
 */
export function attention(g: Game, c: Character, hasUpgrade: boolean): StateSnapshot['attention'] {
  const a: StateSnapshot['attention'] = {};
  if (c.attrPoints > 0) a.character = 'dot';
  const freeSocket = c.loadout.some((sid) => {
    if (!sid) return false;
    const pair = c.insignias[sid] ?? [null, null];
    if (pair[0] && pair[1]) return false;
    const def = skillDef(sid);
    return DATA.insignias.insignias.some((ins) => g.eco.balance(`ins:${ins.id}`) > 0 && insigniaFits(ins, def));
  });
  // cada ponto acende a tela onde ele entra: o de skill só se alguma skill sobe (o que espera o teto do nível não pisca)
  const cls = classOf(c);
  if ((c.skillPoints > 0 && cls.skills.some((s) => g.nodeAvailability(c, s.id).ok)) || freeSocket) a.skills = 'dot';
  if (c.talentPoints > 0 && cls.nodes.some((n) => g.nodeAvailability(c, n.id).ok)) a.talents = 'dot';
  if (hasUpgrade) a.inventory = 'good';
  else if (c.inventory.length >= DATA.config.inventorySize) a.inventory = 'warn';
  return a;
}

function guideView(g: Game): StateSnapshot['guide'] {
  // o balão espera a resposta de "Como você quer jogar?" (uma coisa por vez no começo)
  if (playStyleAsk(g.s, g.char !== null)) return null;
  const st = g.onboardingStep();
  if (!st) return null;
  const first = g.s.onboarding.done.length === 0;
  // "Ponto de skill" com nenhuma skill podendo subir (rank máximo do nível): o ponto só entra nos Talentos (teste do
  // usuário, 2026-12-10: o guia mandava para Skills e a marca estava trancada)
  if (st.id === 'skills' && g.char && pointSink(g, g.char) === 'talents') return { id: 'skillsTalents', target: 'talents', first };
  return { id: st.id, target: st.target, first };
}

/** Para onde levar o jogador com pontos livres (TreeView.pointSink): cada ponto só entra no lugar do tipo dele. */
function pointSink(g: Game, c: Character): TreeView['pointSink'] {
  const cls = classOf(c);
  if (c.skillPoints > 0 && cls.skills.some((s) => g.nodeAvailability(c, s.id).ok)) return 'skills';
  if (c.talentPoints > 0 && cls.nodes.some((n) => g.nodeAvailability(c, n.id).ok)) return 'talents';
  return null;
}

function automationView(g: Game): StateSnapshot['automation'] {
  const view = (key: Automation) => ({ unlocked: automationUnlocked(g.s, key), ...automationProgress(g.s, key) });
  return { autoEquip: view('autoEquip'), autoAllocate: view('autoAllocate'), autoForge: view('autoForge'), autoHeart: view('autoHeart'), autoShop: view('autoShop') };
}

type Objective = StateSnapshot['objective'];

function goal(key: string, params: Objective['params'] = {}, extra: Partial<Omit<Objective, 'key' | 'params'>> = {}): Objective {
  return { key, params, missing: [], bar: null, short: false, hint: null, paths: null, ...extra };
}

/** Objetivo principal: a próxima zona ou o próximo Círculo, com o que falta nos checks (auditoria de diversão, D5). */
function mainObjective(g: Game, c: Character): Objective {
  if (g.s.pendingLair) return goal('obj.lair');
  const next = (DATA.zones.acts[0]?.zones ?? []).find((z) => !c.progress.cleared.includes(z));
  // Zona fora desta versão não vira objetivo: o jogador não teria como cumprir.
  if (next && g.inLimit(next)) {
    const z = DATA.zoneById.get(next);
    const missing = g.readiness(contentFor(next, 0, g.s.tick, g.s.seed, g.circleZones())).missing;
    const there = c.mapChoice.zone === next;
    // A próxima área segura o herói onde ele está (teste do usuário, 1b): diz para onde vai, o que falta e o que fazer.
    // Antes o objetivo dizia "explore o Salão" ao herói preso no Pátio, porque ele ainda não tinha mapa no Salão.
    if (missing.length && !there) return held(g, c, 'obj.zoneHeld', { zone: next }, missing);
    // Na área, antes do mapa do chefe: explorar, com a contagem até ele aparecer.
    const seen = c.progress.zoneMaps[next] ?? 0;
    if (there && z?.bossFromMap && seen < z.bossFromMap - 1) {
      return goal('obj.zoneScout', { zone: next, boss: z.boss, n: seen + 1, need: z.bossFromMap });
    }
    return goal('obj.zone', { zone: next, boss: z?.boss ?? '', level: z?.level ?? 0 }, { missing });
  }
  // Campanha da versão vencida: os Círculos abrem (a zona seguinte, fora da versão, não vira objetivo).
  if (!c.progress.circles || !g.circlesAvailable) return goal('obj.versionDone');
  const nextCircle = DATA.zones.circles.find((x) => x.n > c.mapChoice.circle);
  if (nextCircle) {
    const zones = g.circleZones();
    const zone = zones.includes(c.mapChoice.zone) ? c.mapChoice.zone : zones[0] ?? 'z1';
    const n = nextCircle.n;
    const missing = g.readiness(contentFor(zone, n, g.s.tick, g.s.seed, zones)).missing;
    if (missing.length) return held(g, c, 'obj.circle', { n }, missing);
    if (c.autoMode !== 'advance') return goal('obj.circleManual', { n });
    // Pronto: o avanço automático sobe depois de N mapas seguidos sem morrer (a barra anda a cada mapa).
    const need = DATA.config.autoProgress.advanceAfter;
    const have = Math.min(c.streak, need);
    return goal('obj.circleReady', { n, maps: Math.max(1, need - have) }, { bar: { have, need } });
  }
  if (g.eco.balance('heart') > 0) return goal('obj.useHeart');
  const cost = DATA.events.rupture.heartCost;
  return goal('obj.shards', { have: g.eco.balance('shard'), need: cost }, { bar: { have: Math.min(g.eco.balance('shard'), cost), need: cost } });
}

/** Primeiro equipado que dá para forjar agora (Ascensão com Pedra na bolsa; Têmpera se as ordens de forja não fazem). */
function forgeable(g: Game, c: Character): { slot: string; recipe: 'ascension' | 'temper' } | null {
  for (const slot of EQUIP_SLOTS) {
    const it = c.equipment[slot];
    if (!it) continue;
    if (checkCraft('ascension', it, g.eco).ok) return { slot, recipe: 'ascension' };
    if (!g.autoOn('autoForge') && checkCraft('temper', it, g.eco).ok) return { slot, recipe: 'temper' };
  }
  return null;
}

/**
 * O que dá para fazer agora para passar nos checks que seguram o herói (teste do usuário, 1b), na ordem do que mais ajuda:
 * equipar a peça melhor da bolsa, distribuir pontos, forjar um equipado, achar peça para um espaço vazio, buscar a
 * resistência que falta; sem nada disso, jogar mais mapas (cada nível dá vida e dano).
 */
function heldHint(g: Game, c: Character, missing: readonly Need[], benchShown: boolean): Objective['hint'] {
  const better = c.inventory.find((it) => g.isBetter(it));
  if (better) return { key: 'hint.equip', params: { slot: g.compare(better).slot } };
  const points = c.attrPoints + c.skillPoints;
  if (points > 0) return { key: 'hint.points', params: { n: points } };
  // Com o caminho da Bancada à parte, a dica principal não repete a forja.
  const forge = !benchShown && g.unlockedTabs(c).has('bench') ? forgeable(g, c) : null;
  if (forge) return { key: forge.recipe === 'ascension' ? 'hint.ascend' : 'hint.temper', params: { slot: forge.slot } };
  const empty = EQUIP_SLOTS.find((slot) => !c.equipment[slot]);
  if (empty) return { key: 'hint.empty', params: { slot: empty } };
  const res = missing.find((m) => m.key === 'resFire' || m.key === 'resCold' || m.key === 'resLight');
  if (res) return { key: 'hint.res', params: { res: res.key } };
  return { key: 'hint.play', params: {} };
}

type Paths = NonNullable<Objective['paths']>;

/** O objetivo de quem os checks seguram: o que falta, a dica e os caminhos da Bancada e do Mercador. */
function held(g: Game, c: Character, key: string, params: Objective['params'], missing: Need[]): Objective {
  const paths = heldPaths(g, c, missing);
  return goal(key, params, { missing, hint: heldHint(g, c, missing, !!paths?.bench), paths });
}

/** Vida ou DPS, o que estiver mais longe do check (em proporção); null quando nenhum dos dois falta. */
function lackingStat(missing: readonly Need[]): 'life' | 'dps' | null {
  const short = missing.filter((m): m is Need & { key: 'life' | 'dps' } => m.key === 'life' || m.key === 'dps')
    .toSorted((a, b) => (b.need - b.have) / b.need - (a.need - a.have) / a.need);
  return short[0]?.key ?? null;
}

/**
 * Os caminhos para ficar mais forte no que falta (teste do usuário: "na reforja você pode melhorar seus itens, ou
 * comprando no NPC"). Só com a Bancada e o Mercador já abertos (os dois abrem juntos). Na Bancada, a Reforja quando há
 * Martelo, senão a Têmpera quando há Cinza, senão a Ascensão quando há Pedra; a Reforja e a Ascensão vão na peça que menos
 * contribui para o stat, a Têmpera na que mais sobe a Vida ou o DPS que faltam com um nível (sem nenhuma, não é citada). No Mercador, a peça à venda que cabe no ouro e mais soma.
 */
function heldPaths(g: Game, c: Character, missing: readonly Need[]): Paths | null {
  const stat = lackingStat(missing);
  if (!stat) return null;
  if (!g.unlockedTabs(c).has('bench')) return { bench: null, shop: null, best: null };
  const statsWith = (equipment: Character['equipment']) => {
    const st = computeStats(c, { equipment });
    return { life: st.life, dps: mainDps(st, loadoutSkills(c)[0] ?? null) };
  };
  const value = (equipment: Character['equipment']): number => statsWith(equipment)[stat];
  const base = statsWith(c.equipment);
  // Quanto uma troca sobe, somando o que falta em Vida e em DPS (cada um em proporção ao que o check pede).
  const raises = (equipment: Character['equipment']): number => {
    const next = statsWith(equipment);
    return missing.reduce((n, m) => (m.key === 'life' || m.key === 'dps' ? n + (next[m.key] - base[m.key]) / m.need : n), 0);
  };
  const bench = benchPath(g, c, value, raises);
  const shop = shopPath(g, c, stat, value, value(c.equipment));
  // O melhor caminho (o celular mostra só ele): a compra que cobre sozinha o que falta; senão a Bancada com material; senão
  // a compra que houver; senão, de onde vem o material.
  const need = missing.find((m) => m.key === stat)!;
  const best = shop && shop.gain >= need.need - need.have ? 'shop' : bench?.tool ? 'bench' : shop ? 'shop' : bench ? 'bench' : null;
  return { bench, shop, best };
}

function benchPath(g: Game, c: Character, value: (eq: Character['equipment']) => number, raises: (eq: Character['equipment']) => number): Paths['bench'] {
  const now = value(c.equipment);
  const worn = EQUIP_SLOTS.flatMap((slot) => (c.equipment[slot] ? [{ slot, it: c.equipment[slot] }] : []));
  const pick = (recipe: 'reforge' | 'temper' | 'ascension', score: (w: (typeof worn)[number]) => number) =>
    worn.filter((w) => checkCraft(recipe, w.it, g.eco).ok).map((w) => ({ ...w, score: score(w) })).toSorted((a, b) => b.score - a.score)[0];
  // Quanto menos a peça soma hoje, mais vale refazê-la.
  const weakest = (w: (typeof worn)[number]) => value({ ...c.equipment, [w.slot]: undefined }) - now;
  const tempered = (w: (typeof worn)[number]) => raises({ ...c.equipment, [w.slot]: { ...w.it, temper: w.it.temper + 1 } });
  const reforge = pick('reforge', weakest);
  if (reforge) return { tool: 'reforge', itemId: reforge.it.id, slot: reforge.slot, have: g.eco.balance('reforge') };
  const temper = pick('temper', tempered);
  if (temper && temper.score > 0) return { tool: 'temper', itemId: temper.it.id, slot: temper.slot, have: g.eco.balance('ash') };
  const ascension = pick('ascension', weakest);
  if (ascension) return { tool: 'ascension', itemId: ascension.it.id, slot: ascension.slot, have: g.eco.balance('ascension') };
  return g.eco.balance('reforge') === 0 && g.eco.balance('ascension') === 0 ? { tool: null } : null;
}

function shopPath(g: Game, c: Character, stat: 'life' | 'dps', value: (eq: Character['equipment']) => number, now: number): Paths['shop'] {
  const gold = g.eco.balance('gold');
  const forSale = shopAreas(g, c).flatMap((area) => stockOf(g.s, area).filter((e) => !e.bought)
    .map((e) => ({ src: 'stock' as const, area: area.key, index: e.index, price: e.price, item: e.item })));
  const wanderer = (g.wanderer()?.offers ?? []).flatMap((o) => (!o.bought && o.item
    ? [{ src: 'wanderer' as const, area: '', index: o.index, price: o.price, item: o.item }] : []));
  let best: (typeof forSale[number] | typeof wanderer[number]) & { gain: number; slot: EquipSlot } | null = null;
  for (const sale of [...forSale, ...wanderer]) {
    if (sale.price > gold) continue;
    for (const slot of equipSlotsFor(slotOf(sale.item))) {
      const gain = Math.round(value({ ...c.equipment, [slot]: sale.item }) - now);
      if (gain > 0 && (!best || gain > best.gain)) best = { ...sale, gain, slot };
    }
  }
  return best ? { src: best.src, area: best.area, index: best.index, price: best.price, stat, gain: best.gain, item: itemView(g, best.item, false) } : null;
}

/** Metas curtas: o que dá para fazer agora com o que o jogador já tem (Covil, Insígnia, forja). */
function shortGoals(g: Game, c: Character): Objective[] {
  const tabs = g.unlockedTabs(c);
  const out: Objective[] = [];
  const cost = DATA.events.rupture.heartCost;
  const shards = g.eco.balance('shard');
  const hearts = g.eco.balance('heart');
  if (tabs.has('league') && (hearts > 0 || shards >= cost)) {
    const lair = contentFor(DATA.zones.ruptureBoss.id, 0, g.s.tick, g.s.seed);
    out.push(goal(hearts > 0 ? 'obj.short.lairReady' : 'obj.short.heart', { have: shards, need: cost, hearts },
      { missing: g.readiness(lair).missing, short: true }));
  }
  if (tabs.has('skills') && g.hasFittingInsignia(c)) out.push(goal('obj.short.socket', {}, { short: true }));
  const forge = tabs.has('bench') ? forgeable(g, c) : null;
  if (forge) out.push(goal('obj.short.forge', { slot: forge.slot }, { short: true }));
  return out;
}

/**
 * O objetivo da tela: o principal, alternando a cada mapa com as metas curtas quando há o que fazer. Antes só havia o
 * principal, e ele ficava até 5 h com o mesmo texto (auditoria de diversão, D5).
 */
function objective(g: Game, c: Character): Objective {
  const main = mainObjective(g, c);
  // Preso por checks da próxima área: a explicação fica na tela (a dica já diz o que fazer, inclusive forjar).
  if (g.s.pendingLair || main.key === 'obj.zoneHeld') return main;
  const all = [main, ...shortGoals(g, c)];
  return all[g.s.mapCounter % all.length] ?? main;
}

function merchantView(g: Game): StateSnapshot['merchant'] {
  const w = g.wanderer();
  if (!w) return null;
  return {
    offers: w.offers.map((o) => ({ index: o.index, kind: o.kind, item: o.item ? itemView(g, o.item, true) : null, amount: o.amount, price: o.price, bought: o.bought })),
    mapsLeft: w.mapsLeft,
    left: w.offers.filter((o) => !o.bought).length,
  };
}

/** Estoque do Mercador: a área escolhida na tela (ou a atual), com preço, comparação e quando renova. */
function shopView(g: Game, c: Character): StateSnapshot['shop'] {
  const areas = shopAreas(g, c);
  const has = (k: string) => areas.some((a) => a.key === k);
  const cur = currentAreaKey(c);
  const chosen = g.shopArea;
  const key = chosen !== null && has(chosen) ? chosen : has(cur) ? cur : areas[0]?.key ?? cur;
  const area = areas.find((a) => a.key === key);
  return {
    areas: areas.map((a) => ({ key: a.key, level: a.level })),
    area: key,
    items: area ? stockOf(g.s, area).map((e) => ({ index: e.index, price: e.price, bought: e.bought, item: itemView(g, e.item, true) })) : [],
    refreshIn: DATA.economy.shop.refreshMaps - g.s.shop.maps,
    shelf: {
      // "Cabe em": as skills da barra que aceitam a oferta, pela mesma regra dos encaixes (insigniaFits)
      offers: shelfOffers(g.s, c).map((id) => {
        const ins = DATA.insigniaById.get(id)!;
        const fits = loadoutSkills(c).filter((r): r is NonNullable<typeof r> => r !== null && insigniaFits(ins, r.def)).map((r) => r.def.id);
        return { id, family: ins.family, params: insigniaParams(id), fits };
      }),
      price: DATA.economy.insigniaShelf.price, sold: g.s.shop.shelfAt === c.stats.maps,
    },
    gamble: area ? {
      price: gamblePrice(area), left: DATA.economy.gamble.perArea - (g.s.shop.gambles[area.key] ?? 0), max: DATA.economy.gamble.perArea,
      chances: gambleChances(area, g.s), slots: Object.keys(DATA.items.slotWeights) as SlotId[],
      exquisiteIn: exquisiteIn(g.s, area),
      exquisiteAt: DATA.economy.gamble.exquisite.guaranteeAt,
      last: g.gambleLast ? { item: itemView(g, g.gambleLast.item, true), n: g.gambleLast.n } : null,
      // Com o Abrasado (especificação 3.11): a tabela muda por espaço, e a linha dele diz "garantido em até N apostas".
      bySlot: Object.fromEntries((Object.keys(DATA.items.slotWeights) as SlotId[]).map((sl) => [sl, {
        chances: gambleChances(area, g.s, sl), uniqueGuaranteeIn: gambleUniqueChance(g.s, sl, area.level).guaranteeIn,
      }])),
    } : null,
  };
}

/** Trocas do Mercador: taxa, quanto o jogador tem e quantas trocas dá para fazer agora. */
function tradesView(g: Game): StateSnapshot['trades'] {
  const rate = (id: StateSnapshot['trades']['rates'][number]['id'], from: string, give: number, to: string, get: number) => {
    const have = g.eco.balance(from);
    return { id, from, give, to, get, have, max: Math.floor(have / give) };
  };
  const give = DATA.economy.insigniaTrade.give;
  return {
    rates: [
      rate('shardHeart', 'shard', DATA.events.rupture.heartCost, 'heart', 1),
      ...DATA.economy.trades.map((x) => rate(x.id, x.from, x.give, x.to, x.get)),
    ],
    insignia: {
      give,
      owned: DATA.insignias.insignias.map((x) => ({ id: x.id, count: g.eco.balance(`ins:${x.id}`) }))
        .filter((x) => x.count > 0).map((x) => ({ ...x, max: Math.floor(x.count / give) })),
      all: DATA.insignias.insignias.map((x) => ({ id: x.id, family: x.family })),
    },
  };
}

/** Regra do Círculo para a janela de Mapas: id e números do texto. */
/** A segunda regra do Círculo e quantos mapas faltam para ela. */
function lateView(g: Game, c: Character, circle: number): MapsView['circles'][number]['late'] {
  const r = lateRule({ circle, lair: false });
  return r ? { rule: r.id, ruleParams: ruleParams(r), mapsLeft: g.lateMapsLeft(c, circle) } : null;
}

function ruleView(r: CircleRuleDef | null): { rule: string | null; ruleParams: Record<string, number> } {
  return r ? { rule: r.id, ruleParams: ruleParams(r) } : { rule: null, ruleParams: {} };
}

export function buildState(g: Game, toasts: StateSnapshot['toasts']): StateSnapshot {
  const c = g.char;
  const tr = DATA.config.tickRate;
  const recent = c?.recentMaps ?? [];
  const totTicks = recent.reduce((s, m) => s + m.ticks, 0);
  const hours = totTicks / tr / 3600;
  const inventory = c ? c.inventory.map((it) => itemView(g, it, true)) : [];
  const plan = c ? upgradePlanOf(g, c, inventory.some((i) => i.cmp?.better)) : [];
  const equipment: StateSnapshot['equipment'] = {};
  if (c) for (const s of EQUIP_SLOTS) { const it = c.equipment[s]; if (it) equipment[s] = itemView(g, it, false); }
  return {
    rev: g.rev,
    burst: { record: g.s.era.burst.record, first20: g.s.era.burst.first20Tick !== null },
    tick: g.s.tick,
    characters: g.s.characters.map((x) => ({ id: x.id, name: x.name, classId: x.classId, level: x.level, active: x.id === g.s.active, zone: x.mapChoice.zone, circle: x.mapChoice.circle })),
    canSkipCampaign: g.s.campaignDone,
    maxCharacters: DATA.config.maxCharacters,
    char: c ? {
      id: c.id, name: c.name, classId: c.classId, level: c.level, xp: Math.floor(c.xp), xpNext: xpToNext(c.level),
      ai: c.ai, autoMode: c.autoMode, kills: c.stats.kills, deaths: c.stats.deaths, maps: c.stats.maps,
      bagSold: c.bagSold,
    } : null,
    legend: { level: g.s.legend.level, xp: Math.floor(g.s.legend.xp), next: legendXpToNext(g.s.legend.level), points: g.s.legend.points },
    wallet: { ...g.s.wallet },
    inventory,
    inventorySize: DATA.config.inventorySize,
    equipment,
    chest: g.s.chest.map((tab) => tab.map((it) => itemView(g, it, !!c))),
    chestTabSize: DATA.config.chestTabSize,
    stats: c ? statsView(g, c) : null,
    tree: c ? treeView(g, c) : null,
    maps: c ? mapsView(g, c) : null,
    tabs: c ? [...g.unlockedTabs(c)] : [],
    objective: c ? objective(g, c) : goal('obj.create'),
    filter: filterView(g),
    settings: { ...g.s.settings },
    trash: g.s.trash.map((t, index) => ({ index, items: t.items.map((it) => itemView(g, it, false)), action: t.action, got: t.got })),
    bagMarked: c ? bagMarkedView(g, c) : null,
    bench: benchView(g),
    compare: c ? compareView(g, c, plan) : null,
    crucible: crucibleView(g),
    vendor: DATA.economy.vendor.map((v) => ({ id: v.id, price: v.price })),
    disenchantBatch: c ? ([0, 1] as const).map((r) => {
      const v = batchVictims(c, r);
      return { rarityMax: r, count: v.length, ash: v.reduce((n, it) => n + ashValue(it), 0), locked: batchLocked(c, r) };
    }) : [],
    trades: tradesView(g),
    merchant: merchantView(g),
    shop: c ? shopView(g, c) : { areas: [], area: '', items: [], refreshIn: DATA.economy.shop.refreshMaps, shelf: { offers: [], price: DATA.economy.insigniaShelf.price, sold: false }, gamble: null },
    toasts,
    death: g.death,
    potions: c ? potionsView(g.stats()) : null,
    report: g.lastReport,
    telemetry: {
      killsPerHour: hours > 0 ? Math.round(recent.reduce((s, m) => s + m.kills, 0) / hours) : 0,
      xpPerHour: hours > 0 ? Math.round(recent.reduce((s, m) => s + m.xp, 0) / hours) : 0,
      goldPerHour: hours > 0 ? Math.round(recent.reduce((s, m) => s + m.gold, 0) / hours) : 0,
      avgMapSeconds: recent.length ? Math.round(totTicks / recent.length / tr) : 0,
      deathRate: recent.length ? recent.filter((m) => m.died).length / recent.length : 0,
      samples: recent.length,
    },
    upgrades: plan.length,
    upgradesAuto: g.autoOn('autoEquip'),
    upgradePlan: plan,
    attention: c ? attention(g, c, inventory.some((i) => i.cmp?.better)) : {},
    guide: guideView(g),
    automation: automationView(g),
    playStyle: {
      mode: g.s.onboarding.playStyle, ask: playStyleAsk(g.s, g.char !== null), reminder: g.playReminder && g.char !== null,
      never: g.s.onboarding.playNotice.never, ...playStyleNow(g.s),
    },
    shopListLimits: {
      insigniaKeep: DATA.economy.shopList.insigniaKeep, shardReserve: DATA.economy.shopList.shardReserve,
      ...DATA.economy.shopList.materialKeep, spendPct: Math.round((1 - DATA.economy.shopList.keepGold) * 100),
      shelfPrice: DATA.economy.insigniaShelf.price, shelfGain: Math.round(DATA.economy.shopList.shelfMinGain * 100),
    },
    seenTips: [...g.s.seenTips],
  };
}

/** A prévia do lote marcado na bolsa: o que rende e o que pede confirmação (a tela não calcula ouro nem Cinza). */
function bagMarkedView(g: Game, c: Character): BagMarkedView | null {
  const items = g.markedItems(c);
  if (items.length === 0) return null;
  const sum = (list: Item[]) => ({ gold: list.reduce((n, it) => n + sellPrice(it), 0), ash: list.reduce((n, it) => n + ashValue(it), 0) });
  const risky = items.map((it) => ({ id: it.id, why: g.bagRisk(it) })).filter((r) => r.why.length > 0);
  const safe = items.filter((it) => !risky.some((r) => r.id === it.id));
  return { ids: items.map((i) => i.id), ...sum(items), risky, safe: { count: safe.length, ...sum(safe) } };
}
