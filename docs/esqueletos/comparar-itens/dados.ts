// Números do esqueleto da comparação (docs/esqueletos/comparar-itens.html), tirados do jogo de verdade: uma heroína,
// uma build (Golpe Cortante com a Insígnia de conversão em fogo, Redemoinho na vaga de área), na zona 5. Para cada peça da
// bolsa e cada espaço possível: o que o jogo diz hoje (compare, upgradePlan) e o efeito na build (DPS de cada skill
// contra a zona, vida, Defesa, resistências, vida contra o dano da zona, recuperação). O veredito novo segue a proposta
// (docs/propostas/comparar-itens.md, A4): os limites ficam aqui só para o esqueleto.
// Rode na raiz: npx tsx docs/esqueletos/comparar-itens/dados.ts   (escreve dados.json ao lado)
import { writeFileSync } from 'node:fs';
import { Game, newGameState } from '../../../src/sim/game';
import { affixValue, generateItem, resolveAffix } from '../../../src/sim/items';
import { computeEhp, computeStats, effectiveRes, type HeroStats } from '../../../src/sim/stats';
import { attackTime, critFactor, hitDamage, loadoutSkills, mainDps, packetTotal, type ResolvedSkill } from '../../../src/sim/skills';
import { mitigate } from '../../../src/sim/ailments';
import { DATA } from '../../../src/sim/data';
import type { EquipSlot, Item } from '../../../src/sim/state';
import pt from '../../../src/i18n/pt-BR.json';

const T = pt as Record<string, string>;
const tx = (k: string, p: Record<string, string | number> = {}) => (T[k] ?? k).replace(/\{(\w+)\}/g, (_, x: string) => String(p[x] ?? `{${x}}`));
const dec = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

let n = 0;
function peca(baseId: string, afixos: [string, number, number][], id?: string): Item {
  n++;
  const it = generateItem({ id: id ?? `p${n}`, seed: 2000 + n, ilvl: 14, rarity: afixos.length >= 3 ? 2 : 1, baseId, src: 'esqueleto', tick: 0, era: 1 });
  it.affixes = afixos.map(([aid, tier, roll]) => ({ id: aid, tier, roll }));
  return it;
}
function parecida(velha: Item, afixos: [string, number, number][], id: string): Item {
  const it = peca(velha.baseId, afixos, id);
  it.implicits = structuredClone(velha.implicits);
  return it;
}

const g = new Game(newGameState(7), { zoneLimit: Infinity });
if (!g.apply({ type: 'createChar', name: 'Isolde', skipCampaign: false }).ok) throw new Error('createChar');
const c = g.char!;
c.level = 14;
c.attrs = { str: 30, dex: 20, int: 10, vit: 25 };
c.mapChoice = { zone: 'z5', circle: 0 };
c.tree.cleave = 5;
c.tree.whirlwind = 4;
c.tree.warcry = 2;
c.loadout = ['cleave', 'whirlwind', 'warcry', null];
c.insignias.cleave = ['conv_fire', null];
c.equipment = {
  weapon: peca('broadsword', [['wpnPhysInc', 4, 0.5], ['physAdd', 4, 0.5], ['fireInc', 4, 0.4]], 'v-arma'),
  shield: peca('buckler', [['life', 4, 0.5], ['armor', 4, 0.5]], 'v-escudo'),
  helm: peca('iron_helm', [['rankArea', 4, 0.5], ['armor', 4, 0.5]], 'v-elmo'),
  chest: peca('chainmail', [['life', 4, 0.5], ['armor', 4, 0.5]], 'v-peito'),
  gloves: peca('gauntlets', [['life', 4, 0.5], ['armor', 4, 0.5]], 'v-luvas'),
  boots: peca('greaves', [['life', 4, 0.5], ['resCold', 4, 0.5], ['resLight', 4, 0.5]], 'v-botas'),
  belt: peca('leather_belt', [['life', 4, 0.5], ['armor', 4, 0.5]], 'v-cinto'),
  amulet: peca('onyx_amulet', [['firePen', 4, 0.7], ['fireInc', 4, 0.5], ['resAll', 4, 0.5]], 'v-amuleto'),
  ring1: peca('iron_ring', [['resFire', 4, 1], ['life', 4, 0.3]], 'v-anel1'),
  ring2: peca('iron_ring', [['lifeLeech', 4, 0.8], ['lifeOnKill', 4, 0.8], ['resCold', 4, 0.5]], 'v-anel2'),
};
const eq = c.equipment;
c.inventory = [
  parecida(eq.ring1!, [['life', 4, 0.8], ['resCold', 4, 1], ['resLight', 4, 1]], 'b-anel-frio'),
  parecida(eq.amulet!, [['fireInc', 4, 0.9], ['physInc', 4, 0.6], ['resAll', 4, 0.5]], 'b-amuleto'),
  parecida(eq.helm!, [['life', 4, 0.6], ['armor', 4, 0.5]], 'b-elmo'),
  parecida(eq.ring2!, [['life', 4, 0.7], ['resCold', 4, 0.5]], 'b-anel-vida'),
  parecida(eq.weapon!, [['wpnPhysInc', 4, 0.9], ['physAdd', 4, 0.8], ['fireInc', 4, 0.7]], 'b-arma'),
  parecida(eq.boots!, [['life', 4, 0.2], ['resCold', 4, 0.2]], 'b-botas'),
];

const content = g.currentContent();
const zone = DATA.zones.zones.find((z) => z.id === 'z5')!;
const monDef = (id: string) => [...DATA.monsters.kinds, ...DATA.monsters.bosses].find((m) => m.id === id)!;
const familias = zone.families.map(monDef);
const chefe = monDef(zone.boss);
const resDe = (m: { res?: Partial<Record<'fire' | 'cold' | 'light', number>> }) => ({ fire: m.res?.fire ?? 0, cold: m.res?.cold ?? 0, light: m.res?.light ?? 0 });

function dpsContra(st: HeroStats, s: ResolvedSkill, res: { fire: number; cold: number; light: number }): number {
  const pk = mitigate(hitDamage(st, s, { furyHigh: true }), 0, { fire: res.fire - st.pen.fire, cold: res.cold - st.pen.cold, light: res.light - st.pen.light });
  return (packetTotal(pk) * critFactor(st)) / attackTime(st, s);
}

/** O que a comparação mostra da build com o equipamento atual de `c`. */
function ficha() {
  const st = computeStats(c, {});
  const skills = loadoutSkills(c);
  const ehp = computeEhp(st, content.level, content.resPenalty);
  // a mistura de dano da zona: o tipo de cada família (pesos iguais) e o chefe à parte
  const tipos = familias.map((m) => m.dmgType);
  const peso = (t: string) => tipos.filter((x) => x === t).length / tipos.length;
  const taken = { phys: ehp.total > 0 ? 1 / ehp.phys : 0, fire: 1 / ehp.fire, cold: 1 / ehp.cold, light: 1 / ehp.light };
  const ehpZona = 1 / (peso('phys') * taken.phys + peso('fire') * taken.fire + peso('cold') * taken.cold + peso('light') * taken.light);
  const W = DATA.config.whatIf;
  const s0 = skills[0];
  const porSeg = st.lifeRegen + (st.leech / 100) * (s0 ? mainDps(st, s0) : 0) + W.killsPerSecond * st.lifeOnKill;
  return {
    dano: Math.round(s0 ? mainDps(st, s0) : 0),
    vida: Math.round(st.life),
    defesa: ehp.total,
    skills: skills.flatMap((s, slot) => (s && s.def.tags.includes('attack') ? [{
      id: s.def.id, nome: tx(`skill.${s.def.id}`), vaga: slot, rank: s.rank,
      ficha: Math.round(mainDps(st, s)),
      zona: Math.round(familias.reduce((a, m) => a + dpsContra(st, s, resDe(m)), 0) / familias.length),
      chefe: Math.round(dpsContra(st, s, resDe(chefe))),
    }] : [{ id: s?.def.id ?? null, nome: s ? tx(`skill.${s.def.id}`) : null, vaga: slot, rank: s?.rank ?? 0, ficha: null, zona: null, chefe: null }])),
    res: { fire: effectiveRes(st, 'fire', content.resPenalty), cold: effectiveRes(st, 'cold', content.resPenalty), light: effectiveRes(st, 'light', content.resPenalty) },
    ehpZona: Math.round(ehpZona),
    recupera: Math.round(porSeg * 10) / 10,
  };
}

function afixos(it: Item) {
  return [...it.implicits, ...it.affixes].map((a) => {
    const { stat } = resolveAffix(a, it);
    const v = affixValue(a, it);
    return { stat, v, texto: tx(`stat.${stat}`, { v: dec(v) }), pct: (T[`stat.${stat}`] ?? '').includes('{v}%'), fixo: a.id.startsWith('fx') };
  });
}
const vista = (it: Item) => ({ id: it.id, base: it.baseId, nome: tx(`base.${it.baseId}`), raridade: it.rarity, nivel: it.ilvl, afixos: afixos(it) });

const antes = ficha();
const plano = g.upgradePlan();
const pecas = c.inventory.map((it) => {
  const cmp = g.compare(it);
  const espacos = (it.baseId.includes('ring') ? ['ring1', 'ring2'] : [Object.entries(eq).find(([, v]) => v && DATA.baseById.get(v.baseId)?.slot === DATA.baseById.get(it.baseId)?.slot)![0]]) as EquipSlot[];
  const contra = espacos.map((slot) => {
    const velha = eq[slot]!;
    eq[slot] = it;
    const depois = ficha();
    eq[slot] = velha;
    return { slot, vestido: vista(velha), depois };
  });
  return {
    item: vista(it),
    jogoHoje: { melhor: cmp.gain > 0.005, slot: cmp.slot, dps: cmp.dps, ehp: cmp.ehp, trocaAutomatica: plano.some((p) => p.itemId === it.id) },
    contra,
  };
});

const zonaInfo = {
  nome: tx('zone.z5'), nivel: content.level,
  familias: familias.map((m) => ({ id: m.id, nome: tx(`mon.${m.id}`), dano: m.dmgType, res: resDe(m) })),
  chefe: { id: chefe.id, nome: tx(`mon.${chefe.id}`), dano: chefe.dmgType, res: resDe(chefe) },
  pede: content.checks,
};
const espacoNome = Object.fromEntries(Object.keys(eq).map((k) => [k, tx(`slot.${k}`)]));
const vestidos = Object.fromEntries(Object.entries(eq).map(([k, v]) => [k, vista(v!)]));
writeFileSync(new URL('./dados.json', import.meta.url), JSON.stringify({ zona: zonaInfo, espacoNome, vestidos, antes, pecas }, null, 1));
for (const p of pecas) {
  console.log(`${p.item.nome} (${p.item.id}): jogo diz ${p.jogoHoje.melhor ? 'MELHOR' : 'não'} ${p.jogoHoje.slot} dps ${(p.jogoHoje.dps * 100).toFixed(1)}% ehp ${(p.jogoHoje.ehp * 100).toFixed(1)}% auto ${p.jogoHoje.trocaAutomatica}`);
  for (const k of p.contra) console.log(`   vs ${k.slot}: skills ${k.depois.skills.filter((s) => s.zona !== null).map((s) => `${s.id} ${s.zona}/${s.chefe}`).join(' ')} vida ${k.depois.vida} def ${k.depois.defesa} res ${JSON.stringify(k.depois.res)} zona ${k.depois.ehpZona} rec ${k.depois.recupera}`);
}
console.log('antes:', `skills ${antes.skills.filter((s) => s.zona !== null).map((s) => `${s.id} r${s.rank} ${s.ficha}/${s.zona}/${s.chefe}`).join(' ')} vida ${antes.vida} def ${antes.defesa} res ${JSON.stringify(antes.res)} zona ${antes.ehpZona} rec ${antes.recupera}`);
