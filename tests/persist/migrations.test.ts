import { describe, expect, it } from 'vitest';
import { makeSaveFile, migrateSave, SAVE_VERSION, SaveError, type Migration } from '../../src/persist/migrations';
import { DATA } from '../../src/sim/data';
import { heatFor } from '../../src/sim/items';
import { makeGame } from '../sim/helpers';

function playedSave() {
  const g = makeGame(42);
  for (let i = 0; i < 3000; i++) g.tick();
  return makeSaveFile(structuredClone(g.s), 1_700_000_000_000);
}

describe('migrateSave', () => {
  it('should load a save of the current version unchanged', () => {
    const file = playedSave();
    const loaded = migrateSave(JSON.parse(JSON.stringify(file)));
    expect(loaded.version).toBe(SAVE_VERSION);
    expect(loaded.state).toEqual(file.state);
  });

  it('should refuse a save from a newer version of the game', () => {
    const file = { ...playedSave(), version: SAVE_VERSION + 1 };
    expect(() => migrateSave(file)).toThrow(SaveError);
  });

  it('should refuse a save that fails the schema', () => {
    const file = playedSave();
    const broken = { ...file, state: { ...file.state, tick: -5 } };
    expect(() => migrateSave(broken)).toThrow(SaveError);
    expect(() => migrateSave(null)).toThrow(SaveError);
  });

  it('should apply migrations in order up to the target version', () => {
    const file = playedSave();
    const order: number[] = [];
    // Simula um save antigo (v1) onde o ouro era guardado fora da carteira.
    const old = { ...file, version: 1, state: { ...file.state, legacyGold: 77 } as Record<string, unknown> };
    const migrations: Record<number, Migration> = {
      1: (s) => { order.push(1); const w = { ...(s.wallet as Record<string, number>), gold: Number(s.legacyGold) }; const { legacyGold: _, ...rest } = s; void _; return { ...rest, wallet: w }; },
      2: (s) => { order.push(2); return s; },
    };
    const loaded = migrateSave(old, migrations, 3);
    expect(order).toEqual([1, 2]);
    expect(loaded.version).toBe(3);
    expect(loaded.state.wallet.gold).toBe(77);
  });

  it('should refuse when a migration step is missing', () => {
    const file = { ...playedSave(), version: 1 };
    expect(() => migrateSave(file, {}, 2)).toThrow(/migração/);
  });
});

describe('migração 2 → 3 (1 ponto de atributo por nível)', () => {
  it('deve devolver os pontos de atributo: atributos voltam ao início da classe e os pontos livres viram nível − 1', () => {
    // Arrange: herói nível 10 com atributos gastos no sistema antigo (5 por nível)
    const save = playedSave();
    const c = save.state.characters[0]!;
    c.level = 10;
    c.attrs = { str: 40, dex: 12, int: 5, vit: 30 };
    c.attrPoints = 4;
    const raw = { ...structuredClone(save), version: 2 };

    // Act
    const out = migrateSave(raw);

    // Assert
    const start = DATA.classes.classes.find((k) => k.id === c.classId)!.startAttrs;
    expect(out.state.characters[0]!.attrs).toEqual(start);
    expect(out.state.characters[0]!.attrPoints).toBe(9 * DATA.config.attrPointsPerLevel);
  });

  it('deve abrir um save da versão 4 sem espera de checks (o herói segue o avanço normal)', () => {
    // Arrange
    const raw = { ...structuredClone(playedSave()), version: 4 };

    // Act
    const out = migrateSave(raw);

    // Assert
    expect(out.version).toBe(SAVE_VERSION);
    expect(out.state.characters[0]!.awaitChecks).toBeUndefined();
  });

  it('deve dar Calor aos itens de um save da versão 5 (cheio, pela fórmula de quem nasce agora) e sem Grampo', () => {
    // Arrange
    const save = structuredClone(playedSave());
    const c = save.state.characters[0]!;
    const old = c.equipment.weapon as unknown as Record<string, unknown>;
    delete old.heat; delete old.heatMax; delete old.clamp;
    const raw = { ...save, version: 5 };

    // Act
    const out = migrateSave(raw);

    // Assert
    const w = out.state.characters[0]!.equipment.weapon!;
    expect(w.heat).toBe(heatFor(w.seed, w.rarity, w.ilvl));
    expect(w.heatMax).toBe(w.heat);
    expect(w.clamp).toBeNull();
  });

  it('deve abrir um save da versão 6 com as ordens de forja desligadas', () => {
    // Arrange
    const save = structuredClone(playedSave());
    const settings = save.state.settings as unknown as Record<string, unknown>;
    delete settings.autoForge;
    const raw = { ...save, version: 6 };

    // Act
    const out = migrateSave(raw);

    // Assert
    expect(out.state.settings.autoForge).toBe(false);
  });

  it('deve abrir um save da versão 7 com a contagem de mapas parados zerada', () => {
    // Arrange
    const save = structuredClone(playedSave());
    const onb = save.state.onboarding as unknown as Record<string, unknown>;
    delete onb.idleMaps;
    const raw = { ...save, version: 7 };

    // Act
    const out = migrateSave(raw);

    // Assert
    expect(out.state.onboarding.idleMaps).toBe(0);
  });

  it('deve abrir um save da versão 8 com as vagas abertas pelo progresso e o rank 1 pago devolvido', () => {
    // Arrange: herói que venceu o Pátio, pagou o rank 1 do Redemoinho e do Grito, e tem 2 pontos em talento
    const save = structuredClone(playedSave());
    const ch = save.state.characters[0] as unknown as Record<string, unknown>;
    delete ch.slotsOpen;
    ch.level = 10;
    ch.skillPoints = 0;
    ch.tree = { cleave: 3, whirlwind: 2, warcry: 1, brute: 2 };
    ch.loadout = ['cleave', 'whirlwind', 'warcry', null];
    ch.progress = { cleared: ['z1'], bosses: ['jailer'], circles: false, zoneMaps: { z1: 5 } };
    const raw = { ...save, version: 8 };

    // Act
    const out = migrateSave(raw);

    // Assert
    const c = out.state.characters[0]!;
    expect(c.slotsOpen).toEqual(['main', 'area', 'buff']);
    // v9: 2 pontos de rank devolvidos. v14 (F11): os 2 pontos que estavam em talento voltam, e o Renome do Carcereiro
    // vira ponto de Talento (sai da conta de skill).
    expect(c.skillPoints).toBe(2 + 2 - 1);
    expect(c.talentPoints).toBe(9 + 1);
    expect([c.tree.cleave, c.tree.whirlwind, c.tree.warcry, c.tree.brute]).toEqual([3, 2, 1, undefined]);
    expect([c.tree.heavy, c.tree.riposte, c.tree.leap, c.tree.bloodfever, c.tree.unleash ?? 0]).toEqual([1, 1, 1, 1, 0]);
    expect(c.loadout).toEqual(['cleave', 'whirlwind', 'warcry', null]);
  });

  it('deve abrir um save da versão 17 com a árvore antiga zerada e os pontos de Talento do nível e do Renome (F11)', () => {
    // Arrange: nível 20, 2 chefes vencidos, 5 pontos em talentos antigos, 1 ponto de skill livre
    const save = structuredClone(playedSave());
    const ch = save.state.characters[0] as unknown as Record<string, unknown>;
    delete ch.talentPoints;
    ch.level = 20;
    ch.skillPoints = 1;
    ch.tree = { cleave: 4, whirlwind: 2, brute: 3, plating: 2 };
    ch.progress = { cleared: ['z1'], bosses: ['jailer', 'castellan'], circles: false, zoneMaps: { z1: 5 } };
    const raw = { ...save, version: 17 };

    // Act
    const c = migrateSave(raw).state.characters[0]!;

    // Assert
    expect(c.tree).toEqual({ cleave: 4, whirlwind: 2 });
    expect(c.skillPoints).toBe(1 + 5 - 2);
    expect(c.talentPoints).toBe(19 + 2);
  });

  it('deve abrir um save da versão 19 com cada linha da Lixeira virando um lote de uma peça (F10, marcar várias)', () => {
    // Arrange: duas linhas no formato antigo (uma peça em `item`)
    const save = structuredClone(playedSave());
    const weapon = structuredClone(save.state.characters[0]!.equipment.weapon!);
    const old = [
      { item: { ...structuredClone(weapon), id: 'lixo1' }, action: 'sell', got: { kind: 'gold', amount: 7 }, tick: 3 },
      { item: { ...structuredClone(weapon), id: 'lixo2' }, action: 'disenchant', got: { kind: 'ash', amount: 2 }, tick: 5 },
    ];
    (save.state as unknown as Record<string, unknown>).trash = old;
    const raw = { ...save, version: 19 };

    // Act
    const out = migrateSave(raw);

    // Assert
    expect(out.version).toBe(SAVE_VERSION);
    expect(out.state.trash.map((e) => ({ ids: e.items.map((i) => i.id), action: e.action, got: e.got, tick: e.tick }))).toEqual([
      { ids: ['lixo1'], action: 'sell', got: { kind: 'gold', amount: 7 }, tick: 3 },
      { ids: ['lixo2'], action: 'disenchant', got: { kind: 'ash', amount: 2 }, tick: 5 },
    ]);
    expect(out.state.trash.every((e) => !('item' in e))).toBe(true);
  });

  it('deve abrir um save da versão 20 com a regra da prateleira ligada na lista de compras (F10b)', () => {
    // Arrange: lista de compras sem a regra nova, com uma regra desligada pelo jogador
    const save = structuredClone(playedSave());
    const settings = save.state.settings as unknown as { shopList: Record<string, boolean> };
    delete settings.shopList.shelf;
    settings.shopList.shards = false;
    const raw = { ...save, version: 20 };

    // Act
    const out = migrateSave(raw);

    // Assert
    expect(out.state.settings.shopList).toEqual({ stock: true, insignias: true, shards: false, materials: true, shelf: true });
  });

  it('deve abrir um save da versão 9 com as contas novas zeradas e a forja do Coração como as outras automações', () => {
    // Arrange
    const save = structuredClone(playedSave());
    const ch = save.state.characters[0] as unknown as Record<string, unknown>;
    delete ch.bagSold;
    delete ch.lairWait;
    delete (save.state.settings as unknown as Record<string, unknown>).autoHeart;
    delete (save.state.onboarding as unknown as Record<string, unknown>).pending;
    delete (save.state.settings as unknown as Record<string, unknown>).autoShop;
    delete (save.state.settings as unknown as Record<string, unknown>).shopList;
    delete (save.state as unknown as Record<string, unknown>).shop;
    delete (save.state.characters[0]!.equipment.weapon as unknown as Record<string, unknown>).kindled;
    save.state.onboarding.skipped = true;
    const raw = { ...save, version: 9 };

    // Act
    const out = migrateSave(raw);

    // Assert
    expect(out.state.characters[0]).toMatchObject({ bagSold: 0, lairWait: 0 });
    expect(out.state.settings).toMatchObject({ autoHeart: true, autoShop: true, shopList: { stock: true, insignias: true, shards: true, materials: true } });
    expect(out.state.onboarding.pending).toEqual({});
    expect(out.state.shop).toEqual({ maps: 0, gen: 0, bought: {}, gambles: {}, shelfAt: -1 });
    expect(out.state.characters[0]?.equipment.weapon?.kindled).toBe(0);
  });

  it('deve abrir um save da versão 10 com as vagas de poção do cinto vazias (só a Cura, como antes)', () => {
    // Arrange
    const save = structuredClone(playedSave());
    const ai = save.state.characters[0]!.ai as unknown as Record<string, unknown>;
    delete ai.potions;
    const raw = { ...save, version: 10 };

    // Act
    const out = migrateSave(raw);

    // Assert
    const c = out.state.characters[0]!;
    expect(c.ai.potions).toEqual([]);
    expect(c.ai.potionAt).toBe(save.state.characters[0]!.ai.potionAt);
  });

  it('deve abrir um save da versão 11 com o Fervor em 0 em todo Círculo, automático ligado e sem recorde', () => {
    // Arrange
    const save = structuredClone(playedSave());
    delete (save.state.characters[0] as unknown as Record<string, unknown>).fervor;
    const raw = { ...save, version: 11 };

    // Act
    const out = migrateSave(raw);

    // Assert
    expect(out.state.characters[0]!.fervor).toEqual({ auto: true, level: {}, best: {}, wait: 0 });
  });

  it('deve abrir um save da versão 12 com itens comuns nos 4 lugares (bolsa, equipado, baú, lixeira) e o Registro vazio', () => {
    // Arrange: save v12 não conhece Abrasado: nenhum item tem `unique` e o estado não tem `uniqueLog`
    const save = structuredClone(playedSave());
    const st = save.state as unknown as Record<string, unknown>;
    const c = save.state.characters[0]!;
    const extra = structuredClone(c.equipment.weapon!);
    c.inventory.push({ ...structuredClone(extra), id: 'inv1' });
    save.state.chest[0]!.push({ ...structuredClone(extra), id: 'chest1' });
    // a Lixeira da v12 guardava uma peça por linha (`item`; a lista `items` é da v20)
    const oldTrash = save.state.trash as unknown as { item: unknown }[];
    oldTrash.length = 0;
    oldTrash.push({ item: { ...structuredClone(extra), id: 'trash1' }, action: 'sell', got: { kind: 'gold', amount: 1 }, tick: 0 } as never);
    const strip = (it: unknown) => { delete (it as Record<string, unknown>).unique; };
    for (const it of [...c.inventory, ...Object.values(c.equipment), ...save.state.chest.flat(), ...oldTrash.map((e) => e.item)]) strip(it);
    delete st.uniqueLog;
    const raw = { ...save, version: 12 };

    // Act
    const out = migrateSave(raw);

    // Assert
    const oc = out.state.characters[0]!;
    const all = [...oc.inventory, ...Object.values(oc.equipment), ...out.state.chest.flat(), ...out.state.trash.flatMap((e) => e.items)];
    expect(all.length).toBeGreaterThanOrEqual(4);
    expect(all.every((it) => it?.unique === null)).toBe(true);
    expect(out.state.uniqueLog).toEqual({});
  });

  it('deve manter um Abrasado na ida e volta do save (raridade 3, despertar e Registro)', async () => {
    // Arrange
    const { generateUnique } = await import('../../src/sim/items');
    const save = structuredClone(playedSave());
    const it = generateUnique({ id: 'uq1', uniqueId: 'bellringer', seed: 9, level: 20, src: 'test', tick: 0, era: 1 });
    it.unique!.kills = 777;
    save.state.characters[0]!.equipment.helm = it;
    save.state.uniqueLog.bellringer = { found: 2, firstTick: 5, bestLevel: 20, maxKills: 777 };

    // Act
    const out = migrateSave(JSON.parse(JSON.stringify(save)));

    // Assert
    expect(out.state.characters[0]!.equipment.helm).toEqual(it);
    expect(out.state.uniqueLog.bellringer).toEqual({ found: 2, firstTick: 5, bestLevel: 20, maxKills: 777 });
  });

  it('deve abrir um save da versão 13 com o implícito antigo trocado pelo da base (a arma perde a resistência; o Abrasado fica igual)', async () => {
    // Arrange: arma com o implícito sorteado do pool antigo (resistência a fogo) e um Abrasado sem implícito
    const { generateUnique } = await import('../../src/sim/items');
    const save = structuredClone(playedSave());
    const c = save.state.characters[0]!;
    const weapon = c.equipment.weapon!;
    weapon.implicits = [{ id: 'impResFire', tier: 3, roll: 0.5 }];
    const uq = generateUnique({ id: 'uq1', uniqueId: 'phlegethon', seed: 3, level: 20, src: 'test', tick: 0, era: 1 });
    c.inventory.push(uq);
    const raw = { ...save, version: 13 };

    // Act
    const out = migrateSave(JSON.parse(JSON.stringify(raw)));

    // Assert
    const oc = out.state.characters[0]!;
    const base = DATA.baseById.get(weapon.baseId)!;
    expect(oc.equipment.weapon!.implicits.map((a) => a.id)).toEqual(base.fixedImplicits.map((_, i) => `fx${i}`));
    expect(oc.inventory.find((i) => i.id === 'uq1')).toEqual(uq);
  });

  it('deve abrir um save da versão 14 com o recorde de estouro da Era zerado e sem o 1º estouro de 20+', () => {
    // Arrange
    const save = structuredClone(playedSave());
    delete (save.state.era as unknown as Record<string, unknown>).burst;
    const raw = { ...save, version: 14 };

    // Act
    const out = migrateSave(raw);

    // Assert
    expect(out.state.era.burst).toEqual({ record: 0, first20Tick: null });
    expect(out.state.era.id).toBe(save.state.era.id);
  });

  it('deve abrir um save da versão 15 sem Mercador Errante, e manter as ofertas dele na ida e volta do save', () => {
    // Arrange: save v15 não conhece o Errante salvo; um save novo com ofertas guardadas
    const old = structuredClone(playedSave());
    const { wanderer: _drop, ...v15 } = old.state;
    const fresh = structuredClone(playedSave());
    const item = fresh.state.characters[0]!.equipment.weapon ?? null;
    fresh.state.wanderer = { mapsLeft: 2, offers: [
      { index: 0, kind: 'item', item, amount: 0, price: 300, bought: false },
      { index: 1, kind: 'ash', item: null, amount: 30, price: 240, bought: true },
    ] };

    // Act
    const migrated = migrateSave(JSON.parse(JSON.stringify({ ...old, version: 15, state: v15 })));
    const kept = migrateSave(JSON.parse(JSON.stringify(fresh)));

    // Assert
    expect(migrated.state.wanderer).toBeNull();
    expect(kept.state.wanderer).toEqual(fresh.state.wanderer);
  });

  it('deve abrir um save da versão 16 com o objetivo pequeno zerado (sem mapas presos e barra vazia)', () => {
    // Arrange
    const save = structuredClone(playedSave());
    delete (save.state.characters[0] as unknown as Record<string, unknown>).goals;
    const raw = { ...save, version: 16 };

    // Act
    const out = migrateSave(raw);

    // Assert
    expect(out.state.characters[0]!.goals).toEqual({ stuck: 0, bar: 0 });
  });
});


describe('migração 21 → 22', () => {
  it('deve abrir um save da versão 21 com o contador de mapas por Círculo zerado', () => {
    // Arrange
    const save = structuredClone(playedSave());
    delete (save.state.characters[0]!.progress as unknown as Record<string, unknown>).circleMaps;
    const raw = { ...save, version: 21 };

    // Act
    const out = migrateSave(raw);

    // Assert
    expect(out.state.characters[0]!.progress.circleMaps).toEqual({});
  });
});
