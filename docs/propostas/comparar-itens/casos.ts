// Casos reais em que o "melhor" de hoje (seta verde, dica e "Equipar melhorias"/troca automática) piora a build.
// Usa o jogo de verdade (Game, computeStats, mainDps, computeEhp), sem tela. Rode na raiz do projeto:
//   npx tsx docs/propostas/comparar-itens/casos.ts
// Cada caso monta a heroína no nível 14 na zona 5 (Trono, imps e o chefe Senhor das Brasas), com peças de afixos
// escolhidos, e mostra o que o jogo diz (compare, upgradePlan) e o que a troca faz com a build.
import { Game, newGameState } from '../../../src/sim/game';
import { generateItem } from '../../../src/sim/items';
import { computeEhp, computeStats, effectiveRes, type HeroStats } from '../../../src/sim/stats';
import { critFactor, attackTime, hitDamage, loadoutSkills, mainDps, packetTotal, type ResolvedSkill } from '../../../src/sim/skills';
import { mitigate } from '../../../src/sim/ailments';
import { DATA } from '../../../src/sim/data';
import type { EquipSlot, Item } from '../../../src/sim/state';

let n = 0;
/** Peça Primorosa de nível 14 com os afixos dados ([id, tier, percentil]); os implícitos da base ficam. */
function peca(baseId: string, afixos: [string, number, number][]): Item {
  n++;
  const it = generateItem({ id: `caso${n}`, seed: 1000 + n, ilvl: 14, rarity: 2, baseId, src: 'caso', tick: 0, era: 1 });
  it.affixes = afixos.map(([id, tier, roll]) => ({ id, tier, roll }));
  return it;
}

/** A mesma base e os mesmos implícitos de `velha`, com outros afixos: a comparação mede só os afixos. */
function parecida(velha: Item, afixos: [string, number, number][]): Item {
  const it = peca(velha.baseId, afixos);
  it.implicits = structuredClone(velha.implicits);
  return it;
}

/** Heroína nível 14 na zona 5 com um equipamento neutro (vida e armadura), Golpe Cortante na vaga principal. */
function heroina(): Game {
  const g = new Game(newGameState(7), { zoneLimit: Infinity });
  const ok = g.apply({ type: 'createChar', name: 'Caso', skipCampaign: false });
  if (!ok.ok) throw new Error(`createChar: ${ok.err}`);
  const c = g.char!;
  c.level = 14;
  c.attrs = { str: 30, dex: 20, int: 10, vit: 25 };
  c.mapChoice = { zone: 'z5', circle: 0 };
  c.tree.cleave = 5;
  c.equipment = {
    weapon: peca('broadsword', [['wpnPhysInc', 4, 0.6], ['physAdd', 4, 0.5]]),
    shield: peca('buckler', [['life', 4, 0.5], ['armor', 4, 0.5]]),
    helm: peca('iron_helm', [['life', 4, 0.5], ['armor', 4, 0.5]]),
    chest: peca('chainmail', [['life', 4, 0.5], ['armor', 4, 0.5]]),
    gloves: peca('gauntlets', [['life', 4, 0.5], ['armor', 4, 0.5]]),
    boots: peca('greaves', [['life', 4, 0.5], ['resCold', 4, 0.5], ['resLight', 4, 0.5]]),
    belt: peca('leather_belt', [['life', 4, 0.5], ['armor', 4, 0.5]]),
    amulet: peca('onyx_amulet', [['life', 4, 0.5], ['physInc', 4, 0.5]]),
    ring1: peca('iron_ring', [['life', 4, 0.5], ['resCold', 4, 0.5]]),
    // o anel forte (vida e dano): a troca de anel sempre vai para o ring1, o do caso
    ring2: peca('iron_ring', [['life', 4, 1], ['fireAdd', 4, 1], ['resLight', 4, 0.5]]),
  };
  c.inventory = [];
  return g;
}

const pct = (x: number) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1)}%`;
const r0 = (x: number) => Math.round(x);

/** DPS da skill contra um monstro com resistência elemental `res` (fração), com a penetração da heroína. */
function dpsContra(st: HeroStats, s: ResolvedSkill, res: { fire: number; cold: number; light: number }): number {
  const pk = mitigate(hitDamage(st, s, { furyHigh: true }), 0, { fire: res.fire - st.pen.fire, cold: res.cold - st.pen.cold, light: res.light - st.pen.light });
  return (packetTotal(pk) * critFactor(st)) / attackTime(st, s);
}

function linha(titulo: string, antes: number | string, depois: number | string): void {
  console.log(`   ${titulo.padEnd(44)} ${String(antes).padStart(8)} -> ${String(depois).padStart(8)}`);
}

function trocar(g: Game, slot: EquipSlot, it: Item): () => void {
  const c = g.char!;
  const old = c.equipment[slot];
  c.equipment[slot] = it;
  return () => { c.equipment[slot] = old; };
}

// ── Caso 1: resistência trocada pela que a zona não usa (o buraco no fogo, na zona do fogo) ─────────────────────────
{
  const g = heroina();
  const c = g.char!;
  c.equipment.ring1 = peca('iron_ring', [['resFire', 4, 1], ['life', 4, 0.3]]);
  const novo = parecida(c.equipment.ring1, [['life', 4, 0.8], ['resCold', 4, 1], ['resLight', 4, 1]]);
  c.inventory.push(novo);
  const cmp = g.compare(novo);
  const plan = g.upgradePlan();
  const content = g.currentContent();
  const st0 = computeStats(c, {});
  const e0 = computeEhp(st0, content.level, content.resPenalty);
  const volta = trocar(g, cmp.slot, novo);
  const st1 = computeStats(c, {});
  const e1 = computeEhp(st1, content.level, content.resPenalty);
  volta();
  const res = (st: HeroStats) => `${effectiveRes(st, 'fire', content.resPenalty)}/${effectiveRes(st, 'cold', content.resPenalty)}/${effectiveRes(st, 'light', content.resPenalty)}`;
  console.log('\nCaso 1. Na zona 5 (imps e Senhor das Brasas batem com fogo): anel de resistência ao fogo trocado por um de frio e raio');
  console.log(`   o jogo diz: ${cmp.gain > 0.005 ? 'MELHOR' : 'não é melhor'} (DPS ${pct(cmp.dps)}, vida efetiva ${pct(cmp.ehp)}), espaço ${cmp.slot}; "Equipar melhorias" ${plan.some((p) => p.itemId === novo.id) ? 'TROCA' : 'não troca'}`);
  linha('resistências fogo/frio/raio', res(st0), res(st1));
  linha('vida efetiva média (a conta do "melhor")', e0.total, e1.total);
  linha('vida efetiva contra fogo (o dano da zona)', e0.fire, e1.fire);
  console.log('   efeito: a média pesa os três elementos por igual; na zona do fogo a heroína fica mais frágil.');
}

// ── Caso 2: penetração e resistência dos monstros (build de fogo contra imps e o Senhor das Brasas) ─────────────────
{
  const g = heroina();
  const c = g.char!;
  c.insignias.cleave = ['conv_fire', null];
  c.equipment.amulet = peca('onyx_amulet', [['firePen', 4, 0.7], ['fireInc', 4, 0.5], ['resAll', 4, 0.5]]);
  const novo = parecida(c.equipment.amulet, [['fireInc', 4, 0.9], ['physInc', 4, 0.6], ['resAll', 4, 0.5]]);
  c.inventory.push(novo);
  const cmp = g.compare(novo);
  const plan = g.upgradePlan();
  const s = loadoutSkills(c)[0]!;
  const st0 = computeStats(c, {});
  const volta = trocar(g, 'amulet', novo);
  const st1 = computeStats(c, {});
  volta();
  const imp = { fire: 0.4, cold: 0, light: 0 };
  const chefe = { fire: 0.5, cold: 0, light: 0 };
  console.log('\nCaso 2. Build de fogo (Insígnia de conversão em fogo): amuleto com penetração de fogo trocado por mais dano');
  console.log(`   o jogo diz: ${cmp.gain > 0.005 ? 'MELHOR' : 'não é melhor'} (DPS ${pct(cmp.dps)}, vida efetiva ${pct(cmp.ehp)}); "Equipar melhorias" ${plan.some((p) => p.itemId === novo.id) ? 'TROCA' : 'não troca'}`);
  linha('DPS da ficha (sem resistência do monstro)', r0(mainDps(st0, s)), r0(mainDps(st1, s)));
  linha('DPS contra imp (40% de resistência ao fogo)', r0(dpsContra(st0, s, imp)), r0(dpsContra(st1, s, imp)));
  linha('DPS contra o Senhor das Brasas (50%)', r0(dpsContra(st0, s, chefe)), r0(dpsContra(st1, s, chefe)));
  console.log('   efeito: a ficha sobe, mas o dano de verdade na zona cai (a penetração não entra na conta do "melhor").');
}

// ── Caso 3: sustento (roubo de vida, regeneração e vida por abate contam zero) ───────────────────────────────────────
{
  const g = heroina();
  const c = g.char!;
  c.equipment.ring1 = peca('iron_ring', [['lifeLeech', 4, 0.8], ['lifeOnKill', 4, 0.8], ['resCold', 4, 0.5]]);
  const novo = parecida(c.equipment.ring1, [['life', 4, 0.6], ['resCold', 4, 0.5]]);
  c.inventory.push(novo);
  const cmp = g.compare(novo);
  const plan = g.upgradePlan();
  const content = g.currentContent();
  const s = loadoutSkills(c)[0]!;
  const sus = (st: HeroStats) => ({ dps: mainDps(st, s), killHeal: 0 });
  const st0 = computeStats(c, {});
  const volta = trocar(g, cmp.slot, novo);
  const st1 = computeStats(c, {});
  volta();
  const W = DATA.config.whatIf;
  const porSeg = (st: HeroStats) => st.lifeRegen + (st.leech / 100) * mainDps(st, s) + W.killsPerSecond * st.lifeOnKill;
  console.log('\nCaso 3. Anel de roubo de vida e vida por abate trocado por um anel de +vida');
  console.log(`   o jogo diz: ${cmp.gain > 0.005 ? 'MELHOR' : 'não é melhor'} (DPS ${pct(cmp.dps)}, vida efetiva ${pct(cmp.ehp)}), espaço ${cmp.slot}; "Equipar melhorias" ${plan.some((p) => p.itemId === novo.id) ? 'TROCA' : 'não troca'}`);
  linha('vida', r0(st0.life), r0(st1.life));
  linha('vida recuperada por segundo de luta', porSeg(st0).toFixed(1), porSeg(st1).toFixed(1));
  linha(`vida efetiva com o sustento de ${W.fightSeconds} s (a conta dos Votos)`, computeEhp(st0, content.level, content.resPenalty, sus(st0)).total, computeEhp(st1, content.level, content.resPenalty, sus(st1)).total);
  linha('vida + recuperada numa luta de 60 s (chefe)', r0(st0.life + 60 * porSeg(st0)), r0(st1.life + 60 * porSeg(st1)));
  console.log('   efeito: o "melhor" usa a vida efetiva sem sustento nenhum; em 10 s empata, numa luta longa a heroína perde.');
}

// ── Caso 4: "+1 rank da skill de área" vale zero se a skill de área não é a principal ─────────────────────────────────
{
  const g = heroina();
  const c = g.char!;
  c.loadout = ['cleave', 'whirlwind', null, null];
  c.tree.whirlwind = 4;
  c.equipment.helm = peca('iron_helm', [['rankArea', 4, 0.5], ['armor', 4, 0.5]]);
  const novo = parecida(c.equipment.helm, [['life', 4, 0.6], ['armor', 4, 0.5]]);
  c.inventory.push(novo);
  const cmp = g.compare(novo);
  const plan = g.upgradePlan();
  const a0 = loadoutSkills(c)[1]!;
  const st0 = computeStats(c, {});
  const volta = trocar(g, 'helm', novo);
  const a1 = loadoutSkills(c)[1]!;
  const st1 = computeStats(c, {});
  volta();
  console.log('\nCaso 4. Elmo com +1 rank da skill de área trocado por um elmo com um pouco de vida (Redemoinho na vaga de área)');
  console.log(`   o jogo diz: ${cmp.gain > 0.005 ? 'MELHOR' : 'não é melhor'} (DPS ${pct(cmp.dps)}, vida efetiva ${pct(cmp.ehp)}); "Equipar melhorias" ${plan.some((p) => p.itemId === novo.id) ? 'TROCA' : 'não troca'}`);
  linha('rank do Redemoinho', a0.rank, a1.rank);
  linha('DPS do Redemoinho (alvo único)', r0(mainDps(st0, a0)), r0(mainDps(st1, a1)));
  console.log('   efeito: o "melhor" mede só a skill da vaga principal; a segunda skill da barra perde dano sem aparecer.');
}

// ── Caso 5: peça travada no corpo sai na troca automática ────────────────────────────────────────────────────────────
{
  const g = heroina();
  const c = g.char!;
  const meu = peca('iron_ring', [['lifeLeech', 4, 0.8], ['resFire', 4, 0.5]]);
  meu.locked = true;
  c.equipment.ring1 = meu;
  const novo = parecida(meu, [['life', 4, 0.9], ['resFire', 4, 0.6]]);
  c.inventory.push(novo);
  g.equipUpgrades();
  const onde = Object.values(c.equipment).some((i) => i?.id === meu.id) ? 'continua no corpo' : c.inventory.some((i) => i.id === meu.id) ? 'FOI PARA A BOLSA' : 'sumiu';
  console.log('\nCaso 5. Anel travado (cadeado) no corpo e um anel "melhor" na bolsa');
  console.log(`   "Equipar melhorias": o anel travado ${onde} (o cadeado só protege da venda e do desmanche em lote)`);
}

// referência: a resistência efetiva de fogo na zona 5, para conferir o caso 1
{
  const g = heroina();
  const content = g.currentContent();
  console.log(`\n(zona ${content.key ?? 'z5'}: nível ${content.level}, penalidade de resistência ${content.resPenalty}, fogo da ficha neutra ${effectiveRes(computeStats(g.char!, {}), 'fire', content.resPenalty)})`);
}
