import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { triggerSchema, type TriggerDef, type TriggerOn } from '../../src/data/schemas';
import { DATA, indexTriggers } from '../../src/sim/data';
import { resolveTriggers, TriggerRuntime, type ResolvedTrigger, type TrigEvent, type TrigHost } from '../../src/sim/triggers';
import { loadoutSkills } from '../../src/sim/skills';
import { makeGame } from './helpers';

const R = DATA.triggers.rules;

describe('triggerSchema', () => {
  it('deve aceitar os exemplos da especificação (Insígnia, talento e marco)', () => {
    // Arrange
    const examples = [
      { id: 'ins_spark', on: 'shock', effect: 'arc', dmg: { from: 'hit', eff: 0.3, type: 'light' }, jumps: 2, range: 2.5, chance: 0.5, icd: 0, procCoef: 0.4 },
      { id: 'node_echo_shield', on: 'block', effect: 'grant', grant: { fury: 10 }, chance: 1, icd: 2, procCoef: 0 },
      { id: 'skill_fever_burst', on: 'kill', when: { heroBuff: 'bloodfever' }, effect: 'explode',
        dmg: { from: 'main', eff: 1, apply: 'ailmentOnly' }, addAilment: { bleed: 1 }, radius: 1.6, chance: 1, icd: 0, procCoef: 0 },
    ];

    // Act
    const results = examples.map((e) => triggerSchema.safeParse(e).success);

    // Assert
    expect(results).toEqual([true, true, true]);
  });

  it.each([
    ['efeito sem os campos dele', { id: 'a', on: 'hit', effect: 'arc', dmg: { from: 'hit', eff: 1 }, range: 2, chance: 1, icd: 0, procCoef: 1 }],
    ['grant com coeficiente', { id: 'b', on: 'hit', effect: 'grant', grant: { fury: 1 }, chance: 1, icd: 0, procCoef: 0.5 }],
    ['condição com erro de digitação', { id: 'c', on: 'hit', effect: 'explode', dmg: { from: 'hit', eff: 1 }, radius: 1, chance: 1, icd: 0, procCoef: 1, when: { minTeir: 'rare' } }],
  ])('deve recusar %s', (_name, data) => {
    // Act
    const r = triggerSchema.safeParse(data);

    // Assert
    expect(r.success).toBe(false);
  });
});

describe('indexTriggers', () => {
  const t = (id: string, extra: Partial<TriggerDef> = {}): TriggerDef => triggerSchema.parse({ id, on: 'hit', effect: 'explode', dmg: { from: 'hit', eff: 1 }, radius: 1, chance: 1, icd: 0, procCoef: 1, ...extra });

  it('deve recusar id repetido entre fontes diferentes', () => {
    // Act
    const run = () => indexTriggers([{ where: 'a', list: [t('x')] }, { where: 'b', list: [t('x')] }], new Set(), new Set());

    // Assert
    expect(run).toThrow(/repetido: x/);
  });

  it('deve recusar invocação que não existe e skill de condição que não existe', () => {
    // Arrange
    const summon = triggerSchema.parse({ id: 's', on: 'kill', effect: 'summon', summon: 'fantasma', duration: 3, max: 1, chance: 1, icd: 0, procCoef: 0.4 });
    const when = t('w', { when: { skill: 'golpe_que_nao_existe' } });

    // Act
    const a = () => indexTriggers([{ where: 'a', list: [summon] }], new Set(['wandering_blade']), new Set());
    const b = () => indexTriggers([{ where: 'b', list: [when] }], new Set(), new Set(['cleave']));

    // Assert
    expect(a).toThrow(/invocação desconhecida/);
    expect(b).toThrow(/skill desconhecida/);
  });
});

describe('resolveTriggers', () => {
  it('a Insígnia encaixada vale só na skill onde está; o marco do Redemoinho e o talento entram com a fonte', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    c.level = 40;
    c.progress.cleared.push('z1');
    g.syncSlots(c);
    c.tree.whirlwind = 5;
    c.tree.raised_guard = 1;
    c.loadout = ['cleave', 'whirlwind', null, null];
    c.insignias.cleave = ['spark', null];

    // Act
    const list = resolveTriggers(c, loadoutSkills(c));

    // Assert
    expect(list.map((t) => [t.key, t.def.id, t.scopeSkill])).toEqual([
      ['ins:spark@cleave', 'ins_spark', 'cleave'],
      ['node:raised_guard', 'node_raised_guard_fury', null],
      [expect.stringMatching(/^skill:whirlwind@/), 'skill_ww_quake', null],
    ]);
  });

  it('herói novo, sem Insígnia nem talento com gatilho, não deve ter gatilho ativo', () => {
    // Arrange
    const g = makeGame();

    // Act
    const list = resolveTriggers(g.char!, loadoutSkills(g.char!));

    // Assert
    expect(list).toEqual([]);
  });
});

describe('TriggerRuntime', () => {
  it('deve disparar o gatilho do evento certo e passar profundidade e coeficiente adiante', () => {
    // Arrange
    const fired: { depth: number; coef: number }[] = [];
    const rt = new TriggerRuntime(1, { hasBuff: () => false, fire: (f) => fired.push({ depth: f.depth, coef: f.coef }) });
    rt.setTriggers([resolved('t1', { on: 'kill', procCoef: 0.5 })]);

    // Act
    rt.emit(root('hit', 0, rt.newChain()));
    rt.emit(root('kill', 0, rt.newChain()));
    rt.process();

    // Assert: chance efetiva 1 (não sorteia); os acertos do efeito levam 1 × 0,5
    expect(fired).toEqual([{ depth: 1, coef: 0.5 }]);
  });

  it('sem gatilho ativo, nada entra na fila (o combate fica como antes)', () => {
    // Arrange
    const rt = new TriggerRuntime(1, { hasBuff: () => false, fire: () => undefined });

    // Act
    rt.emit(root('hit', 0, rt.newChain()));

    // Assert
    expect(rt.pending).toBe(0);
  });

  it('a Insígnia só vale nos eventos cuja raiz é a skill onde ela está', () => {
    // Arrange
    let n = 0;
    const rt = new TriggerRuntime(1, { hasBuff: () => false, fire: () => { n++; } });
    rt.setTriggers([{ ...resolved('ins', {}), scopeSkill: 'heavy' }]);

    // Act
    rt.emit({ ...root('hit', 0, rt.newChain()), rootSkill: 'cleave' });
    rt.emit({ ...root('hit', 0, rt.newChain()), rootSkill: 'heavy' });
    rt.process();

    // Assert
    expect(n).toBe(1);
  });

  // Propriedades (docs/especificacao-unicos-gatilhos.md, 1.10), numa arena falsa: cada disparo atinge alguns monstros
  // e emite "acerto" (e "abate" no primeiro) com a profundidade e o coeficiente do efeito.
  const scenario = fc.record({
    triggers: fc.array(fc.record({
      on: fc.constantFrom<TriggerOn>('hit', 'kill', 'crit'),
      // Valores altos com frequência, senão as cadeias quase nunca passam de 2 elos e as regras de profundidade e de
      // "uma vez por cadeia" nunca são postas à prova.
      chance: fc.oneof(fc.constant(1), fc.double({ min: 0, max: 1, noNaN: true })),
      icd: fc.constantFrom(0, 0, 0.3, 1),
      procCoef: fc.oneof(fc.constant(1), fc.constant(0.9), fc.double({ min: 0, max: 1, noNaN: true })),
      direct: fc.constantFrom(false, false, false, true),
    }), { minLength: 1, maxLength: 6 }),
    roots: fc.array(fc.record({ tick: fc.integer({ min: 0, max: 15 }), on: fc.constantFrom<TriggerOn>('hit', 'kill', 'crit'), target: fc.nat(30), coef: fc.oneof(fc.constant(1), fc.double({ min: 0, max: 1, noNaN: true })) }), { maxLength: 40 }),
    fanout: fc.integer({ min: 0, max: 8 }),
    seed: fc.integer(),
  });

  it('nunca passa da profundidade, do limite por tick nem do tamanho da fila, e sempre termina', async () => {
    await fc.assert(fc.property(scenario, (sc) => {
      // Arrange
      const run = simulate(sc);

      // Assert
      for (const f of run.fires) { expect(f.depth).toBeLessThanOrEqual(R.maxDepth); expect(f.evDepth).toBeLessThan(R.maxDepth); }
      expect(Math.max(0, ...run.processedPerTick)).toBeLessThanOrEqual(R.maxPerTick);
      expect(Math.max(0, ...run.queueSizes)).toBeLessThanOrEqual(R.maxQueue);
      expect(run.endPending).toBe(0);
    }), { numRuns: 500 });
  });

  it('mesma semente e mesmos gatilhos dão sempre o mesmo registro', async () => {
    await fc.assert(fc.property(scenario, (sc) => {
      // Act
      const a = simulate(sc);
      const b = simulate(sc);

      // Assert
      expect(a.fires).toEqual(b.fires);
    }), { numRuns: 500 });
  });

  it('nenhum monstro é atingido duas vezes pelo mesmo gatilho na mesma cadeia', async () => {
    await fc.assert(fc.property(scenario, (sc) => {
      // Act
      const run = simulate(sc);

      // Assert
      expect(new Set(run.hits).size).toBe(run.hits.length);
    }), { numRuns: 500 });
  });

  it('dois disparos da mesma fonte nunca ficam mais perto que a recarga', async () => {
    await fc.assert(fc.property(scenario, (sc) => {
      // Act
      const run = simulate(sc);

      // Assert
      const last = new Map<string, number>();
      for (const f of run.fires) {
        const prev = last.get(f.key);
        if (prev !== undefined) expect(f.tick - prev).toBeGreaterThanOrEqual(f.icdTicks);
        last.set(f.key, f.tick);
      }
    }), { numRuns: 500 });
  });

  it('evento com coeficiente 0 nunca entra na fila (espinhos, reflexo e efeitos de coeficiente 0)', async () => {
    await fc.assert(fc.property(scenario, (sc) => {
      // Act
      const run = simulate(sc);

      // Assert
      expect(run.queuedZeroCoef).toBe(0);
      for (const f of run.fires) expect(f.evCoef).toBeGreaterThan(0);
    }), { numRuns: 500 });
  });
});

// Helpers

function resolved(id: string, extra: Partial<{ on: TriggerOn; chance: number; icd: number; procCoef: number; direct: boolean }>): ResolvedTrigger {
  const def = triggerSchema.parse({
    id, on: extra.on ?? 'hit', effect: 'explode', dmg: { from: 'hit', eff: 1 }, radius: 1,
    chance: extra.chance ?? 1, icd: extra.icd ?? 0, procCoef: extra.procCoef ?? 1, ...(extra.direct ? { when: { direct: true } } : {}),
  });
  return { key: `t:${id}`, def, icdTicks: Math.round(def.icd * DATA.config.tickRate), scopeSkill: null };
}

function root(on: TriggerOn, target: number, chain: number, coef = 1): TrigEvent {
  return { on, x: 0, y: 0, target, tier: 0, ail: 0, victimMaxHp: 0, pk: null, depth: 0, coef, chain, rootSkill: null };
}

interface Scenario {
  triggers: { on: TriggerOn; chance: number; icd: number; procCoef: number; direct: boolean }[];
  roots: { tick: number; on: TriggerOn; target: number; coef: number }[];
  fanout: number;
  seed: number;
}

/** Roda a fila com a arena falsa até esvaziar (ou estourar o limite que a regra garante) e devolve o registro. */
function simulate(sc: Scenario) {
  const fires: { tick: number; key: string; depth: number; evDepth: number; evCoef: number; icdTicks: number }[] = [];
  const hits: string[] = [];
  const processedPerTick: number[] = [];
  const queueSizes: number[] = [];
  let queuedZeroCoef = 0;
  // eslint-disable-next-line prefer-const
  let rt: TriggerRuntime;
  const emit = (ev: TrigEvent): void => {
    const before = rt.pending;
    rt.emit(ev);
    if (ev.coef <= 0 && rt.pending > before) queuedZeroCoef++;
    queueSizes.push(rt.pending);
  };
  const host: TrigHost = {
    hasBuff: () => false,
    fire: (f) => {
      fires.push({ tick: rt.tick, key: f.trigger.key, depth: f.depth, evDepth: f.ev.depth, evCoef: f.ev.coef, icdTicks: f.trigger.icdTicks });
      for (let k = 0; k < sc.fanout; k++) {
        const m = (f.ev.target + k + 1) % 31;
        if (!f.firstHit(m)) continue;
        hits.push(`${f.ev.chain}|${f.trigger.def.id}|${m}`);
        emit({ ...f.ev, on: k === 0 ? 'kill' : 'hit', target: m, depth: f.depth, coef: f.coef });
      }
    },
  };
  rt = new TriggerRuntime(sc.seed, host);
  rt.setTriggers(sc.triggers.map((t, i) => resolved(`p${i}`, t)));
  const lastRoot = Math.max(0, ...sc.roots.map((r) => r.tick));
  const bound = lastRoot + 1 + (R.maxDepth + 1) * Math.ceil(R.maxQueue / R.maxPerTick);
  for (let tick = 0; tick <= bound; tick++) {
    for (const r of sc.roots) if (r.tick === tick) emit({ ...root(r.on, r.target, rt.newChain(), r.coef) });
    rt.process();
    processedPerTick.push(rt.lastProcessed);
  }
  return { fires, hits, processedPerTick, queueSizes, queuedZeroCoef, endPending: rt.pending };
}
