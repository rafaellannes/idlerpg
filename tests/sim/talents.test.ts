import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { PRESETS, priorityEntry } from '../../src/sim/bot';
import { buildState } from '../../src/sim/snapshot';
import { computeStats } from '../../src/sim/stats';
import type { Game } from '../../src/sim/game';
import { makeGame } from './helpers';

const cls = DATA.classes.classes[0]!;
const nodes = cls.nodes;
const rings = DATA.classes.treeTiers;
const byId = new Map(nodes.map((n) => [n.id, n]));

describe('árvore de Talentos (docs/proposta-arvore.md)', () => {
  it('tem 3 ramos com 60 a 80 nós, 3 a 5 Votos e capacidade entre 170 e 200 pontos', () => {
    // Act
    const capacity = nodes.reduce((a, n) => a + n.max, 0);
    const vows = nodes.filter((n) => n.vow);

    // Assert
    expect([...new Set(nodes.map((n) => n.branch))].toSorted()).toEqual(['blood', 'fury', 'iron']);
    expect(nodes.length).toBeGreaterThanOrEqual(60);
    expect(nodes.length).toBeLessThanOrEqual(80);
    expect(vows.length).toBeGreaterThanOrEqual(3);
    expect(vows.length).toBeLessThanOrEqual(5);
    expect(capacity).toBeGreaterThanOrEqual(170);
    expect(capacity).toBeLessThanOrEqual(200);
  });

  it('todo requisito existe, fica no mesmo ramo e num anel igual ou menor', () => {
    // Act
    const bad = nodes.flatMap((n) => [...Object.keys(n.req ?? {}), ...(n.reqAny ?? [])].filter((r) => {
      const t = byId.get(r);
      return !t || t.branch !== n.branch || t.tier > n.tier;
    }).map((r) => `${n.id}←${r}`));

    // Assert
    expect(bad).toEqual([]);
  });

  it('cada ramo tem notável nos anéis 1, 2 e 3 e Voto só no último anel', () => {
    // Act
    const missing = (['blood', 'iron', 'fury'] as const).flatMap((b) => [1, 2, 3]
      .filter((t) => !nodes.some((n) => n.branch === b && n.notable && n.tier === t)).map((t) => `${b}@${t}`));
    const vowRings = [...new Set(nodes.filter((n) => n.vow).map((n) => n.tier))];

    // Assert
    expect(missing).toEqual([]);
    expect(vowRings).toEqual([rings.length - 1]);
  });

  it('os anéis abrem a cada 3 a 8 pontos do ramo (um notável a cada 5 a 8 pontos)', () => {
    // Act
    const steps = rings.slice(1).map((r, i) => r - rings[i]!);

    // Assert
    expect(steps.every((d) => d >= 3 && d <= 8)).toBe(true);
  });

  it('cada nó tem uma posição própria para a tela', () => {
    // Act
    const keys = nodes.map((n) => n.pos.join(','));

    // Assert
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('toda prioridade dos presets aponta para skill ou nó existente, com "id:n" dentro do máximo', () => {
    // Act
    const bad = PRESETS.flatMap((p) => p.priority.filter((e) => {
      const { id, upTo } = priorityEntry(e);
      const node = byId.get(id);
      const skill = cls.skills.some((s) => s.id === id);
      return (!node && !skill) || (Number.isFinite(upTo) && (!Number.isInteger(upTo) || upTo < 1 || (node !== undefined && upTo > node.max)));
    }).map((e) => `${p.id}:${e}`));

    // Assert
    expect(bad).toEqual([]);
  });

  it('nenhum Voto ganha só por roubo de vida, que o Flegetonte (Abrasado do Redemoinho) zera', () => {
    // Arrange: estatísticas que alguma desvantagem de Abrasado zera
    const zeroed = DATA.uniques.uniques.some((u) => u.drawback.rules.includes('noLeech')) ? ['leech'] : [];

    // Act
    const only = nodes.filter((n) => n.vow).filter((n) => {
      const gains = Object.keys(n.vow!.more);
      return gains.length > 0 && gains.every((k) => zeroed.includes(k));
    });

    // Assert
    expect(only.map((n) => n.id)).toEqual([]);
  });
});

describe('gatilho cedo em cada ramo (a primeira cadeia na 1ª hora)', () => {
  it('cada ramo tem um notável "ao matar: explode" que passa a cadeia adiante e sai com até 5 pontos', () => {
    // Act
    const early = ['blood', 'iron', 'fury'].map((b) => nodes
      .filter((n) => n.branch === b && n.notable && (n.triggers ?? []).some((t) => t.on === 'kill' && t.effect === 'explode' && t.procCoef > 0))
      .map((n) => ({ id: n.id, cost: pointsToBuy(n.id) }))
      .toSorted((x, y) => x.cost - y.cost)[0]);

    // Assert
    expect(early.map((e) => e?.id)).toEqual(['corpse_burst', 'concussion', 'veteran']);
    for (const e of early) expect(e!.cost).toBeLessThanOrEqual(5);
  });

  it.each([['blood_whirl', 'corpse_burst'], ['living_wall', 'concussion'], ['thunder_hammer', 'veteran']])(
    'a sugestão do preset %s compra %s até o nível 10',
    (preset, node) => {
      // Arrange
      const g = freshGame();
      const c = g.char!;
      c.preset = preset;
      c.level = 10;
      c.talentPoints = (c.level - 1) * DATA.config.talentPointsPerLevel;

      // Act
      g.suggestAllocation();

      // Assert
      expect(c.tree[node]).toBe(1);
    },
  );
});

describe('pontos de Talento e anéis', () => {
  it('no nível 2, o 1º ponto de Talento tem pelo menos 6 nós úteis para ir', () => {
    // Arrange
    const g = freshGame();
    g.char!.talentPoints = 1;

    // Act
    const buyable = buildState(g, []).tree!.entries.filter((e) => !e.isSkill && e.state === 'buyable');

    // Assert
    expect(buyable.length).toBeGreaterThanOrEqual(6);
    expect(buyable.every((e) => e.mods.length > 0)).toBe(true);
  });

  it('o Renome dá ponto de Talento, não de skill', () => {
    // Arrange
    const g = freshGame();
    const c = g.char!;
    const before = { skill: c.skillPoints, talent: c.talentPoints };

    // Act
    (g as unknown as { onBossKilled(ch: typeof c, kind: string): void }).onBossKilled(c, 'jailer');

    // Assert
    expect({ skill: c.skillPoints, talent: c.talentPoints }).toEqual({ skill: before.skill, talent: before.talent + 1 });
  });

  it('a tela recebe quantos pontos faltam no ramo para o próximo anel e o motivo de cada nó travado', () => {
    // Arrange
    const g = freshGame();
    g.char!.talentPoints = 5;
    g.apply({ type: 'allocNode', nodeId: 'brute' });

    // Act
    const tree = buildState(g, []).tree!;
    const precision = tree.entries.find((e) => e.id === 'precision')!;

    // Assert
    expect(tree.branches.find((b) => b.id === 'fury')).toMatchObject({ spent: 1, ring: 0, nextRing: 1, need: rings[1]! - 1 });
    expect(precision.state).toBe('locked');
    expect(precision.lock).toEqual({ key: 'tree.lock.ring', params: { need: rings[1]! - 1, ring: rings[1]!, branch: 'fury' } });
    expect([tree.talentPoints, tree.points]).toEqual([4, 4 + tree.skillPoints]);
  });

  it('o "e se" de um nó traz o ganho na ficha (Couro Grosso: só a vida e o que depende dela)', () => {
    // Arrange
    const g = freshGame();

    // Act
    const w = buildState(g, []).tree!.entries.find((e) => e.id === 'thick')!.whatIf!;

    // Assert
    expect(w.ehp).toBeGreaterThan(0);
    expect(w.dps).toBe(0);
    expect(w.sheet.map((x) => x.key)).toContain('life');
    expect(w.sheet.find((x) => x.key === 'life')!.after).toBeGreaterThan(w.sheet.find((x) => x.key === 'life')!.before);
  });

  it('nunca abre um nó sem os pontos do anel no próprio ramo nem sem os requisitos', async () => {
    await fc.assert(fc.property(fc.array(fc.nat(), { minLength: nodes.length, maxLength: nodes.length }), (raw) => {
      // Arrange: árvore qualquer (mesmo impossível de montar comprando)
      const g = freshGame();
      const c = g.char!;
      nodes.forEach((n, i) => { c.tree[n.id] = raw[i]! % (n.max + 1); });

      // Act
      const open = nodes.filter((n) => g.nodeAvailability(c, n.id).ok);

      // Assert
      for (const n of open) {
        expect(g.branchSpent(c, n.branch)).toBeGreaterThanOrEqual(rings[n.tier]!);
        for (const [r, need] of Object.entries(n.req ?? {})) expect(c.tree[r] ?? 0).toBeGreaterThanOrEqual(need);
        if (n.reqAny) expect(n.reqAny.some((r) => (c.tree[r] ?? 0) > 0)).toBe(true);
        expect(c.tree[n.id] ?? 0).toBeLessThan(n.max);
      }
    }), { numRuns: 60 });
  });

  it('sempre devolve todo ponto gasto no reset e volta à ficha de antes, comprando em qualquer ordem', async () => {
    await fc.assert(fc.property(fc.array(fc.nat({ max: nodes.length - 1 }), { maxLength: 40 }), (picks) => {
      // Arrange
      const g = freshGame();
      const c = g.char!;
      c.talentPoints = 40;
      const before = computeStats(c);

      // Act: tenta comprar na ordem sorteada (as compras inválidas falham e não gastam)
      for (const i of picks) g.apply({ type: 'allocNode', nodeId: nodes[i]!.id });
      const spent = g.talentSpent(c);
      const left = c.talentPoints;
      g.apply({ type: 'resetTree' });

      // Assert
      expect(spent + left).toBe(40);
      expect(c.talentPoints).toBe(40);
      expect(computeStats(c)).toEqual(before);
    }), { numRuns: 40 });
  });

  it('devolver 1 ponto de talento é grátis e recusado quando outro nó comprado depende dele', () => {
    // Arrange: anel — Precisão (anel 1) só tem os 3 pontos de Bruto fora dela; requisito — Instinto pede Precisão 2
    const ring = treeOf(['brute', 'brute', 'brute', 'precision']);
    const req = treeOf(['brute', 'brute', 'brute', 'precision', 'precision', 'killer_instinct']);

    // Act
    const r1 = ring.apply({ type: 'refundTalent', nodeId: 'brute' });
    const r2 = req.apply({ type: 'refundTalent', nodeId: 'precision' });
    const r3 = req.apply({ type: 'refundTalent', nodeId: 'killer_instinct' });

    // Assert
    expect([r1.err, r2.err, r3.ok]).toEqual(['err.refundBreaksTier', 'err.refundBreaksReq', true]);
    expect(req.char!.talentPoints).toBe(1);
    expect(buildState(req, []).tree!.entries.find((e) => e.id === 'precision')).toMatchObject({ canRefund: true, refundErr: null });
  });

  it('comprar 1 ponto e depois tirar sempre volta à ficha de antes (tirar o Voto tira a fraqueza)', async () => {
    await fc.assert(fc.property(fc.array(fc.nat({ max: nodes.length - 1 }), { maxLength: 40 }), fc.nat({ max: nodes.length - 1 }), (picks, k) => {
      // Arrange: uma árvore qualquer montada comprando
      const g = freshGame();
      const c = g.char!;
      c.talentPoints = 41;
      for (const i of picks) g.apply({ type: 'allocNode', nodeId: nodes[i]!.id });
      const before = computeStats(c);
      const id = nodes[k]!.id;

      // Act
      const bought = g.apply({ type: 'allocNode', nodeId: id }).ok;
      const refunded = bought && g.apply({ type: 'refundTalent', nodeId: id }).ok;

      // Assert: o ponto que acabou de entrar sempre pode sair (nada depende dele ainda)
      if (bought) expect(refunded).toBe(true);
      expect(computeStats(c)).toEqual(before);
    }), { numRuns: 60 });
  });

  it('nunca deixa a árvore inválida, em qualquer sequência de compras e devoluções', async () => {
    await fc.assert(fc.property(fc.array(fc.tuple(fc.boolean(), fc.nat({ max: nodes.length - 1 })), { maxLength: 80 }), (steps) => {
      // Arrange
      const g = freshGame();
      const c = g.char!;
      c.talentPoints = 50;

      // Act
      for (const [buy, i] of steps) g.apply({ type: buy ? 'allocNode' : 'refundTalent', nodeId: nodes[i]!.id });

      // Assert: todo nó comprado tem, fora dele, os pontos do anel no ramo, e os requisitos; nenhum ponto some
      for (const n of nodes.filter((x) => (c.tree[x.id] ?? 0) > 0)) {
        expect(g.branchSpent(c, n.branch) - (c.tree[n.id] ?? 0)).toBeGreaterThanOrEqual(rings[n.tier]!);
        for (const [r, need] of Object.entries(n.req ?? {})) expect(c.tree[r] ?? 0).toBeGreaterThanOrEqual(need);
        if (n.reqAny) expect(n.reqAny.some((r) => (c.tree[r] ?? 0) > 0)).toBe(true);
      }
      expect(g.talentSpent(c) + c.talentPoints).toBe(50);
    }), { numRuns: 80 });
  });

  it('a ficha só depende dos ranks, não da ordem em que foram comprados', async () => {
    await fc.assert(fc.property(fc.array(fc.nat({ max: nodes.length - 1 }), { maxLength: 30 }), (picks) => {
      // Arrange
      const g = freshGame();
      const c = g.char!;
      c.talentPoints = 30;
      for (const i of picks) g.apply({ type: 'allocNode', nodeId: nodes[i]!.id });

      // Act: a mesma árvore montada direto
      const direct = makeGame();
      direct.char!.tree = { ...c.tree };

      // Assert
      expect(computeStats(direct.char!)).toEqual(computeStats(c));
    }), { numRuns: 30 });
  });
});

// Helpers

/** Menor número de pontos para comprar o 1º rank do nó: os requisitos (o mais barato de `reqAny`) e o anel do ramo. */
function pointsToBuy(id: string): number {
  const need = new Map<string, number>();
  const add = (nid: string, rank: number): void => {
    if ((need.get(nid) ?? 0) >= rank) return;
    need.set(nid, rank);
    const n = byId.get(nid)!;
    for (const [r, k] of Object.entries(n.req ?? {})) add(r, k);
    if (n.reqAny?.length) add(n.reqAny.toSorted((a, b) => pointsToBuy(a) - pointsToBuy(b))[0]!, 1);
  };
  add(id, 1);
  const before = [...need.values()].reduce((a, k) => a + k, 0) - 1;
  return Math.max(before, rings[byId.get(id)!.tier]!) + 1;
}

/** Herói que comprou estes pontos, nesta ordem, com os pontos exatos. */
function treeOf(ids: string[]): Game {
  const g = freshGame();
  g.char!.talentPoints = ids.length;
  for (const id of ids) expect(g.apply({ type: 'allocNode', nodeId: id }).ok).toBe(true);
  return g;
}

function freshGame(): Game {
  const g = makeGame();
  g.apply({ type: 'setSettings', settings: { autoAllocate: false } });
  g.char!.talentPoints = 0;
  return g;
}
