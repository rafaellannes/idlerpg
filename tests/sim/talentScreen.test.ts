import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { buildState } from '../../src/sim/snapshot';
import type { Game } from '../../src/sim/game';
import { makeGame } from './helpers';

/**
 * O que a tela de Talentos (F12, esqueleto aprovado em docs/auditoria/2026-12-10-ui/prototipo-talentos-2) recebe pronto
 * do worker: a prévia dos três números ao comprar e ao tirar 1 ponto, o motivo do "−" bloqueado com quem depende do
 * ponto, o Redistribuir só dos Talentos e os avisos dos Votos com os números.
 */
const nodes = DATA.classes.classes[0]!.nodes;
const rings = DATA.classes.treeTiers;

describe('Talentos: os três números da prévia', () => {
  it('comprar 1 ponto muda os três números exatamente como a prévia do nó dizia, em qualquer árvore', async () => {
    await fc.assert(fc.property(fc.array(fc.nat({ max: nodes.length - 1 }), { maxLength: 30 }), fc.nat({ max: nodes.length - 1 }), (picks, k) => {
      // Arrange
      const g = freshGame();
      g.char!.talentPoints = 31;
      for (const i of picks) g.apply({ type: 'allocNode', nodeId: nodes[i]!.id });
      const before = buildState(g, []);
      const e = before.tree!.entries.find((x) => x.id === nodes[k]!.id)!;

      // Act
      const ok = g.apply({ type: 'allocNode', nodeId: e.id }).ok;
      const after = buildState(g, []);

      // Assert: comprável ⇔ tem prévia; a prévia é a diferença da ficha. `available`, não `state`: o nó aceso que ainda
      // aceita ponto vem como 'lit' (contraexemplo do fast-check: comprar o mesmo nó duas vezes)
      expect(ok).toBe(e.available);
      if (!ok) { expect(e.buyPreview ?? null).toBeNull(); return; }
      expect(e.buyPreview).toEqual({
        dps: after.stats!.dps - before.stats!.dps,
        life: Math.round(after.stats!.life) - Math.round(before.stats!.life),
        ehp: after.stats!.ehp.total - before.stats!.ehp.total,
      });
    }), { numRuns: 30, examples: [[[0], 0], [[1], 1]] }); // o mesmo nó duas vezes, sempre
  });

  it('tirar 1 ponto muda os três números como a prévia do "−", e só há prévia quando o "−" pode tirar', async () => {
    await fc.assert(fc.property(fc.array(fc.nat({ max: nodes.length - 1 }), { minLength: 1, maxLength: 30 }), (picks) => {
      // Arrange
      const g = freshGame();
      g.char!.talentPoints = 30;
      for (const i of picks) g.apply({ type: 'allocNode', nodeId: nodes[i]!.id });
      const before = buildState(g, []);
      const lit = before.tree!.entries.filter((x) => !x.isSkill && x.rank > 0);
      const e = lit[picks[0]! % Math.max(1, lit.length)];
      if (!e) return;

      // Act
      const ok = g.apply({ type: 'refundTalent', nodeId: e.id }).ok;
      const after = buildState(g, []);

      // Assert
      expect(ok).toBe(e.canRefund);
      if (!ok) { expect(e.refundPreview ?? null).toBeNull(); expect(e.refundLock).not.toBeNull(); return; }
      expect(e.refundLock ?? null).toBeNull();
      expect(e.refundPreview).toEqual({
        dps: after.stats!.dps - before.stats!.dps,
        life: Math.round(after.stats!.life) - Math.round(before.stats!.life),
        ehp: after.stats!.ehp.total - before.stats!.ehp.total,
      });
    }), { numRuns: 30 });
  });
});

describe('Talentos: o motivo do "−" bloqueado', () => {
  it('anel: diz qual talento ficaria sem os pontos do anel, com o anel e o ramo', () => {
    // Arrange: Precisão (anel 1) só tem os 3 pontos de Bruto fora dela
    const g = treeOf(['brute', 'brute', 'brute', 'precision']);

    // Act
    const brute = view(g, 'brute');

    // Assert
    expect(brute.canRefund).toBe(false);
    expect(brute.refundLock).toEqual({ key: 'tree.refund.ring', params: { node: 'precision', ring: 1, need: rings[1]!, branch: 'fury' } });
  });

  it('requisito: diz qual talento pede quantos pontos aqui', () => {
    // Arrange: Instinto Assassino pede 2 em Precisão
    const g = treeOf(['brute', 'brute', 'brute', 'precision', 'precision', 'killer_instinct']);

    // Act
    const precision = view(g, 'precision');

    // Assert
    expect(precision.refundLock).toEqual({ key: 'tree.refund.req', params: { node: 'killer_instinct', n: 2 } });
    expect(view(g, 'killer_instinct')).toMatchObject({ canRefund: true, refundLock: null });
  });

  it('o travado por requisito diz o que falta e quanto (não só "o nó anterior")', () => {
    // Arrange
    const g = treeOf(['brute', 'brute', 'brute', 'precision']);
    g.char!.talentPoints = 1;

    // Act
    const killer = view(g, 'killer_instinct');
    const fuse = buildState(g, []).tree!.entries.find((e) => e.reqAny)!;

    // Assert
    expect(killer.lock).toEqual({ key: 'tree.lock.req', params: { ids: 'precision', n: 2 } });
    expect(fuse.lock?.key).toMatch(/^tree\.lock\.(reqAny|ring)$/);
  });
});

describe('Talentos: Redistribuir só os pontos de Talento', () => {
  it('devolve os pontos de Talento e os Votos; os ranks de skill e as Insígnias ficam', () => {
    // Arrange
    const g = treeOf(['brute', 'brute', 'thick']);
    const c = g.char!;
    c.level = 20;
    c.skillPoints = 1;
    const main = c.loadout[0]!;
    expect(g.apply({ type: 'allocNode', nodeId: main }).ok).toBe(true);
    const ranks = c.tree[main];
    const insignias = structuredClone(c.insignias);

    // Act
    const r = g.apply({ type: 'resetTree', part: 'talents' });

    // Assert
    expect(r.ok).toBe(true);
    expect(c.talentPoints).toBe(3);
    expect(g.talentSpent(c)).toBe(0);
    expect(c.tree[main]).toBe(ranks);
    expect(c.skillPoints).toBe(0);
    expect(c.insignias).toEqual(insignias);
  });

  it('a tela de Skills devolve só os ranks; os talentos ficam', () => {
    // Arrange
    const g = treeOf(['brute', 'brute']);
    const c = g.char!;
    c.level = 20;
    c.skillPoints = 1;
    g.apply({ type: 'allocNode', nodeId: c.loadout[0]! });
    const skillSpent = buildState(g, []).tree!.skillSpent;

    // Act
    const r = g.apply({ type: 'resetTree', part: 'skills' });

    // Assert
    expect(skillSpent).toBe(1);
    expect(r.ok).toBe(true);
    expect([c.skillPoints, c.talentPoints, c.tree.brute]).toEqual([1, 0, 2]);
    expect(buildState(g, []).tree!.skillSpent).toBe(0);
  });

  it('sem nada na parte pedida, recusa sem gastar o Redistribuir grátis', () => {
    // Arrange: só ranks de skill comprados
    const g = freshGame();
    g.char!.level = 20;
    g.char!.skillPoints = 1;
    expect(g.apply({ type: 'allocNode', nodeId: g.char!.loadout[0]! }).ok).toBe(true);

    // Act
    const r = g.apply({ type: 'resetTree', part: 'talents' });

    // Assert
    expect(r.err).toBe('err.nothingToReset');
    expect(buildState(g, []).tree!.freeReset).toBe(true);
  });

  it('o grátis da Era vale uma vez para qualquer parte; depois o Redistribuir custa ouro', () => {
    // Arrange: sem ouro
    const g = treeOf(['brute', 'brute']);
    const c = g.char!;
    c.level = 20;
    c.skillPoints = 1;
    expect(g.apply({ type: 'allocNode', nodeId: c.loadout[0]! }).ok).toBe(true);
    g.eco.spend([{ kind: 'gold', amount: g.eco.balance('gold') }], 'test');

    // Act
    const first = g.apply({ type: 'resetTree', part: 'talents' });
    const second = g.apply({ type: 'resetTree', part: 'skills' });

    // Assert
    expect(first.ok).toBe(true);
    expect(second.err).toBe('err.cost');
    expect(buildState(g, []).tree!.freeReset).toBe(false);
  });
});

describe('Talentos: Votos e somas', () => {
  it('Mão Firme avisa quantos pontos em Crítico deixam de valer, e depois de comprada a soma de crítico vem riscada', () => {
    // Arrange: um caminho até a Mão Firme passando por Crítico
    const g = freshGame();
    const c = g.char!;
    c.talentPoints = 200;
    for (const id of ['brute', 'brute', 'brute', 'precision', 'precision']) expect(g.apply({ type: 'allocNode', nodeId: id }).ok).toBe(true);
    // o resto do ramo fora de Crítico, até a Mão Firme abrir (Tempestade comprada e os pontos do último anel)
    const rest = nodes.filter((n) => n.branch === 'fury' && n.sub !== 'crit' && !n.vow);
    for (let i = 0; i < 100 && !g.nodeAvailability(c, 'vow_steady_hand').ok; i++) {
      const next = rest.find((n) => g.nodeAvailability(c, n.id).ok);
      if (!next) break;
      g.apply({ type: 'allocNode', nodeId: next.id });
    }
    expect(g.nodeAvailability(c, 'vow_steady_hand').ok).toBe(true);

    // Act
    const warnBefore = buildState(g, []).tree!.vowWarnings.find((w) => w.vow === 'vow_steady_hand');
    expect(g.apply({ type: 'allocNode', nodeId: 'vow_steady_hand' }).ok).toBe(true);
    const tree = buildState(g, []).tree!;

    // Assert
    expect(warnBefore).toMatchObject({ bought: false, key: 'tree.warn.noCrit', ids: ['precision'], pts: 2 });
    expect(tree.statTotals.find((x) => x.stat === 'critChanceInc')).toMatchObject({ off: true });
    expect(tree.statTotals.find((x) => x.stat === 'physInc')?.off).toBeUndefined();
  });

  it('sem Mão Firme nenhuma soma vem riscada', () => {
    // Arrange
    const g = treeOf(['brute', 'brute', 'brute', 'precision']);

    // Act
    const totals = buildState(g, []).tree!.statTotals;

    // Assert
    expect(totals.some((x) => x.off)).toBe(false);
  });
});

describe('Talentos: o ponto na tela certa', () => {
  it('ponto de Talento com talento aberto acende Talentos, não Skills', () => {
    // Arrange
    const g = freshGame();
    g.char!.skillPoints = 0;
    g.char!.talentPoints = 1;

    // Act
    const a = buildState(g, []).attention;

    // Assert
    expect(a.talents).toBe('dot');
    expect(a.skills).toBeUndefined();
  });

  it('ponto de skill esperando o teto do nível não acende Skills', () => {
    // Arrange: nível 3, rank 2 só no 4
    const g = freshGame();
    g.char!.level = 3;
    g.char!.skillPoints = 1;

    // Act
    const s = buildState(g, []);

    // Assert
    expect(s.tree!.skills.some((x) => x.canRankUp)).toBe(false);
    expect(s.attention.skills).toBeUndefined();
  });
});

// Helpers

function view(g: Game, id: string) {
  return buildState(g, []).tree!.entries.find((e) => e.id === id)!;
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
  g.char!.skillPoints = 0;
  return g;
}
