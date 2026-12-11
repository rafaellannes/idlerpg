import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { Game, newGameState, xpToNext } from '../../src/sim/game';
import { contentFor } from '../../src/sim/map';
import { buildState } from '../../src/sim/snapshot';
import { gameStateSchema } from '../../src/sim/state';
import { makeGame, makeItem } from './helpers';

function runTicks(g: Game, n: number): void {
  for (let i = 0; i < n; i++) g.tick();
}

describe('pontos por nível', () => {
  it('subir de nível deve dar 1 ponto de atributo e 1 de skill (5 de uma vez era "estranho", palavras do usuário)', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    const before = { attr: c.attrPoints, skill: c.skillPoints };

    // Act
    g.addXp(c, xpToNext(c.level));

    // Assert
    expect(c.attrPoints - before.attr).toBe(1);
    expect(c.skillPoints - before.skill).toBe(1);
  });
});

describe('Game: comandos', () => {
  it('cria personagem com arma inicial e estado válido pelo schema', () => {
    const g = makeGame();
    expect(g.char?.equipment.weapon?.baseId).toBe('short_sword');
    expect(gameStateSchema.safeParse(g.s).success).toBe(true);
  });

  it('limite de 6 personagens e pular campanha só depois de concluir', () => {
    const g = new Game(newGameState(1));
    expect(g.apply({ type: 'createChar', name: 'a', skipCampaign: true }).ok).toBe(false);
    for (let i = 0; i < DATA.config.maxCharacters; i++) expect(g.apply({ type: 'createChar', name: `c${i}`, skipCampaign: false }).ok).toBe(true);
    expect(g.apply({ type: 'createChar', name: 'x', skipCampaign: false }).err).toBe('err.maxChars');
  });

  it('equipar troca com o inventário e recalcula stats', () => {
    const g = makeGame();
    const c = g.char!;
    const sword = makeItem({ baseId: 'broadsword', rarity: 2, ilvl: 20 });
    c.inventory.push(sword);
    const old = c.equipment.weapon!.id;
    expect(g.apply({ type: 'equip', itemId: sword.id }).ok).toBe(true);
    expect(c.equipment.weapon?.id).toBe(sword.id);
    expect(c.inventory.some((i) => i.id === old)).toBe(true);
  });

  it('"Equipar melhorias" equipa o que é melhor', () => {
    const g = makeGame();
    const c = g.char!;
    c.inventory.push(makeItem({ baseId: 'cuirass', rarity: 2, ilvl: 30 }), makeItem({ baseId: 'broadsword', rarity: 2, ilvl: 30 }));
    const n = g.equipUpgrades();
    expect(n).toBeGreaterThanOrEqual(1);
    expect(c.equipment.chest?.baseId).toBe('cuirass');
  });

  it('vender vai para a lixeira e desfazer devolve item e cobra o ouro de volta', () => {
    const g = makeGame();
    const c = g.char!;
    const it = makeItem({ rarity: 1, ilvl: 10 });
    c.inventory.push(it);
    g.apply({ type: 'sell', itemId: it.id });
    const gold = g.eco.balance('gold');
    expect(gold).toBeGreaterThan(0);
    expect(g.s.trash[0]?.items.map((i) => i.id)).toEqual([it.id]);
    expect(g.apply({ type: 'undoTrash', index: 0 }).ok).toBe(true);
    expect(c.inventory.some((i) => i.id === it.id)).toBe(true);
    expect(g.eco.balance('gold')).toBe(0);
  });

  it('desfazer falha se o ouro já foi gasto (nunca fica negativo)', () => {
    const g = makeGame();
    const it = makeItem({ rarity: 2, ilvl: 30 });
    g.char!.inventory.push(it);
    g.apply({ type: 'sell', itemId: it.id });
    g.eco.spend([{ kind: 'gold', amount: g.eco.balance('gold') }], 'test');
    expect(g.apply({ type: 'undoTrash', index: 0 }).err).toBe('err.undoCost');
  });

  it('lixeira guarda só as últimas 20', () => {
    const g = makeGame();
    for (let i = 0; i < 30; i++) {
      const it = makeItem({ rarity: 0, ilvl: 1 });
      g.char!.inventory.push(it);
      g.apply({ type: 'sell', itemId: it.id });
    }
    expect(g.s.trash.length).toBe(DATA.config.trashSize);
  });

  it('desmanchar item temperado pede confirmação e devolve 50% da Cinza investida', () => {
    const g = makeGame();
    const it = makeItem({ rarity: 0, ilvl: 10 });
    it.temper = 2;
    it.ashInvested = 30;
    g.char!.inventory.push(it);
    expect(g.apply({ type: 'disenchant', itemId: it.id }).needsConfirm).toBe(true);
    expect(g.apply({ type: 'disenchant', itemId: it.id, confirm: true }).ok).toBe(true);
    expect(g.eco.balance('ash')).toBeGreaterThanOrEqual(15);
  });

  it('inventário cheio: item melhor entra e o pior sai para a lixeira', () => {
    const g = makeGame();
    const c = g.char!;
    for (let i = 0; i < DATA.config.inventorySize; i++) c.inventory.push(makeItem({ rarity: 0, ilvl: 1 }));
    const better = makeItem({ baseId: 'broadsword', rarity: 2, ilvl: 30 });
    expect(g.receiveItem(null, better, 0, 0)).toBe('keep');
    expect(c.inventory.length).toBe(DATA.config.inventorySize);
    expect(c.inventory.some((i) => i.id === better.id)).toBe(true);
    expect(g.s.trash.length).toBe(1);
  });

  it('item travado não é vendido nem desmanchado em lote', () => {
    const g = makeGame();
    const a = makeItem({ rarity: 0 });
    const b = makeItem({ rarity: 0 });
    g.char!.inventory.push(a, b);
    g.apply({ type: 'lock', itemId: a.id, locked: true });
    g.apply({ type: 'disenchantAll', rarityMax: 2 });
    expect(g.char!.inventory.map((i) => i.id)).toEqual([a.id]);
  });

  it('árvore: pontos de Talento e de skill separados, anéis por ramo, vagas de skill, rank máximo pelo nível e reset grátis 1 vez por Era', () => {
    const g = makeGame();
    g.apply({ type: 'setSettings', settings: { autoAllocate: false } });
    const c = g.char!;
    c.skillPoints = 0;
    c.talentPoints = 0;
    expect(g.apply({ type: 'allocNode', nodeId: 'brute' }).err).toBe('err.noPoints');
    c.skillPoints = 30;
    expect(g.apply({ type: 'allocNode', nodeId: 'brute' }).err).toBe('err.noPoints'); // nó gasta Talento, não skill
    c.talentPoints = 30;
    c.level = 40;
    expect(g.apply({ type: 'allocNode', nodeId: 'precision' }).err).toBe('err.tierLocked'); // anel 1: 3 pontos na Fúria
    expect(g.apply({ type: 'allocNode', nodeId: 'seismic' }).err).toBe('err.slotLocked');
    g.syncSlots(c);
    for (let i = 0; i < 5; i++) expect(g.apply({ type: 'allocNode', nodeId: 'brute' }).ok).toBe(true);
    expect(g.apply({ type: 'allocNode', nodeId: 'brute' }).err).toBe('err.maxRank');
    expect(g.apply({ type: 'allocNode', nodeId: 'precision' }).ok).toBe(true);
    expect(g.apply({ type: 'allocNode', nodeId: 'seismic' }).ok).toBe(true);
    expect(c.tree.seismic).toBe(2);
    expect([c.skillPoints, c.talentPoints]).toEqual([29, 24]);
    expect(g.apply({ type: 'resetTree' }).ok).toBe(true);
    expect([c.skillPoints, c.talentPoints]).toEqual([30, 30]);
    expect(g.s.freeResetUsed).toBe(true);
    c.talentPoints = 0;
    c.tree.brute = 1;
    expect(g.apply({ type: 'resetTree' }).err).toBe('err.cost');
  });

  it('Insígnia: sai da bolsa ao engastar, volta ao trocar, e respeita tags', () => {
    const g = makeGame();
    g.eco.grant('ins:brutality', 1, 'test');
    g.eco.grant('ins:duration', 1, 'test');
    expect(g.apply({ type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: 'duration' }).err).toBe('ins.no.duration_buff');
    expect(g.apply({ type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: 'brutality' }).ok).toBe(true);
    expect(g.eco.balance('ins:brutality')).toBe(0);
    expect(g.apply({ type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: null }).ok).toBe(true);
    expect(g.eco.balance('ins:brutality')).toBe(1);
  });

  it('mapas: zona bloqueada até limpar a anterior; Círculos só depois do ato', () => {
    const g = makeGame(1, { zoneLimit: Number.POSITIVE_INFINITY });
    expect(g.apply({ type: 'selectMap', zone: 'z3', circle: 0 }).err).toBe('err.zoneLocked');
    expect(g.apply({ type: 'selectMap', zone: 'z1', circle: 1 }).err).toBe('err.circlesLocked');
    g.char!.progress.cleared.push('z1', 'z2');
    expect(g.apply({ type: 'selectMap', zone: 'z3', circle: 0 }).ok).toBe(true);
  });

  it('XP de dois níveis dá 2 pontos de atributo, 2 de skill e 2 de Talento (1 de cada por nível)', () => {
    const g = makeGame();
    g.apply({ type: 'setSettings', settings: { autoAllocate: false } });
    const c = g.char!;
    g.addXp(c, xpToNext(1) + xpToNext(2));
    expect(c.level).toBe(3);
    expect(c.attrPoints).toBe(2);
    expect(c.skillPoints).toBe(2);
    expect(c.talentPoints).toBe(2);
  });

  it('alocação automática (depois de liberada) deixa os pontos para o jogador ao subir de nível; "Sugestão" gasta pelo preset', () => {
    const g = makeGame();
    g.apply({ type: 'skipOnboarding' });
    const c = g.char!;
    g.addXp(c, xpToNext(1) + xpToNext(2));
    expect(c.skillPoints).toBeGreaterThan(0); // espera o jogador até o fim do próximo mapa (tests/sim/autoAllocate.test.ts)
    g.apply({ type: 'suggest' });
    expect(c.attrPoints).toBe(0);
    expect(c.talentPoints).toBe(0);
    // No nível 3 nenhum rank de skill sobe (teto 1 até o nível 4): o ponto de skill espera o teto, sem destino errado.
    expect(c.loadout.some((id) => id !== null && g.nodeAvailability(c, id).ok)).toBe(false);
    expect(g.apply({ type: 'setPreset', presetId: 'living_wall' }).ok).toBe(true);
    expect(c.preset).toBe('living_wall');
  });
});

describe('Game: save por evento e registro de comandos', () => {
  it('should request a save after an important command', () => {
    const g = makeGame();
    g.takeSaveHint();
    const it = makeItem({ baseId: 'broadsword', rarity: 2, ilvl: 20 });
    g.char!.inventory.push(it);
    g.apply({ type: 'equip', itemId: it.id });
    expect(g.takeSaveHint()).toBe(true);
    expect(g.takeSaveHint()).toBe(false);
  });

  it('should not request a save for screen-only commands or failures', () => {
    const g = makeGame();
    g.takeSaveHint();
    g.apply({ type: 'benchSelect', itemId: null });
    g.apply({ type: 'equip', itemId: 'nope' });
    expect(g.takeSaveHint()).toBe(false);
  });

  it('should request a save when a map is completed', () => {
    const g = makeGame(5);
    g.takeSaveHint();
    let guard = 0;
    while (g.char!.stats.maps === 0 && guard++ < 5000) g.tick();
    expect(g.char!.stats.maps).toBe(1);
    expect(g.takeSaveHint()).toBe(true);
  });

  it('should keep the last 100 commands with their tick and result', () => {
    const g = makeGame();
    for (let i = 0; i < 120; i++) {
      g.s.tick = i;
      g.apply({ type: 'markTip', id: `t${i}` });
    }
    expect(g.commandLog.length).toBe(100);
    expect(g.commandLog[0]).toMatchObject({ tick: 20, ok: true });
    expect(g.commandLog.at(-1)?.cmd).toEqual({ type: 'markTip', id: 't119' });
  });
});

describe('Game: simulação', () => {
  it('determinismo: mesma seed e mesmos comandos = mesmo estado', () => {
    const a = makeGame(99);
    const b = makeGame(99);
    runTicks(a, 6000);
    runTicks(b, 6000);
    expect(JSON.stringify(a.s)).toBe(JSON.stringify(b.s));
  });

  it('golden: seed 2024 por 10 min de jogo', () => {
    const g = makeGame(2024);
    runTicks(g, 6000);
    const c = g.char!;
    expect({
      level: c.level, kills: c.stats.kills, deaths: c.stats.deaths, maps: c.stats.maps,
      gold: g.eco.balance('gold'), inv: c.inventory.length, cleared: c.progress.cleared,
    }).toMatchSnapshot();
  });

  it('herói limpa a primeira zona sozinho sem ajuda (o chefe do Pátio vem no 5º mapa)', () => {
    const g = makeGame(5);
    runTicks(g, 9000);
    expect(g.char!.progress.cleared).toContain('z1');
  });

  it('2 mortes seguidas recuam um nível de conteúdo', () => {
    const g = makeGame(3, { zoneLimit: Number.POSITIVE_INFINITY });
    const c = g.char!;
    c.progress.cleared.push('z1', 'z2', 'z3');
    g.apply({ type: 'selectMap', zone: 'z4', circle: 0 });
    let guard = 0;
    while (c.mapChoice.zone === 'z4' && guard++ < 20000) g.tick();
    expect(c.mapChoice.zone).toBe('z3');
    expect(c.stats.deaths).toBeGreaterThanOrEqual(2);
    expect(g.death?.killer).toBeTruthy();
  });

  it('estado continua válido pelo schema depois de jogar', () => {
    const g = makeGame(11);
    runTicks(g, 4000);
    const r = gameStateSchema.safeParse(g.s);
    if (!r.success) throw new Error(String(r.error));
  });
});

describe('Game: limite de zonas desta versão', () => {
  it('não deve liberar zona acima do limite, mesmo vencendo a anterior', () => {
    // Arrange
    const g = gameWithLimit(2);
    g.char!.progress.cleared.push('z1', 'z2');

    // Act
    const z3 = g.zoneUnlocked(g.char!, 'z3');
    const pick = g.apply({ type: 'selectMap', zone: 'z3', circle: 0 });

    // Assert
    expect(z3).toBe(false);
    expect(pick.err).toBe('err.soon');
  });

  it('deve recusar os Círculos até vencer a última zona da versão, e aceitar depois (só com as zonas da versão)', () => {
    // Arrange
    const g = gameWithLimit(2);

    // Act
    const before = g.apply({ type: 'selectMap', zone: 'z1', circle: 1 });
    g.char!.progress.circles = true;
    const after = g.apply({ type: 'selectMap', zone: 'z1', circle: 1 });

    // Assert
    expect(before.err).toBe('err.circlesLocked');
    expect(after.ok).toBe(true);
  });

  it('deve trazer de volta para a última zona liberada um save que estava além do limite', () => {
    // Arrange
    const g = gameWithLimit(2);
    g.char!.mapChoice = { zone: 'z4', circle: 0 };

    // Act
    const content = g.currentContent();

    // Assert
    expect(content.zone.id).toBe('z2');
  });

  it('a bancada deve abrir dentro do limite, com a 1ª Pedra de Ascensão depois do Pátio', () => {
    // Arrange
    const g = gameWithLimit(2);
    g.char!.progress.cleared.push('z1');
    g.char!.level = 10;
    g.eco.grant('ascension', 1, 'test');

    // Act
    g.apply({ type: 'markTip', id: 'qualquer' });

    // Assert
    expect(g.unlockedTabs(g.char!).has('bench')).toBe(true);
  });

  it('não deve apontar o objetivo para uma zona fora desta versão depois de vencer a última', () => {
    // Arrange
    const g = gameWithLimit(2);
    g.char!.progress.cleared.push('z1', 'z2');

    // Act
    const obj = buildState(g, []).objective;

    // Assert
    expect(obj.key).toBe('obj.versionDone');
  });

  it('com a campanha liberada, o objetivo depois da zona 2 continua sendo a zona 3', () => {
    // Arrange
    const g = gameWithLimit(Number.POSITIVE_INFINITY);
    g.char!.progress.cleared.push('z1', 'z2');

    // Act
    const obj = buildState(g, []).objective;

    // Assert: o herói novo ainda não passa nos checks da zona 3, então o objetivo diz o que falta para ir até ela
    expect(obj).toMatchObject({ key: 'obj.zoneHeld', params: { zone: 'z3' } });
  });

  it('sem limite (simulador de balanceamento) deve liberar a campanha inteira', () => {
    // Arrange
    const g = gameWithLimit(Number.POSITIVE_INFINITY);
    g.char!.progress.cleared.push('z1', 'z2');

    // Act + Assert
    expect(g.zoneUnlocked(g.char!, 'z3')).toBe(true);
  });
});

function gameWithLimit(zoneLimit: number): Game {
  const g = new Game(newGameState(1), { zoneLimit });
  g.apply({ type: 'createChar', name: 'Limite', skipCampaign: false });
  return g;
}

describe('Game: avanço automático na campanha', () => {
  it('vencer o chefe pela 1ª vez sem cumprir os checks da próxima zona não avança: o herói espera na zona', () => {
    // Arrange
    const g = makeGame(5);
    const c = g.char!;
    const z2 = contentFor('z2', 0, 0, 5);
    c.level = z2.level;
    expect(g.evaluateChecks(z2).some((r) => !r.ok)).toBe(true); // pré-condição: herói ainda fraco para o Salão

    // Act
    clearZoneOne(g);

    // Assert
    expect(c.progress.cleared).toContain('z1');
    expect(c.mapChoice.zone).toBe('z1');
    expect(g.toasts.map((x) => x.key)).toContain('toast.holdChecks');
  });

  it('esperando os checks, avança no fim do primeiro mapa em que eles passam (sem esperar a série de 8 mapas)', () => {
    // Arrange
    const g = makeGame(5);
    const c = g.char!;
    c.level = contentFor('z2', 0, 0, 5).level;
    clearZoneOne(g);
    const zone = DATA.zoneById.get('z2')!;
    const saved = zone.checks;
    zone.checks = { life: 1, dps: 1 };

    // Act
    try {
      finishMap(g);
    } finally {
      zone.checks = saved;
    }

    // Assert
    expect(c.mapChoice.zone).toBe('z2');
  });

  it('depois de recuar, sobe de volta para a zona já vencida que aguenta, mesmo com a próxima da campanha forte demais', () => {
    // Arrange: z1–z4 vencidas, o herói recuou para a z3; a z4 passa nos checks, a z5 não.
    const g = makeGame(5, { zoneLimit: Number.POSITIVE_INFINITY });
    const c = g.char!;
    c.level = 20;
    c.progress.cleared.push('z1', 'z2', 'z3', 'z4');
    g.apply({ type: 'selectMap', zone: 'z3', circle: 0 });
    c.streak = DATA.config.autoProgress.advanceAfter - 1;
    const z4 = DATA.zoneById.get('z4')!;
    const z5 = DATA.zoneById.get('z5')!;
    const saved = [z4.checks, z5.checks] as const;
    z4.checks = { life: 1 };
    z5.checks = { life: 1e9 };

    // Act
    try {
      finishMapUnhurt(g);
    } finally {
      [z4.checks, z5.checks] = saved;
    }

    // Assert
    expect(c.mapChoice).toEqual({ zone: 'z4', circle: 0 });
  });

  it('escolher o mapa à mão desfaz a espera (o jogador decidiu)', () => {
    // Arrange
    const g = makeGame(5);
    const c = g.char!;
    c.level = contentFor('z2', 0, 0, 5).level;
    clearZoneOne(g);

    // Act
    g.apply({ type: 'selectMap', zone: 'z1', circle: 0 });

    // Assert
    expect(c.awaitChecks).toBeUndefined();
  });
});

/** Joga até vencer o chefe do Pátio (5º mapa), com os monstros caindo num golpe. */
function clearZoneOne(g: Game): void {
  const c = g.char!;
  c.progress.zoneMaps.z1 = 4;
  let guard = 0;
  while (!c.progress.cleared.includes('z1') && guard++ < 20000) {
    weaken(g);
    g.tick();
  }
}

/** Joga até o fim do mapa atual (monstros caindo num golpe). */
function finishMap(g: Game): void {
  const maps = g.char!.stats.maps;
  let guard = 0;
  while (g.char!.stats.maps === maps && guard++ < 20000) {
    weaken(g);
    g.tick();
  }
}

/** Como `finishMap`, mas os monstros não causam dano (o teste é sobre o avanço, não sobre a luta). */
function finishMapUnhurt(g: Game): void {
  const maps = g.char!.stats.maps;
  let guard = 0;
  while (g.char!.stats.maps === maps && guard++ < 20000) {
    weaken(g);
    const m = g.run?.mon;
    if (m) for (let i = 0; i < m.n; i++) { m.dmg[i] = 0; m.extraDmg[i] = 0; }
    g.tick();
  }
}

function weaken(g: Game): void {
  const m = g.run?.mon;
  if (!m) return;
  for (let i = 0; i < m.n; i++) if (m.alive[i]) m.hp[i] = Math.min(m.hp[i]!, 1);
}

describe('Game.evaluateChecks: vida de sobra compensa DPS', () => {
  it('com o dobro da vida pedida, o DPS exigido cai até o piso da configuração', () => {
    // Arrange
    const g = makeGame(5);
    const z5 = contentFor('z5', 0, 0, 5);
    const st = { ...g.stats(), life: z5.checks.life! * 2 };

    // Act
    const dps = g.evaluateChecks(z5, st).find((r) => r.key === 'dps')!;

    // Assert
    expect(dps.need).toBe(Math.round(z5.checks.dps! * DATA.config.autoProgress.dpsFloor));
  });

  it('com a vida no limite, o DPS exigido é o da zona', () => {
    // Arrange
    const g = makeGame(5);
    const z5 = contentFor('z5', 0, 0, 5);
    const st = { ...g.stats(), life: z5.checks.life! };

    // Act
    const dps = g.evaluateChecks(z5, st).find((r) => r.key === 'dps')!;

    // Assert
    expect(dps.need).toBe(z5.checks.dps);
  });
});
