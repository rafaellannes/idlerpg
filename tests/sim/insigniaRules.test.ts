import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import ptBR from '../../src/i18n/pt-BR.json';
import { DATA } from '../../src/sim/data';
import { buildState, insigniaParams } from '../../src/sim/snapshot';
import { insigniaFits, insigniaRefusal, loadoutSkills, resolveSkill, socketPlan } from '../../src/sim/skills';
import { gainOf, insigniaNeed, measure, referenceLife } from '../../src/sim/insigniaPreview';
import { classOf, computeStats, skillDef } from '../../src/sim/stats';
import type { FrameFx, MapRun } from '../../src/sim/combat';
import type { Game } from '../../src/sim/game';
import { makeGame } from './helpers';

const SKILLS = classOf(makeGame().char!).skills;
const IDS = DATA.insignias.insignias.map((i) => i.id);
const ELEMENTS = DATA.insignias.insignias.filter((i) => i.family === 'element').map((i) => i.id);
const dict = ptBR as Record<string, unknown>;

describe('insigniaRefusal: cabe ou dá motivo', () => {
  it('should socket when there is no reason and refuse with that reason otherwise, for any skill and Insígnia', async () => {
    await fc.assert(fc.property(fc.constantFrom(...SKILLS), fc.constantFrom(...IDS), (def, id) => {
      // Arrange
      const g = makeGame();
      g.eco.grant(`ins:${id}`, 1, 'teste');

      // Act
      const reason = insigniaRefusal(DATA.insigniaById.get(id)!, def);
      const result = g.apply({ type: 'setInsignia', skillId: def.id, index: 0, insigniaId: id });

      // Assert
      expect(result).toEqual(reason ? { ok: false, err: reason } : { ok: true });
      if (reason) expect(dict[reason], reason).toBeTypeOf('string');
    }), { numRuns: SKILLS.length * IDS.length * 3 });
  });

  it('should state the rule in words for each kind of refusal', () => {
    const reason = (ins: string, skill: string) => dict[insigniaRefusal(DATA.insigniaById.get(ins)!, skillDef(skill)) ?? ''];

    expect(reason('wide', 'cleave')).toBe('só skills de área');
    expect(reason('quick_cd', 'cleave')).toBe('só com recarga');
    expect(reason('stun', 'blades')).toBe('só corpo a corpo');
    expect(reason('duration', 'cleave')).toBe('só buffs');
    expect(reason('brutality', 'ironskin')).toBe('auras não recebem Insígnias');
  });

  it.each([
    ['chain', 'whirlwind', 'ins.no.has_area'], ['chain', 'seismic', 'ins.no.has_area'], ['chain', 'leap', 'ins.no.has_area'],
    ['chain', 'unleash', 'ins.no.has_area'], ['chain', 'blades', 'ins.no.melee'], ['haste', 'whirlwind', 'ins.no.fixed_time'],
    ['haste', 'leap', 'ins.no.fixed_time'], ['stun', 'leap', 'ins.no.always_stuns'],
  ])('should refuse %s on %s, where it would do nothing', (ins, skill, reason) => {
    expect(insigniaRefusal(DATA.insigniaById.get(ins)!, skillDef(skill))).toBe(reason);
  });

  it('should change some number of every attack skill it fits, unless the skill lacks what it needs', () => {
    const idle: string[] = [];
    for (const def of SKILLS.filter((s) => s.tags.includes('attack'))) {
      for (const ins of DATA.insignias.insignias.filter((i) => insigniaFits(i, def))) {
        const stats = computeStats(makeGame().char!);
        const current = resolveSkill(def, 1, [null, null]);
        const g = preview(def.id, ins.id);
        const lacks = insigniaNeed(stats, current, ins.id)?.chance === 0;
        if (!lacks && !g.single && !g.clear && !g.defense) idle.push(`${ins.id} + ${def.id}`);
      }
    }
    expect(idle).toEqual([]);
  });

  it('should list every Insígnia with family and reason in each skill of the snapshot', () => {
    const view = buildState(makeGame(), []).tree!.skills;

    for (const sk of view) expect(sk.insigniaRules.map((r) => r.id)).toEqual(IDS);
    expect(view.find((s) => s.id === 'cleave')!.insigniaRules.find((r) => r.id === 'wide')).toMatchObject({ family: 'force', reason: 'ins.no.area' });
  });
});

describe('um elemento por skill', () => {
  it('should ask to swap, naming both, and change nothing without the confirmation', () => {
    // Arrange
    const g = withElements();
    g.apply({ type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: 'conv_light' });

    // Act
    const r = g.apply({ type: 'setInsignia', skillId: 'cleave', index: 1, insigniaId: 'conv_fire' });

    // Assert
    expect(r).toEqual({ ok: false, err: 'confirm.swapElement', errParams: { from: 'ins.conv_light', to: 'ins.conv_fire' }, needsConfirm: true });
    expect(g.char!.insignias.cleave).toEqual(['conv_light', null]);
    expect(g.eco.balance('ins:conv_fire')).toBe(1);
  });

  it('should replace the element in its own socket and give it back when confirmed', () => {
    // Arrange
    const g = withElements();
    g.eco.grant('ins:brutality', 1, 'teste');
    g.apply({ type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: 'brutality' });
    g.apply({ type: 'setInsignia', skillId: 'cleave', index: 1, insigniaId: 'conv_light' });

    // Act
    const r = g.apply({ type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: 'conv_fire', confirm: true });

    // Assert
    expect(r).toEqual({ ok: true });
    expect(g.char!.insignias.cleave).toEqual(['brutality', 'conv_fire']);
    expect(g.eco.balance('ins:conv_light')).toBe(1);
  });

  it('should never leave two elements in a skill, whatever the sequence of commands', async () => {
    const command = fc.record({ index: fc.integer({ min: 0, max: 1 }), id: fc.option(fc.constantFrom(...ELEMENTS, 'brutality')), confirm: fc.boolean() });

    await fc.assert(fc.property(fc.array(command), (cmds) => {
      const g = withElements();
      for (const c of cmds) g.apply({ type: 'setInsignia', skillId: 'cleave', index: c.index, insigniaId: c.id, confirm: c.confirm });
      const pair = g.char!.insignias.cleave ?? [null, null];
      expect(pair.filter((x) => x && ELEMENTS.includes(x)).length).toBeLessThanOrEqual(1);
    }));
  });

  it('should plan the free socket for anything that is not a second element', () => {
    expect(socketPlan(['brutality', null], 1, 'conv_fire')).toEqual({ index: 1, swaps: null });
    expect(socketPlan(['conv_light', null], 0, 'conv_fire')).toEqual({ index: 0, swaps: null });
    expect(socketPlan(['conv_light', null], 1, 'conv_fire')).toEqual({ index: 0, swaps: 'conv_light' });
  });
});

describe('prévia em três números', () => {
  it('should show the Estopim as clear damage on the Redemoinho, with nothing on the single target', () => {
    const gain = preview('whirlwind', 'fuse');

    expect(gain.clear).toBeGreaterThan(0);
    expect(gain.single).toBe(0);
  });

  it.each([
    ['whirlwind', 'wide'], ['cleave', 'chain'], ['whirlwind', 'quick_cd'], ['cleave', 'embers'], ['cleave', 'conv_light'],
  ])('should show clear damage for %s + %s', (skill, ins) => {
    expect(preview(skill, ins).clear).toBeGreaterThan(0);
  });

  it.each([['cleave', 'vamp'], ['cleave', 'stun']])('should show defense for %s + %s', (skill, ins) => {
    expect(preview(skill, ins).defense).toBeGreaterThan(0);
  });

  it('should only count the Fagulha when the skill can shock', () => {
    expect(preview('cleave', 'spark').clear).toBe(0);
    expect(preview('cleave', 'spark', ['conv_light', null]).clear).toBeGreaterThan(0);
  });

  it('should send the gain of each held Insígnia in the snapshot', () => {
    // Arrange
    const g = makeGame();
    g.char!.tree.whirlwind = 1;
    g.eco.grant('ins:fuse', 1, 'teste');

    // Act
    const opt = buildState(g, []).tree!.skills.find((s) => s.id === 'whirlwind')!.insigniaOptions.find((o) => o.id === 'fuse')!;

    // Assert
    expect(opt.gain.clear).toBeGreaterThan(0);
  });
});

describe('dependências', () => {
  it('should warn that the Fagulha does nothing until the skill can shock', () => {
    // Arrange
    const g = withElements();
    const need = () => buildState(g, []).tree!.skills.find((s) => s.id === 'cleave')!.insigniaRules.find((r) => r.id === 'spark')!.need;
    const before = need();

    // Act
    g.apply({ type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: 'conv_light' });
    const after = need();

    // Assert
    expect(before).toEqual({ kind: 'shock', chance: 0, warn: 'ins.needs.shock.none' });
    expect(after!.chance).toBeGreaterThan(0);
    expect(after!.warn).toBeNull();
  });

  it('should show the crit chance for the Estilhaço and nothing for who depends on nothing', () => {
    const rules = buildState(makeGame(), []).tree!.skills.find((s) => s.id === 'cleave')!.insigniaRules;

    expect(rules.find((r) => r.id === 'shatter')!.need).toMatchObject({ kind: 'crit', warn: null });
    expect(rules.find((r) => r.id === 'brutality')!.need).toBeNull();
  });
});

describe('quadro da arena: Insígnias no golpe', () => {
  it('should mark only the first use after a socket and carry the ids in cast and hit', () => {
    // Arrange
    const { g, run } = arena();
    g.eco.grant('ins:brutality', 1, 'teste');
    g.apply({ type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: 'brutality' });

    // Act
    const first = swing(g, run);
    const second = swing(g, run);

    // Assert
    expect(casts(first)).toEqual([expect.objectContaining({ ins: ['brutality'], fresh: true })]);
    expect(casts(second)).toEqual([expect.not.objectContaining({ fresh: true })]);
    expect(hits(first)).toEqual([expect.objectContaining({ ins: ['brutality'] })]);
  });

  it('should mark the target only the Corrente reaches and the hit the Carrasco boosted', () => {
    // Arrange
    const { g, run } = arena();
    for (const id of ['chain', 'execute']) g.eco.grant(`ins:${id}`, 1, 'teste');
    g.apply({ type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: 'chain' });
    g.apply({ type: 'setInsignia', skillId: 'cleave', index: 1, insigniaId: 'execute' });
    const s = loadoutSkills(g.char!)[0]!;

    // Act
    const out = swing(g, run, s.targets, 0.2);

    // Assert
    expect(hits(out).map((h) => !!h.extra)).toEqual([...Array<boolean>(s.targets - 1).fill(false), true]);
    expect(hits(out).every((h) => h.exec)).toBe(true);
  });
});

// Helpers

function withElements(): Game {
  const g = makeGame();
  for (const id of ELEMENTS) g.eco.grant(`ins:${id}`, 1, 'teste');
  return g;
}

function preview(skill: string, ins: string, pair: [string | null, string | null] = [null, null]) {
  const stats = computeStats(makeGame().char!);
  const current = resolveSkill(skillDef(skill), 1, pair);
  const life = referenceLife(stats, current);
  const next = resolveSkill(skillDef(skill), 1, [pair[0] ?? ins, pair[0] ? ins : null]);
  return gainOf(measure(stats, current, life), measure(stats, next, life));
}

function arena(): { g: Game; run: MapRun } {
  const g = makeGame();
  g.tick();
  const run = g.run!;
  run.mon.clear();
  run.hero.x = 8;
  run.hero.y = 6;
  return { g, run };
}

/** Um uso da skill principal em `n` esqueletos novos e resistentes, com a vida na fração `hp`. */
function swing(g: Game, run: MapRun, n = 1, hp = 1): FrameFx[] {
  run.mon.clear();
  const list = Array.from({ length: n }, (_, k) => {
    const i = run.mon.spawn('skeleton', 'normal', 5, 9 + k * 0.1, 6, 0, []);
    run.mon.maxHp[i] = 1e9;
    run.mon.hp[i] = 1e9 * hp;
    return i;
  });
  run.fx = [];
  run.cast(0, loadoutSkills(g.char!)[0]!, list[0]!);
  return run.fx;
}

const casts = (fx: FrameFx[]) => fx.filter((f) => f.t === 'cast');
const hits = (fx: FrameFx[]) => fx.filter((f) => f.t === 'hit' && f.who === 'm') as Extract<FrameFx, { t: 'hit' }>[];

describe('o que a tela de Insígnias recebe pronto do worker', () => {
  it('toda regra traz os números da descrição, e cada opção diz em que encaixe entra (o 2º, com o 1º ocupado)', () => {
    // Arrange: a Brutalidade no 1º encaixe do Golpe; a Vastidão (não cabe) e o Carrasco guardados
    const g = makeGame();
    g.eco.grant('ins:brutality', 1, 'teste'); g.eco.grant('ins:execute', 1, 'teste'); g.eco.grant('ins:wide', 1, 'teste');
    g.apply({ type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: 'brutality' });

    // Act
    const view = buildState(g, []).tree!.skills.find((s) => s.id === 'cleave')!;

    // Assert
    expect(view.insigniaRules.filter((r) => JSON.stringify(r.params) !== JSON.stringify(insigniaParams(r.id))).map((r) => r.id)).toEqual([]);
    expect(view.insigniaRules.find((r) => r.id === 'wide')?.params).toEqual(insigniaParams('wide'));
    expect(view.insigniaOptions.map((o) => [o.id, o.index])).toEqual([['execute', 1]]);
  });
});
