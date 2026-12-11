import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { generateItem, generateUnique, maxAffixes, resolveAffix } from '../../src/sim/items';
import {
  checkCrucible, crucibleRng, familiesOf, inputFamilies, keepChance, resultCount, rerollFamilies, rollCrucible,
  type CruciblePiece, type CrucibleSel,
} from '../../src/sim/crucible';
import { Rng } from '../../src/sim/rng';
import { buildState } from '../../src/sim/snapshot';
import type { Item, Rarity } from '../../src/sim/state';
import type { Game } from '../../src/sim/game';
import { makeGame } from './helpers';

const BASES = DATA.items.bases.filter((b) => !b.special);

function item(id: string, baseId: string, rarity: Rarity, seed: number, ilvl = 30): Item {
  return generateItem({ id, seed, ilvl, rarity, baseId, src: 'teste', tick: 0, era: 1 });
}

function piecesOf(...items: Item[]): Map<string, CruciblePiece> {
  return new Map(items.map((it) => [it.id, { item: it, equipped: false }]));
}

const statOf = (it: Item, affixId: string) => resolveAffix(it.affixes.find((a) => a.id === affixId)!, it).stat;

/** Base e doadoras da mesma peça, com uma seleção válida de marcados (sem stat repetido, até o teto da base). */
const crucibleCase = fc.record({
  base: fc.constantFrom(...BASES),
  rarities: fc.tuple(fc.constantFrom<Rarity>(1, 2), fc.constantFrom<Rarity>(1, 2), fc.constantFrom<Rarity>(1, 2)),
  seeds: fc.tuple(fc.integer(), fc.integer(), fc.integer()),
  ilvls: fc.tuple(fc.integer({ min: 1, max: 60 }), fc.integer({ min: 1, max: 60 }), fc.integer({ min: 1, max: 60 })),
  donors: fc.integer({ min: 1, max: 2 }),
  pick: fc.array(fc.nat(), { maxLength: 8 }),
}).map(({ base, rarities, seeds, ilvls, donors, pick }) => {
  const its = [0, 1, 2].slice(0, donors + 1).map((i) => item(`i${i}`, base.id, rarities[i]!, seeds[i]!, Math.max(ilvls[i]!, base.dl)));
  const all = its.flatMap((it) => it.affixes.map((a) => ({ itemId: it.id, affixId: a.id, stat: statOf(it, a.id) })));
  const keep: { itemId: string; affixId: string }[] = [];
  const stats = new Set<string>();
  for (const p of pick) {
    const k = all[p % Math.max(1, all.length)];
    if (!k || stats.has(k.stat) || keep.length >= maxAffixes(its[0]!.rarity)) continue;
    stats.add(k.stat);
    keep.push({ itemId: k.itemId, affixId: k.affixId });
  }
  const sel: CrucibleSel = { baseId: 'i0', donorIds: its.slice(1).map((i) => i.id), keep };
  return { its, sel };
});

describe('Crisol: sorteio', () => {
  it('nunca há afixo repetido nem stat fora da peça; os marcados que vieram mantêm tier e valor; o número de afixos é o da regra', () => {
    fc.assert(fc.property(crucibleCase, fc.integer(), ({ its, sel }, seed) => {
      // Arrange
      const chk = checkCrucible(sel, piecesOf(...its));
      expect(chk.ok, chk.reason ?? '').toBe(true);
      const base = its[0]!;

      // Act
      const r = rollCrucible(base, chk.donors, chk.kept, new Rng(seed));

      // Assert
      const out = { ...base, affixes: r.affixes };
      const stats = r.affixes.map((a) => resolveAffix(a, out).stat);
      expect(new Set(r.affixes.map((a) => a.id)).size).toBe(r.affixes.length);
      expect(new Set(stats).size).toBe(stats.length);
      for (const st of stats) expect(DATA.slotStats.get(DATA.baseById.get(base.baseId)!.slot)!.has(st)).toBe(true);
      expect(r.affixes.length).toBe(resultCount(base, chk.kept.length));
      for (const f of r.fate.filter((x) => x.outcome === 'kept')) {
        const before = chk.kept.find((k) => k.id === f.affixId)!;
        expect(r.affixes.find((a) => a.id === f.affixId)).toEqual(before);
      }
      expect(r.fate.filter((x) => x.outcome !== 'new').length).toBe(chk.kept.length);
    }), { numRuns: 600 });
  });

  it('mesma base, mesmas doadoras e mesmos marcados dão o mesmo resultado (semente da base e das doadoras)', () => {
    fc.assert(fc.property(crucibleCase, ({ its, sel }) => {
      const chk = checkCrucible(sel, piecesOf(...its));
      const roll = () => rollCrucible(its[0]!, chk.donors, chk.kept, crucibleRng(its[0]!, chk.donors));
      expect(roll()).toEqual(roll());
    }), { numRuns: 200 });
  });

  it('cada marcado vem com a chance da tabela pelo número de marcados (economy.json → crucible.keepChance)', () => {
    // Arrange: 2 marcados → 65% cada
    const base = item('b', 'broadsword', 2, 11);
    const donor = item('d', 'broadsword', 2, 12);
    const keep = [base.affixes[0]!, donor.affixes.find((a) => statOf(donor, a.id) !== statOf(base, base.affixes[0]!.id))!];
    const rng = new Rng(99);
    let came = 0;
    const N = 4000;

    // Act
    for (let i = 0; i < N; i++) came += rollCrucible(base, [donor], keep, rng).fate.filter((f) => f.outcome === 'kept').length;

    // Assert
    expect(came / (2 * N)).toBeCloseTo(keepChance(2), 1);
    expect(DATA.economy.crucible.keepChance).toEqual([0.85, 0.65, 0.45, 0.3, 0.2]);
  });

  it('o resto puxa as famílias das peças de entrada: três armas de raio dão mais raio que o pool aberto', () => {
    // Arrange: armas Primorosas com um afixo de raio cada (forçado), base sem marcados
    const light = DATA.affixes.affixes.filter((a) => a.slots.includes('weapon') && familiesOf(a.stat).includes('light'));
    const lightOnly = (id: string, seed: number): Item => ({ ...item(id, 'broadsword', 2, seed), affixes: [{ id: light[0]!.id, tier: 3, roll: 0.5 }] });
    const its = [lightOnly('a', 1), lightOnly('b', 2), lightOnly('c', 3)];
    const open = item('x', 'broadsword', 2, 4);

    // Act
    const biased = rerollFamilies('weapon', [], its).find((f) => f.family === 'light')?.chance ?? 0;
    const neutral = rerollFamilies('weapon', [], [{ ...open, affixes: [] }]).find((f) => f.family === 'light')?.chance ?? 0;

    // Assert
    expect(inputFamilies(its).has('light')).toBe(true);
    expect(biased).toBeGreaterThan(neutral * 1.8);
    const sum = rerollFamilies('weapon', [], its).reduce((s, f) => s + f.chance, 0);
    expect(sum).toBeCloseTo(1, 9);
  });
});

describe('Crisol: validação', () => {
  const sword = (id: string, rarity: Rarity = 1, seed = 5) => item(id, 'broadsword', rarity, seed);

  it('recusa Abrasado, Comum, outro tipo, doadora travada, peça repetida, stat repetido e marcados acima do teto', () => {
    // Arrange
    const base = sword('b');
    const unique = generateUnique({ id: 'u', uniqueId: 'phlegethon', seed: 1, level: 30, src: 't', tick: 0, era: 1 });
    const common = sword('c', 0);
    const helm = item('h', 'iron_helm', 1, 3);
    const locked = { ...sword('l', 1, 9), locked: true };
    const twin = { ...sword('t', 1, 7), affixes: base.affixes.map((a) => ({ ...a })) };
    const p = piecesOf(base, unique, common, helm, locked, twin);
    const sel = (donorIds: string[], keep: CrucibleSel['keep'] = []): CrucibleSel => ({ baseId: 'b', donorIds, keep });

    // Assert
    expect(checkCrucible(sel(['u']), p).reason).toBe('crucible.err.unique');
    expect(checkCrucible(sel(['c']), p).reason).toBe('crucible.err.common');
    expect(checkCrucible(sel(['h']), p).reason).toBe('crucible.err.slot');
    expect(checkCrucible(sel(['l']), p).reason).toBe('crucible.err.locked');
    expect(checkCrucible(sel(['b']), p).reason).toBe('crucible.err.repeated');
    expect(checkCrucible(sel([]), p).reason).toBe('crucible.err.noDonor');
    expect(checkCrucible(sel(['t'], [{ itemId: 'b', affixId: base.affixes[0]!.id }, { itemId: 't', affixId: base.affixes[0]!.id }]), p).reason).toBe('crucible.blocked.stat');
    expect(checkCrucible({ baseId: 'b', donorIds: ['t'], keep: [{ itemId: 'b', affixId: 'nope' }] }, p).reason).toBe('crucible.err.keep');
    expect(checkCrucible(sel(['t']), p).ok).toBe(true);
  });

  it('pede confirmação quando a doadora é Primorosa ou está equipada', () => {
    // Arrange
    const base = sword('b');
    const exq = sword('e', 2);
    const worn = sword('w');

    // Assert
    expect(checkCrucible({ baseId: 'b', donorIds: ['e'], keep: [] }, piecesOf(base, exq)).needsConfirm).toBe(true);
    const p = new Map([[base.id, { item: base, equipped: false }], [worn.id, { item: worn, equipped: true }]]);
    expect(checkCrucible({ baseId: 'b', donorIds: ['w'], keep: [] }, p).needsConfirm).toBe(true);
  });

  it('a prévia mostra a chance de cada marcado, a de todos, os sorteados e o custo, pela mesma função', () => {
    // Arrange
    const base = sword('b', 2, 31);
    const donor = sword('d', 2, 32);
    const keep = [{ itemId: 'b', affixId: base.affixes[0]!.id }];
    const sel: CrucibleSel = { baseId: 'b', donorIds: ['d'], keep };

    // Act
    const chk = checkCrucible(sel, piecesOf(base, donor));

    // Assert
    expect(chk.perAffix).toBe(0.85);
    expect(chk.all).toBe(0.85);
    expect(chk.rolledMin).toBe(base.affixes.length - 1);
    expect(chk.rolledMax).toBe(base.affixes.length);
    const ash = (it: Item) => Math.round(DATA.economy.crucible.ashPerItem * (1 + it.ilvl / DATA.economy.ash.costIlvlDiv));
    expect(chk.costs).toEqual([{ kind: 'ash', amount: ash(base) + ash(donor) }]);
  });
});

describe('Crisol: comando e snapshot', () => {
  function setup(): { g: Game; base: Item; donor: Item } {
    const g = makeGame();
    const c = g.char!;
    const base = item('base', 'broadsword', 1, 41);
    const donor = item('doa', 'broadsword', 1, 42);
    c.inventory.push(base, donor);
    g.eco.grant('ash', 10000, 'teste');
    return { g, base, donor };
  }

  it('funde: a base fica com os afixos novos, a doadora some, a Cinza é cobrada e o destino de cada afixo fica no snapshot', () => {
    // Arrange
    const { g, base, donor } = setup();
    const keep = [{ itemId: 'doa', affixId: donor.affixes[0]!.id }];
    const ash = g.eco.balance('ash');
    g.apply({ type: 'crucibleSet', baseId: 'base', donorIds: ['doa'], keep });
    const preview = buildState(g, []).crucible.preview!;

    // Act
    const r = g.apply({ type: 'recombine', baseId: 'base', donorIds: ['doa'], keep });

    // Assert
    expect(r.ok).toBe(true);
    const c = g.char!;
    expect(c.inventory.some((i) => i.id === 'doa')).toBe(false);
    expect(g.eco.balance('ash')).toBe(ash - preview.costs[0]!.amount);
    const v = buildState(g, []).crucible;
    expect(v.last?.item.id).toBe('base');
    expect(v.last?.fate.length).toBeGreaterThan(0);
    expect(base.actions).toBe(1);
    expect(v.sel).toEqual({ baseId: 'base', donorIds: [], keep: [] });
  });

  it('a doadora equipada pede confirmação e, confirmada, deixa o espaço vazio', () => {
    // Arrange
    const { g } = setup();
    const c = g.char!;
    const worn = c.equipment.weapon!;
    const base = item('b2', worn.baseId, 1, 77, Math.max(30, DATA.baseById.get(worn.baseId)!.dl));
    const wornEnchanted = { ...worn, rarity: 1 as Rarity, affixes: item('tmp', worn.baseId, 1, 78).affixes };
    c.equipment.weapon = wornEnchanted;
    c.inventory.push(base);

    // Act
    const first = g.apply({ type: 'recombine', baseId: 'b2', donorIds: [worn.id], keep: [] });
    const second = g.apply({ type: 'recombine', baseId: 'b2', donorIds: [worn.id], keep: [], confirm: true });

    // Assert
    expect(first).toMatchObject({ ok: false, err: 'confirm.crucible', needsConfirm: true });
    expect(second.ok).toBe(true);
    expect(c.equipment.weapon).toBeUndefined();
  });

  it('sem Cinza não funde e nada muda', () => {
    // Arrange
    const { g, base } = setup();
    g.eco.spend([{ kind: 'ash', amount: g.eco.balance('ash') }], 'teste');
    const before = structuredClone(base);

    // Act
    const r = g.apply({ type: 'recombine', baseId: 'base', donorIds: ['doa'], keep: [] });

    // Assert
    expect(r).toMatchObject({ ok: false, err: 'craft.err.cost' });
    expect(base).toEqual(before);
    expect(g.char!.inventory.some((i) => i.id === 'doa')).toBe(true);
  });

  it('o snapshot marca o que não pode ser marcado (stat repetido, teto) e as peças que não entram', () => {
    // Arrange
    const { g, base } = setup();
    const c = g.char!;
    const helm = item('elmo', 'iron_helm', 1, 5);
    c.inventory.push(helm);
    g.apply({ type: 'crucibleSet', baseId: 'base', donorIds: ['doa'], keep: [{ itemId: 'base', affixId: base.affixes[0]!.id }] });

    // Act
    const v = buildState(g, []).crucible;

    // Assert
    expect(v.eligible.find((e) => e.itemId === 'elmo')).toMatchObject({ ok: false, reason: 'crucible.err.slot' });
    const keptStat = v.affixes.find((a) => a.kept)!.stat;
    for (const a of v.affixes.filter((x) => !x.kept && x.stat === keptStat)) expect(a.blocked).toBe('crucible.blocked.stat');
    expect(v.preview?.families.reduce((s, f) => s + f.chance, 0)).toBeCloseTo(1, 9);
  });

  it('todo motivo e família do Crisol tem texto (pt-BR)', async () => {
    // Arrange
    const pt = (await import('../../src/i18n/pt-BR.json')).default as Record<string, unknown>;
    const keys = [
      ...['unique', 'common', 'slot', 'locked', 'noBase', 'noDonor', 'repeated', 'keep'].map((k) => `crucible.err.${k}`),
      'crucible.blocked.stat', 'crucible.blocked.max', 'confirm.crucible',
      ...Object.keys(DATA.affixes.families).map((f) => `family.${f}`),
    ];

    // Assert
    expect(keys.filter((k) => typeof pt[k] !== 'string')).toEqual([]);
  });
});
