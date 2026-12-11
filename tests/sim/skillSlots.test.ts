import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { presetById } from '../../src/sim/bot';
import { slotOpenNow } from '../../src/sim/slots';
import { xpToNext } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import pt from '../../src/i18n/pt-BR.json';
import { makeGame } from './helpers';

const cls = DATA.classes.classes[0]!;
const KINDS = ['main', 'area', 'buff', 'ultimate'] as const;
const ofKind = (k: string) => cls.skills.filter((s) => s.kind === k).map((s) => s.id);

describe('vagas de skill: 3 opções por vaga', () => {
  it('cada vaga tem 3 skills, todas com nome, descrição e ícone de texto', () => {
    // Arrange
    const texts = pt as Record<string, unknown>;

    // Act
    const counts = KINDS.map((k) => ofKind(k).length);
    const missing = cls.skills.filter((s) => !texts[`skill.${s.id}`] || !texts[`skill.${s.id}.desc`]).map((s) => s.id);

    // Assert
    expect(counts).toEqual([3, 3, 3, 3]);
    expect(missing).toEqual([]);
  });

  it('os 3 presets juntos usam as 12 skills (o simulador mede todas)', () => {
    // Act
    const used = new Set(['blood_whirl', 'living_wall', 'thunder_hammer'].flatMap((id) => presetById(id).loadout));

    // Assert
    expect([...used].toSorted()).toEqual(cls.skills.map((s) => s.id).toSorted());
  });
});

describe('vagas abrem por marco, com as skills da vaga no rank 1 de graça', () => {
  it('herói novo: só a principal aberta, as 3 principais no rank 1, nenhum ponto gasto', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;

    // Act
    const ranks = ofKind('main').map((id) => c.tree[id] ?? 0);

    // Assert
    expect(c.slotsOpen).toEqual(['main']);
    expect(ranks).toEqual([1, 1, 1]);
    expect(g.treeSpent(c)).toBe(0);
    expect(c.loadout).toEqual(['cleave', null, null, null]);
    expect(g.nodeAvailability(c, 'whirlwind').err).toBe('err.slotLocked');
  });

  it('nível 2 abre a vaga de área e já equipa a skill do preset', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;

    // Act
    g.addXp(c, xpToNext(1));

    // Assert
    expect(c.level).toBeGreaterThanOrEqual(2);
    expect(c.slotsOpen).toContain('area');
    expect(ofKind('area').map((id) => c.tree[id])).toEqual([1, 1, 1]);
    expect(c.loadout[1]).toBe(presetById(c.preset).loadout[1]);
    expect(g.toasts.some((t) => t.key === 'toast.slotOpen.area')).toBe(true);
    expect(g.treeSpent(c)).toBe(0);
  });

  it('vencer o Pátio abre o buff; chegar ao Salão abre a suprema', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    c.level = 5;

    // Act
    c.progress.cleared.push('z1');
    g.syncSlots(c);
    const afterPatio = [...c.slotsOpen];
    c.mapChoice = { zone: 'z2', circle: 0 };
    g.syncSlots(c);

    // Assert
    expect(afterPatio).toEqual(['main', 'area', 'buff']);
    expect(c.slotsOpen).toEqual(['main', 'area', 'buff', 'ultimate']);
    expect(c.loadout.every((x) => x !== null)).toBe(true);
    expect(g.treeSpent(c)).toBe(0);
  });

  it('a regra de cada vaga vem dos dados (classes.json → slotUnlock)', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;

    // Act / Assert: nada além da principal no começo; a regra de área segue o nível dos dados
    expect(KINDS.map((k) => slotOpenNow(c, k))).toEqual([true, false, false, false]);
    c.level = cls.slotUnlock.area?.level ?? 99;
    expect(slotOpenNow(c, 'area')).toBe(true);
  });

  it('herói que pula a campanha começa com todas as vagas abertas', () => {
    // Arrange
    const g = makeGame();
    g.s.campaignDone = true;

    // Act
    g.apply({ type: 'createChar', name: 'Veterano', skipCampaign: true });

    // Assert
    expect(g.char!.slotsOpen).toEqual(['main', 'area', 'buff', 'ultimate']);
  });

  it('o ponto só sobe rank: a skill de vaga fechada não aceita ponto', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    c.skillPoints = 3;

    // Act
    const r = g.apply({ type: 'allocNode', nodeId: 'warcry' });

    // Assert
    expect(r.err).toBe('err.slotLocked');
    expect(c.skillPoints).toBe(3);
  });
});

describe('respec e troca livre para experimentar', () => {
  it('trocar a skill da vaga é grátis entre as que a vaga já tem', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;

    // Act
    const a = g.apply({ type: 'setLoadout', slot: 0, skillId: 'riposte' });
    const b = g.apply({ type: 'setLoadout', slot: 0, skillId: 'heavy' });

    // Assert
    expect([a.ok, b.ok]).toEqual([true, true]);
    expect(c.loadout[0]).toBe('heavy');
    expect(c.skillPoints).toBe(0);
  });

  it('devolver rank: cada clique devolve 1 ponto, sem custo, até o rank grátis', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    c.level = 12;
    c.skillPoints = 2;
    g.apply({ type: 'allocNode', nodeId: 'cleave' });
    g.apply({ type: 'allocNode', nodeId: 'cleave' });
    const gold = g.eco.balance('gold');

    // Act
    const first = g.apply({ type: 'refundSkill', skillId: 'cleave' });
    const second = g.apply({ type: 'refundSkill', skillId: 'cleave' });
    const third = g.apply({ type: 'refundSkill', skillId: 'cleave' });

    // Assert
    expect([first.ok, second.ok]).toEqual([true, true]);
    expect(third.err).toBe('err.nothingToRefund');
    expect(c.tree.cleave).toBe(1);
    expect(c.skillPoints).toBe(2);
    expect(g.eco.balance('gold')).toBe(gold);
  });

  it('devolver rank de skill não fecha anel da árvore (os anéis contam só pontos de Talento no ramo)', () => {
    // Arrange: Fúria com 3 pontos de Talento abre o anel 1; o Golpe Cortante tem 1 rank pago
    const g = makeGame();
    const c = g.char!;
    c.level = 20;
    c.talentPoints = DATA.classes.treeTiers[1]! + 1;
    c.skillPoints = 1;
    for (let i = 0; i < DATA.classes.treeTiers[1]!; i++) g.apply({ type: 'allocNode', nodeId: 'brute' });
    g.apply({ type: 'allocNode', nodeId: 'cleave' });
    expect(g.apply({ type: 'allocNode', nodeId: 'precision' }).ok).toBe(true);

    // Act
    const r = g.apply({ type: 'refundSkill', skillId: 'cleave' });

    // Assert
    expect(r.ok).toBe(true);
    expect([c.tree.cleave, c.skillPoints, c.tree.precision]).toEqual([1, 1, 1]);
  });

  it('a janela mostra o que dá para devolver', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    c.level = 8;
    c.skillPoints = 1;
    g.apply({ type: 'allocNode', nodeId: 'cleave' });

    // Act
    const views = buildState(g, []).tree!.skills;

    // Assert
    expect(views.find((s) => s.id === 'cleave')?.canRefund).toBe(true);
    expect(views.find((s) => s.id === 'heavy')?.canRefund).toBe(false);
  });

  it('o reset da árvore devolve tudo e mantém o rank grátis das vagas abertas', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    c.level = 12;
    c.skillPoints = 3;
    g.apply({ type: 'allocNode', nodeId: 'cleave' });
    g.apply({ type: 'allocNode', nodeId: 'brute' });
    g.apply({ type: 'allocNode', nodeId: 'brute' });

    // Act
    const r = g.apply({ type: 'resetTree' });

    // Assert
    expect(r.ok).toBe(true);
    expect(c.skillPoints).toBe(3);
    expect(ofKind('main').map((id) => c.tree[id])).toEqual([1, 1, 1]);
    expect(c.tree.brute ?? 0).toBe(0);
  });
});

describe('textos montados em tempo de execução', () => {
  it('toda vaga com regra tem aviso de abertura e dica de quando abre', () => {
    // Arrange
    const texts = pt as Record<string, unknown>;
    const ruleKeys = Object.values(cls.slotUnlock).flatMap((r) => Object.keys(r ?? {}));

    // Act
    const missing = [
      ...Object.keys(cls.slotUnlock).map((k) => `toast.slotOpen.${k}`),
      ...ruleKeys.map((k) => `skills.opens.${k}`),
      'err.slotLocked', 'err.nothingToRefund', 'err.refundBreaksTier', 'skills.refund',
    ].filter((k) => !texts[k]);

    // Assert
    expect(missing).toEqual([]);
  });
});

describe('respec: propriedades', () => {
  it('nenhuma sequência de comprar, devolver e trocar cria ponto, tira rank grátis ou deixa talento sem a faixa', async () => {
    const ids = [...cls.skills.map((s) => s.id), ...cls.nodes.map((n) => n.id)];
    const op = fc.oneof(
      fc.record({ type: fc.constant('allocNode' as const), id: fc.constantFrom(...ids) }),
      fc.record({ type: fc.constant('refundSkill' as const), id: fc.constantFrom(...cls.skills.map((s) => s.id)) }),
      fc.record({ type: fc.constant('setLoadout' as const), id: fc.constantFrom(...cls.skills.map((s) => s.id)) }),
    );
    await fc.assert(fc.property(fc.array(op), (ops) => {
      // Arrange
      const g = makeGame();
      const c = g.char!;
      c.level = 40;
      c.progress.cleared.push('z1');
      c.mapChoice = { zone: 'z2', circle: 0 };
      g.syncSlots(c);
      c.skillPoints = 30;
      const total = c.skillPoints + g.treeSpent(c);

      // Act
      for (const o of ops) {
        if (o.type === 'setLoadout') g.apply({ type: 'setLoadout', slot: cls.slotKinds.indexOf(cls.skills.find((s) => s.id === o.id)!.kind), skillId: o.id });
        else if (o.type === 'allocNode') g.apply({ type: 'allocNode', nodeId: o.id });
        else g.apply({ type: 'refundSkill', skillId: o.id });
      }

      // Assert
      const spent = g.treeSpent(c);
      expect(c.skillPoints + spent).toBe(total);
      expect(cls.skills.every((s) => (c.tree[s.id] ?? 0) >= 1)).toBe(true);
      for (const n of cls.nodes) {
        const r = c.tree[n.id] ?? 0;
        if (r > 0) expect(spent - r).toBeGreaterThanOrEqual(DATA.classes.treeTiers[n.tier] ?? 0);
      }
      expect(c.loadout.every((sid) => sid === null || (c.tree[sid] ?? 0) >= 1)).toBe(true);
    }), { numRuns: 60 });
  });
});

describe('troca do jogador e a automação', () => {
  it('a distribuição automática não desfaz a skill que o jogador escolheu para a vaga', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    c.level = 8;
    c.progress.cleared.push('z1');
    g.syncSlots(c);
    g.apply({ type: 'setLoadout', slot: 2, skillId: 'ironskin' });
    c.skillPoints = 3;

    // Act
    g.apply({ type: 'suggest' });

    // Assert
    expect(c.loadout[2]).toBe('ironskin');
    expect(c.skillPoints).toBeLessThan(3);
  });

  it('escolher um preset põe a barra dele nas vagas abertas', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    c.level = 8;
    c.progress.cleared.push('z1');
    g.syncSlots(c);

    // Act
    g.apply({ type: 'setPreset', presetId: 'living_wall' });

    // Assert
    expect(c.loadout.slice(0, 3)).toEqual(presetById('living_wall').loadout.slice(0, 3));
  });
});
