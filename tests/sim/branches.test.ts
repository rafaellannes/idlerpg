import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import type { MapRun } from '../../src/sim/combat';
import { loadoutSkills, resolveSkill } from '../../src/sim/skills';
import { computeStats, skillDef } from '../../src/sim/stats';
import pt from '../../src/i18n/pt-BR.json';
import { triggerParams } from '../../src/sim/snapshot';
import { makeGame } from './helpers';

const skills = DATA.classes.classes[0]!.skills;

describe('marcos das skills (subárvore por skill)', () => {
  it('toda skill tem marcos em 2, 4, 6 e 8, com escolha entre 2 no 4 e no 8', () => {
    for (const s of skills) {
      // Act
      const at = (n: number) => s.ranks.find((r) => r.at === n);

      // Assert
      expect([2, 4, 6, 8].every((n) => at(n)), s.id).toBe(true);
      expect(at(4)?.options?.length, s.id).toBe(2);
      expect(at(8)?.options?.length, s.id).toBe(2);
      expect(at(2)?.id && at(6)?.id, s.id).toBeTruthy();
    }
  });

  it('todo marco tem nome e descrição na interface', () => {
    // Arrange
    const ids = skills.flatMap((s) => s.ranks.flatMap((r) => [r.id, ...(r.options ?? []).map((o) => o.id)]).filter((x): x is string => !!x));
    const texts = pt as Record<string, unknown>;

    // Act
    const missing = ids.filter((id) => !texts[`branch.${id}`] || !texts[`branch.${id}.desc`]);

    // Assert
    expect(missing).toEqual([]);
  });
});

describe('texto dos marcos', () => {
  it('todo número do texto de um marco existe nos dados dele (nada de "{chave}" cru na tela)', () => {
    // Arrange
    const texts = pt as Record<string, unknown>;
    const steps = skills.flatMap((s) => s.ranks.flatMap((r) => [r, ...(r.options ?? [])]))
      .filter((st): st is typeof st & { id: string } => typeof st.id === 'string');

    // Act
    const bad = steps.flatMap((st) => {
      // Os números do gatilho do marco entram com o prefixo trig_ (o mesmo achatador que o worker usa).
      const keys = new Set([...Object.keys({ ...st.set, ...st.add }), ...Object.keys(triggerParams(st.triggers?.[0]))]);
      const desc = texts[`branch.${st.id}.desc`];
      const holes = [...(typeof desc === 'string' ? desc : '').matchAll(/\{(\w+)\}/g)].map((m) => m[1]!);
      return holes.filter((h) => !keys.has(h)).map((h) => `${st.id}: {${h}}`);
    });

    // Assert
    expect(bad).toEqual([]);
  });
});

describe('resolveSkill com escolhas', () => {
  it('sem escolha vale a primeira opção (o idle nunca fica sem o marco)', () => {
    // Act
    const r = resolveSkill(skillDef('cleave'), 4, [null, null]);

    // Assert: Corte Largo = 1 + 2 alvos
    expect(r.targets).toBe(3);
  });

  it('a escolha troca o efeito do marco', () => {
    // Act
    const r = resolveSkill(skillDef('cleave'), 4, [null, null], { 4: 'cleave_bleed' });

    // Assert
    expect([r.targets, r.bleed]).toEqual([1, 0.4]);
  });

  it('o marco de elemento converte e traz a doença do elemento', () => {
    // Act
    const r = resolveSkill(skillDef('cleave'), 8, [null, null], { 8: 'cleave_frost' });

    // Assert
    expect(r.convert).toEqual({ to: 'cold', pct: 0.5 });
    expect(r.chill).toBeCloseTo(0.1);
  });

  it('marco acima do rank ainda não vale', () => {
    // Act
    const r = resolveSkill(skillDef('cleave'), 3, [null, null], { 4: 'cleave_bleed' });

    // Assert
    expect(r.bleed).toBe(0);
  });
});

describe('comando chooseBranch', () => {
  it('guarda a escolha e muda a skill equipada', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    c.tree.cleave = 4;

    // Act
    const res = g.apply({ type: 'chooseBranch', skillId: 'cleave', at: 4, optionId: 'cleave_bleed' });

    // Assert
    expect(res.ok).toBe(true);
    expect(loadoutSkills(c)[0]!.bleed).toBeCloseTo(0.4);
  });

  it('recusa opção que não é daquele marco', () => {
    // Act
    const res = makeGame().apply({ type: 'chooseBranch', skillId: 'cleave', at: 4, optionId: 'cleave_frost' });

    // Assert
    expect(res.ok).toBe(false);
  });
});

describe('mecânicas novas dos marcos', () => {
  it('Quebra-Armadura: o alvo atingido passa a tomar mais dano', () => {
    // Arrange
    const { run, mk } = arena();
    const i = mk();
    const s = resolveSkill(skillDef('heavy'), 4, [null, null], { 4: 'heavy_sunder' });

    // Act
    run.hitMonster(i, { phys: 1, fire: 0, cold: 0, light: 0 }, s, false);

    // Assert
    expect(run.mon.vulnT[i]).toBeGreaterThan(0);
  });

  it('Fúria Imortal: com o tempo ativo, a heroína não cai abaixo de 1 de vida', () => {
    // Arrange
    const { run } = arena();
    run.hero.undyingT = 2;

    // Act
    run.heroHit(999999, 'phys', 'skeleton', 'normal', true, -1);

    // Assert
    expect(run.hero.hp).toBe(1);
  });

  it('Pele Gelada: quem bate corpo a corpo fica lento', () => {
    // Arrange
    const { run } = arena({ ironskin: { 8: 'skin_frost' } });
    const i = run.mon.spawn('skeleton', 'normal', 5, run.hero.x + 0.5, run.hero.y, 0, []);

    // Act
    run.heroHit(1, 'phys', 'skeleton', 'normal', true, i);

    // Assert
    expect(run.mon.chillStacks[i]).toBeGreaterThan(0);
  });
});

// Helpers

function arena(branches: Record<string, Record<number, string>> = {}): { run: MapRun; mk: () => number } {
  const g = makeGame();
  const c = g.char!;
  c.tree.ironskin = 8;
  c.loadout = ['cleave', null, 'ironskin', null];
  for (const [sid, ch] of Object.entries(branches)) c.branches[sid] = Object.fromEntries(Object.entries(ch).map(([k, v]) => [String(k), v]));
  g.tick();
  const run = g.run!;
  run.setStats(computeStats(c), loadoutSkills(c), c.ai);
  run.hero.hp = run.stats.life;
  run.mon.clear();
  return { run, mk: () => run.mon.spawn('skeleton', 'normal', 5, 5, 5, 0, []) };
}
