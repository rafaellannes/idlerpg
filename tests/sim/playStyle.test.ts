import { describe, expect, it } from 'vitest';
import { commandSchema } from '../../src/bridge/protocol';
import rawOnboarding from '../../src/data/onboarding.json';
import { onboardingSchema } from '../../src/data/schemas';
import { makeSaveFile, migrateSave } from '../../src/persist/migrations';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { AUTOMATIONS } from '../../src/sim/onboarding';
import { buildState } from '../../src/sim/snapshot';
import { makeGame, makeItem } from './helpers';

/** "Como você quer jogar?" (docs/propostas/aviso-modo-de-jogo.md, aprovado pelo usuário em 2026-12-14). */
describe('modo de jogo: a pergunta ao criar o primeiro herói', () => {
  it('deve mostrar a pergunta no lugar da boas-vindas e segurar o balão do guia até a resposta', () => {
    // Arrange
    const g = new Game(newGameState(5));

    // Act
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    const s = buildState(g, []);

    // Assert
    expect(s.playStyle).toMatchObject({ mode: null, ask: true, reminder: false });
    expect(s.guide).toBeNull();
    expect(g.toasts.some((x) => x.key === 'tip.start')).toBe(false);
  });

  it('"sozinha" deve liberar e ligar as 5 automações, dar por feitos os passos que elas fazem e deixar as abas no gatilho', () => {
    // Arrange
    const g = makeGame(5);
    const tabsBefore = [...buildState(g, []).tabs];

    // Act
    const r = g.apply({ type: 'playStyle', mode: 'auto' });
    const s = buildState(g, []);

    // Assert
    expect(r.ok).toBe(true);
    for (const key of AUTOMATIONS) {
      expect(g.s.settings[key]).toBe(true);
      expect(s.automation[key].unlocked).toBe(true);
    }
    expect(g.s.onboarding.done).toEqual(expect.arrayContaining(DATA.onboarding.playStyle.autoSkipSteps));
    expect(s.tabs).toEqual(tabsBefore);
    expect(s.playStyle).toMatchObject({ mode: 'auto', ask: false, current: 'auto', on: 5, total: 5 });
    expect(g.toasts.filter((x) => x.key === 'tip.modeAuto')).toEqual([expect.objectContaining({ kind: 'tip' })]);
  });

  it('"sozinha" deve vestir as melhorias e pôr os pontos na hora, sem esperar o fim do mapa (o aviso diz "Pronto")', () => {
    // Arrange
    const g = makeGame(5);
    g.char!.inventory.push(makeItem({ baseId: 'cuirass', rarity: 1, ilvl: 30 }));
    g.char!.attrPoints = 5;
    const before = buildState(g, []).upgrades;

    // Act
    g.apply({ type: 'playStyle', mode: 'auto' });
    const s = buildState(g, []);

    // Assert
    expect(before).toBeGreaterThan(0);
    expect(s.upgrades).toBe(0);
    expect(g.char!.attrPoints).toBe(0);
  });

  it('"eu cuido" deve manter a jornada conquistada: nada liberado, o balão do guia volta', () => {
    // Arrange
    const g = makeGame(5);

    // Act
    g.apply({ type: 'playStyle', mode: 'manual' });
    const s = buildState(g, []);

    // Assert
    expect(s.playStyle).toMatchObject({ mode: 'manual', ask: false, current: 'manual', on: 0 });
    expect(g.s.onboarding.unlocked.filter((k) => (AUTOMATIONS as readonly string[]).includes(k))).toEqual([]);
    expect(g.s.onboarding.done).toEqual([]);
    expect(g.toasts.some((x) => x.key === 'tip.modeAuto')).toBe(false);
  });

  it('"decidir depois" deve valer só na pergunta e jogar como "eu cuido"', () => {
    // Arrange
    const g = makeGame(5);

    // Act
    const later = g.apply({ type: 'playStyle', mode: 'undecided' });
    const again = g.apply({ type: 'playStyle', mode: 'undecided' });

    // Assert
    expect(later.ok).toBe(true);
    expect(again.ok).toBe(false);
    expect(buildState(g, []).playStyle).toMatchObject({ mode: 'undecided', ask: false, current: 'manual' });
  });

  it('em Opções, "eu cuido" deve desligar todas sem travar de novo, e chaves misturadas aparecem como "do seu jeito"', () => {
    // Arrange
    const g = makeGame(5);
    g.apply({ type: 'playStyle', mode: 'auto' });

    // Act
    g.apply({ type: 'playStyle', mode: 'manual' });
    const off = buildState(g, []).playStyle;
    g.apply({ type: 'setSettings', settings: { autoEquip: true, autoAllocate: true } });
    const mixed = buildState(g, []).playStyle;

    // Assert
    expect(off).toMatchObject({ current: 'manual', on: 0 });
    expect(AUTOMATIONS.every((k) => g.s.onboarding.unlocked.includes(k))).toBe(true);
    expect(mixed).toMatchObject({ mode: 'manual', current: 'mixed', on: 2, total: 5 });
  });

  it('quem não responde e deixa correr 2 mapas: as automações ligam e a pergunta sai como "sozinha"', () => {
    // Arrange
    const g = makeGame(5);

    // Act
    finishMap(g);
    finishMap(g);
    const s = buildState(g, []);

    // Assert
    expect(s.playStyle).toMatchObject({ mode: 'auto', ask: false });
    expect(g.s.settings.autoEquip).toBe(true);
  });

  it('"eu cuido" e parado 2 mapas: as automações ligam sozinhas como antes (decisão do usuário)', () => {
    // Arrange
    const g = makeGame(5);
    g.apply({ type: 'playStyle', mode: 'manual' });

    // Act
    finishMap(g);
    finishMap(g);

    // Assert
    expect(g.s.settings).toMatchObject({ autoEquip: true, autoAllocate: true });
    expect(g.s.onboarding.playStyle).toBe('manual');
    expect(g.toasts.some((x) => x.key === 'tip.idleAuto')).toBe(true);
  });

  it('"Já conheço ARPG" deve tirar a pergunta e manter a boas-vindas de sempre no herói novo', () => {
    // Arrange
    const g = makeGame(5);

    // Act
    g.apply({ type: 'skipOnboarding' });
    const s = buildState(g, []);
    g.apply({ type: 'createChar', name: 'Outra', skipCampaign: false });

    // Assert
    expect(s.playStyle.ask).toBe(false);
    expect(g.toasts.some((x) => x.key === 'tip.start')).toBe(true);
  });
});

describe('modo de jogo: o lembrete', () => {
  it(`deve aparecer no começo das ${DATA.onboarding.playStyle.reminders} sessões seguintes à escolha e parar depois`, () => {
    // Arrange
    const g = makeGame(5);
    g.apply({ type: 'playStyle', mode: 'auto' });
    const n = DATA.onboarding.playStyle.reminders;

    // Act: cada sessão é um Game novo com o mesmo save
    const shown = Array.from({ length: n + 2 }, () => {
      const next = new Game(g.s);
      next.startSession();
      return buildState(next, []).playStyle.reminder;
    });

    // Assert
    expect(shown).toEqual([...Array.from({ length: n }, () => true), false, false]);
    expect(g.s.onboarding.playNotice.shown).toBe(n);
  });

  it('não deve aparecer na sessão de quem ainda não escolheu (a pergunta está lá)', () => {
    // Arrange
    const g = makeGame(5);

    // Act
    const next = new Game(g.s);
    next.startSession();

    // Assert
    expect(buildState(next, []).playStyle).toMatchObject({ ask: true, reminder: false });
    expect(g.s.onboarding.playNotice.shown).toBe(0);
  });

  it('"Entendi" deve fechar o desta sessão; "Não mostrar de novo" deve valer para as próximas e para herói novo', () => {
    // Arrange
    const g = makeGame(5);
    g.apply({ type: 'playStyle', mode: 'manual' });
    const a = new Game(g.s);
    a.startSession();

    // Act
    a.apply({ type: 'playStyleNotice', never: false, dismiss: true });
    const afterOk = buildState(a, []).playStyle.reminder;
    const b = new Game(g.s);
    b.startSession();
    b.apply({ type: 'playStyleNotice', never: true, dismiss: true });
    const c = new Game(g.s);
    c.startSession();
    c.apply({ type: 'createChar', name: 'Outra', skipCampaign: false });

    // Assert
    expect(afterOk).toBe(false);
    expect(g.s.onboarding.playNotice).toEqual({ shown: 2, never: true });
    expect(buildState(c, []).playStyle).toMatchObject({ reminder: false, never: true });
  });

  it('herói novo deve herdar o modo da conta e mostrar o lembrete sem gastar uma sessão', () => {
    // Arrange
    const g = makeGame(5);
    g.apply({ type: 'playStyle', mode: 'auto' });

    // Act
    g.apply({ type: 'createChar', name: 'Outra', skipCampaign: false });
    const s = buildState(g, []);

    // Assert
    expect(s.playStyle).toMatchObject({ mode: 'auto', ask: false, reminder: true });
    expect(g.s.settings.autoEquip).toBe(true);
    expect(g.s.onboarding.playNotice.shown).toBe(0);
  });

  it('a chave de Opções deve religar o lembrete depois do "Não mostrar de novo"', () => {
    // Arrange
    const g = makeGame(5);
    g.apply({ type: 'playStyle', mode: 'auto' });
    g.apply({ type: 'playStyleNotice', never: true, dismiss: true });

    // Act
    g.apply({ type: 'playStyleNotice', never: false, dismiss: false });
    const next = new Game(g.s);
    next.startSession();

    // Assert
    expect(buildState(next, []).playStyle).toMatchObject({ never: false, reminder: true });
  });
});

describe('modo de jogo: comando e save', () => {
  it('o protocolo deve aceitar só os modos e o lembrete com os dois campos', () => {
    // Arrange
    const valid = [{ type: 'playStyle', mode: 'auto' }, { type: 'playStyle', mode: 'undecided' }, { type: 'playStyleNotice', never: true, dismiss: false }];
    const invalid = [{ type: 'playStyle', mode: 'sozinha' }, { type: 'playStyle' }, { type: 'playStyleNotice', never: true }];

    // Act
    const ok = valid.map((c) => commandSchema.safeParse(c).success);
    const bad = invalid.map((c) => commandSchema.safeParse(c).success);

    // Assert
    expect(ok).toEqual([true, true, true]);
    expect(bad).toEqual([false, false, false]);
  });

  it('os dados devem recusar um passo de autoSkipSteps que não existe no guia', () => {
    // Arrange
    const bad = structuredClone(rawOnboarding);
    bad.playStyle.autoSkipSteps = ['equip', 'passo-inventado'];

    // Act
    const ok = onboardingSchema.safeParse(rawOnboarding).success;
    const refused = onboardingSchema.safeParse(bad).success;

    // Assert
    expect(ok).toBe(true);
    expect(refused).toBe(false);
  });

  it('a migração 22 → 23 não deve perguntar a quem já tem herói (joga como "eu cuido") e deve perguntar à conta vazia', () => {
    // Arrange
    const old = (state: Game['s']) => {
      const raw = structuredClone(makeSaveFile(state, 0)) as unknown as { version: number; state: { onboarding: Record<string, unknown> } };
      raw.version = 22;
      delete raw.state.onboarding.playStyle;
      delete raw.state.onboarding.playNotice;
      return raw;
    };
    const played = makeGame(5).s;
    const empty = newGameState(5);

    // Act
    const a = migrateSave(old(played)).state.onboarding;
    const b = migrateSave(old(empty)).state.onboarding;

    // Assert
    expect(a).toMatchObject({ playStyle: 'manual', playNotice: { shown: 0, never: false } });
    expect(b).toMatchObject({ playStyle: null, playNotice: { shown: 0, never: false } });
  });
});

function finishMap(g: Game): void {
  const maps = g.char!.stats.maps;
  let guard = 0;
  while (g.char!.stats.maps === maps && guard++ < 20000) {
    const m = g.run?.mon;
    if (m) for (let i = 0; i < m.n; i++) if (m.alive[i]) m.hp[i] = Math.min(m.hp[i]!, 1);
    g.tick();
  }
}
