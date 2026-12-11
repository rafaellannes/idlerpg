import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { rollRarity } from '../../src/sim/loot';
import { buildMapPlan, contentFor } from '../../src/sim/map';
import { Rng } from '../../src/sim/rng';
import { insigniaFits } from '../../src/sim/skills';
import { skillDef } from '../../src/sim/stats';
import { makeSaveFile, migrateSave } from '../../src/persist/migrations';
import { buildState } from '../../src/sim/snapshot';
import { makeGame, makeItem } from './helpers';

describe('primeira hora: janelas e automação', () => {
  it('deve começar com Skills, Bancada e Filtro fechadas e as automações travadas', () => {
    // Arrange
    const g = makeGame();

    // Act
    const tabs = g.unlockedTabs(g.char!);

    // Assert
    expect(['skills', 'bench', 'filter'].filter((t) => tabs.has(t))).toEqual([]);
    expect([g.autoOn('autoEquip'), g.autoOn('autoAllocate')]).toEqual([false, false]);
  });

  it('deve apontar o inventário quando cai um item melhor que o equipado', () => {
    // Arrange
    const g = makeGame();
    g.char!.inventory.push(makeItem({ ilvl: 1, rarity: 0, baseId: 'tunic' }));

    // Act
    const step = g.onboardingStep();

    // Assert
    expect(step).toMatchObject({ id: 'equip', target: 'inventory' });
  });

  it('deve liberar e ligar o "Equipar melhorias" automático depois de 3 equipadas à mão', () => {
    // Arrange
    const g = makeGame();
    const ids = ['tunic', 'leather_gloves', 'leather_boots'].map((baseId) => {
      const it = makeItem({ ilvl: 1, rarity: 0, baseId });
      g.char!.inventory.push(it);
      return it.id;
    });

    // Act
    for (const itemId of ids) g.apply({ type: 'equip', itemId });

    // Assert
    expect(g.autoOn('autoEquip')).toBe(true);
  });

  it('a alocação automática só deve liberar depois de distribuir atributos E gastar um ponto de Talento à mão', () => {
    // Arrange
    const g = makeGame();
    g.char!.attrPoints = 10;
    g.apply({ type: 'allocAttr', attr: 'str', n: 1 });
    g.apply({ type: 'allocAttr', attr: 'str', n: 1 });
    const soAtributos = g.autoOn('autoAllocate');
    g.char!.talentPoints = 1;
    const node = buildState(g, []).tree!.entries.find((e) => e.available)!;

    // Act
    g.apply({ type: 'allocNode', nodeId: node.id });

    // Assert
    expect([soAtributos, g.autoOn('autoAllocate')]).toEqual([false, true]);
  });

  it('não deve deixar ligar uma automação ainda travada', () => {
    // Arrange
    const g = makeGame();

    // Act
    const r = g.apply({ type: 'setSettings', settings: { autoEquip: true } });

    // Assert
    expect(r).toMatchObject({ ok: false, err: 'err.automationLocked' });
  });

  it('deve abrir a janela de Skills no primeiro ponto de skill (não mais ao vencer o Pátio)', () => {
    // Arrange
    const g = makeGame();
    g.char!.skillPoints = 1;

    // Act
    g.apply({ type: 'markTip', id: 'qualquer' });

    // Assert
    expect(g.unlockedTabs(g.char!).has('skills')).toBe(true);
  });

  it('deve abrir a Bancada com a primeira Pedra de Ascensão só depois de vencer o Pátio', () => {
    // Arrange
    const g = makeGame();
    g.char!.level = 10;
    g.eco.grant('ascension', 1, 'test');
    g.apply({ type: 'markTip', id: 'a' });
    const before = g.unlockedTabs(g.char!).has('bench');

    // Act
    g.char!.progress.cleared.push('z1');
    g.apply({ type: 'markTip', id: 'b' });

    // Assert
    expect([before, g.unlockedTabs(g.char!).has('bench')]).toEqual([false, true]);
  });

  it('deve abrir o Filtro quando a bolsa chega a 75%', () => {
    // Arrange
    const g = makeGame();
    const n = Math.ceil(DATA.config.inventorySize * DATA.onboarding.bagFill);
    for (let i = 0; i < n; i++) g.char!.inventory.push(makeItem({ ilvl: 1, rarity: 0, baseId: 'short_sword' }));

    // Act
    g.apply({ type: 'markTip', id: 'x' });

    // Assert
    expect(g.unlockedTabs(g.char!).has('filter')).toBe(true);
  });

  it('"já conheço ARPG" deve liberar tudo e ligar as automações', () => {
    // Arrange
    const g = makeGame();

    // Act
    g.apply({ type: 'skipOnboarding' });

    // Assert
    const tabs = g.unlockedTabs(g.char!);
    expect(['skills', 'bench', 'filter'].every((t) => tabs.has(t))).toBe(true);
    expect([g.autoOn('autoEquip'), g.autoOn('autoAllocate'), g.onboardingStep()]).toEqual([true, true, null]);
  });
});

describe('primeira hora: ritmo e recompensas', () => {
  it('o chefe do Pátio só deve aparecer a partir do mapa definido nos dados (bossFromMap)', () => {
    // Arrange
    const g = makeGame();
    const from = DATA.zoneById.get('z1')!.bossFromMap!;
    const bossMaps: boolean[] = [];

    // Act
    for (let i = 0; i < from; i++) {
      g.startMap();
      bossMaps.push(g.run!.plan.rooms.some((r) => r.boss));
      g.char!.progress.zoneMaps.z1 = i + 1;
      g.run = null;
    }

    // Assert
    expect(bossMaps).toEqual([...Array.from({ length: from - 1 }, () => false), true]);
  });

  it('um mapa sem chefe não deve contar como Pátio vencido', () => {
    // Arrange
    const content = contentFor('z1', 0, 0, 1);

    // Act
    const plan = buildMapPlan(content, 1, false);

    // Assert
    expect(plan.rooms.some((r) => r.boss)).toBe(false);
  });

  it('nunca deve cair Primoroso no Pátio (escada de raridade)', async () => {
    const content = contentFor('z1', 0, 0, 1);
    await fc.assert(fc.property(fc.integer(), fc.integer({ min: 0, max: 400 }), fc.double({ min: 0, max: 5, noNaN: true }), (seed, itemFind, bonus) => {
      // Arrange
      const ctx = { rng: new Rng(seed), content, stats: { itemFind } as never, pity: { exquisite: 99 } };

      // Act
      const r = rollRarity(ctx, bonus);

      // Assert
      expect(r).toBeLessThanOrEqual(1);
    }));
  });

  it('a 1ª vitória no Salão deve dar uma Insígnia que cabe na skill principal', () => {
    // Arrange
    const g = makeGame();
    g.char!.progress.cleared.push('z1');
    g.char!.mapChoice = { zone: 'z2', circle: 0 };
    // O chefe do Salão só vem no mapa `bossFromMap` (os de antes terminam na última sala).
    g.char!.progress.zoneMaps.z2 = (DATA.zoneById.get('z2')!.bossFromMap ?? 1) - 1;
    const main = skillDef(g.char!.loadout[0]!);

    // Act
    g.startMap();
    (g as unknown as { onComplete(run: unknown): void }).onComplete(g.run);

    // Assert: guardada ou já encaixada na principal (o presente de cadeia vem encaixado), uma só e que cabe nela
    const socketed = (g.char!.insignias[main.id] ?? []).filter((x): x is string => !!x);
    const got = [...DATA.insignias.insignias.filter((i) => g.eco.balance(`ins:${i.id}`) > 0).map((i) => i.id), ...socketed];
    expect(got.length).toBe(1);
    expect(insigniaFits(DATA.insigniaById.get(got[0]!)!, main)).toBe(true);
  });
});

describe('migração do save 1 → 2', () => {
  it('quem já jogava deve continuar com tudo liberado e sem passos guiados', () => {
    // Arrange
    const g = new Game(newGameState(5));
    g.apply({ type: 'createChar', name: 'Antiga', skipCampaign: false });
    const old = JSON.parse(JSON.stringify(makeSaveFile(g.s, 1_700_000_000_000))) as { version: number; state: Record<string, unknown> };
    delete old.state.onboarding;
    for (const c of old.state.characters as { progress: Record<string, unknown> }[]) delete c.progress.zoneMaps;
    old.version = 1;

    // Act
    const loaded = new Game(migrateSave(old).state);

    // Assert
    expect(loaded.unlockedTabs(loaded.char!).has('bench')).toBe(true);
    expect(loaded.onboardingStep()).toBeNull();
  });
});

describe('passo de atributos e alocação automática', () => {
  it('a alocação automática deve liberar com o mesmo número de distribuições que fecha o passo de atributos (senão os pontos ficam parados)', async () => {
    // Arrange
    const { DATA } = await import('../../src/sim/data');
    const step = DATA.onboarding.steps.find((s) => s.id === 'attrs')!;

    // Act
    const need = DATA.onboarding.automation.autoAllocate.find((r) => r.counter === 'attr')!.min;

    // Assert
    expect(need).toBeLessThanOrEqual(step.done.min);
  });
});
