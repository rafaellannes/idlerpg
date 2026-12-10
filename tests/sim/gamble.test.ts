import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { slotOf } from '../../src/sim/items';
import { GAMBLE_EXQUISITE, exquisiteIn, gambleChances, gamblePrice, noteShopMap, shopAreas } from '../../src/sim/shop';
import { buildState } from '../../src/sim/snapshot';
import { makeItem } from './helpers';

/**
 * Aposta com ouro no Mercador (decisão do usuário em 2026-12-10, frente F1, parte 8): o jogador escolhe o espaço, paga
 * ouro ganho no jogo e a raridade sai no sorteio, com a chance de cada raridade à vista antes. Limite de apostas por área,
 * renovado a cada 10 mapas jogados. A automação não aposta. O Abrasado entra depois (F5, parte I11, `gamble.unique`).
 */
describe('aposta do Mercador', () => {
  it('deve dar um item do espaço escolhido, do nível da área, cobrando o preço', () => {
    // Arrange
    const g = hero();
    const price = gamblePrice(area(g, 'z2'));
    g.eco.grant('gold', price + 9, 'teste');

    // Act
    const r = g.apply({ type: 'gamble', area: 'z2', slot: 'ring' });

    // Assert
    expect(r.ok).toBe(true);
    const it = g.char!.inventory.at(-1)!;
    expect(slotOf(it)).toBe('ring');
    expect(it.ilvl).toBe(DATA.zoneById.get('z2')!.level);
    expect(g.eco.balance('gold')).toBe(9);
  });

  it('deve mostrar a chance de cada raridade da tabela dos dados, somando 100%', () => {
    // Arrange
    const g = hero();

    // Act
    const table = gambleChances(area(g, 'z2'), g.s);

    // Assert
    const total = DATA.economy.gamble.rarities.reduce((s, x) => s + x.weight, 0);
    expect(table).toEqual(DATA.economy.gamble.rarities.map((x) => ({ rarity: x.rarity, chance: x.weight / total })));
    expect(table.reduce((s, x) => s + x.chance, 0)).toBeCloseTo(1, 10);
  });

  it('no Pátio deve respeitar o teto de raridade da zona: Primoroso com 0% e o resto dividido', () => {
    // Arrange
    const g = hero();

    // Act
    const table = gambleChances(area(g, 'z1'), g.s);

    // Assert
    expect(table.find((x) => x.rarity === 2)?.chance ?? 0).toBe(0);
    expect(table.reduce((s, x) => s + x.chance, 0)).toBeCloseTo(1, 10);
  });

  it('deve sortear as raridades na proporção que mostra', () => {
    // Arrange
    const g = hero();
    g.eco.grant('gold', 1e12, 'teste');
    const counts = new Map<number, number>();
    const n = 1500;

    // Act
    for (let i = 0; i < n; i++) {
      g.s.shop.gambles = {};
      g.s.pity = {}; // a tabela sem a garantia da proteção contra azar (que tem teste próprio abaixo)
      g.s.shop.gen = i;
      g.char!.inventory.length = 0;
      g.apply({ type: 'gamble', area: 'z2', slot: 'helm' });
      const r = g.char!.inventory[0]!.rarity;
      counts.set(r, (counts.get(r) ?? 0) + 1);
    }

    // Assert
    for (const row of gambleChances(area(g, 'z2'), g.s)) expect((counts.get(row.rarity) ?? 0) / n).toBeCloseTo(row.chance, 1);
  });

  it('deve parar no limite de apostas da área e voltar quando o estoque renova (por mapas, não pelo relógio)', () => {
    // Arrange
    const g = hero();
    g.eco.grant('gold', 1e9, 'teste');
    for (let i = 0; i < DATA.economy.gamble.perArea; i++) g.apply({ type: 'gamble', area: 'z2', slot: 'boots' });

    // Act
    const over = g.apply({ type: 'gamble', area: 'z2', slot: 'boots' });
    const otherArea = g.apply({ type: 'gamble', area: 'z1', slot: 'boots' });
    g.s.tick += 10_000_000;
    const stillOver = g.apply({ type: 'gamble', area: 'z2', slot: 'boots' });
    for (let i = 0; i < DATA.economy.shop.refreshMaps; i++) noteShopMap(g.s);
    const renewed = g.apply({ type: 'gamble', area: 'z2', slot: 'boots' });

    // Assert
    expect(over).toMatchObject({ ok: false, err: 'err.gambleLimit' });
    expect(otherArea.ok).toBe(true);
    expect(stillOver).toMatchObject({ ok: false, err: 'err.gambleLimit' });
    expect(renewed.ok).toBe(true);
  });

  it('deve recusar sem ouro, com a bolsa cheia e numa área que não abriu, sem cobrar nada', () => {
    // Arrange
    const g = hero();
    const price = gamblePrice(area(g, 'z2'));

    // Act
    const noGold = g.apply({ type: 'gamble', area: 'z2', slot: 'ring' });
    g.eco.grant('gold', price, 'teste');
    while (g.char!.inventory.length < DATA.config.inventorySize) g.char!.inventory.push(makeItem({ rarity: 0 }));
    const full = g.apply({ type: 'gamble', area: 'z2', slot: 'ring' });
    const closed = g.apply({ type: 'gamble', area: 'c4', slot: 'ring' });

    // Assert
    expect(noGold).toMatchObject({ ok: false, err: 'err.cost' });
    expect(full).toMatchObject({ ok: false, err: 'err.invFull' });
    expect(closed).toMatchObject({ ok: false, err: 'err.unknown' });
    expect(g.eco.balance('gold')).toBe(price);
    expect(g.s.shop.gambles).toEqual({});
  });

  it('a lista de compras automática nunca aposta', () => {
    // Arrange
    const g = hero();
    g.apply({ type: 'skipOnboarding' });
    g.eco.grant('gold', 1e9, 'teste');

    // Act
    for (let i = 0; i < 3; i++) finishMap(g);

    // Assert
    expect(g.s.shop.gambles).toEqual({});
  });

  it('deve mostrar no Mercador o preço, as chances e quantas apostas restam na área', () => {
    // Arrange
    const g = hero();
    g.apply({ type: 'shopView', area: 'z2' });
    g.eco.grant('gold', 1e9, 'teste');
    g.apply({ type: 'gamble', area: 'z2', slot: 'amulet' });

    // Act
    const v = buildState(g, []).shop.gamble;

    // Assert
    expect(v).toMatchObject({
      price: gamblePrice(area(g, 'z2')), left: DATA.economy.gamble.perArea - 1, max: DATA.economy.gamble.perArea,
      chances: gambleChances(area(g, 'z2'), g.s), slots: Object.keys(DATA.items.slotWeights),
      exquisiteIn: exquisiteIn(g.s, area(g, 'z2')),
    });
    // Por espaço, a tabela é a mesma do sorteio (sem Abrasado no Registro, igual à geral).
    expect(v?.bySlot.amulet?.chances).toEqual(gambleChances(area(g, 'z2'), g.s, 'amulet'));
  });

  it('nunca deve dar raridade com chance 0% na tabela que mostra', async () => {
    await fc.assert(fc.property(fc.nat(), fc.nat({ max: 1000 }), fc.constantFrom(...Object.keys(DATA.items.slotWeights)), (seed, gen, slot) => {
      // Arrange
      const g = hero(seed);
      g.eco.grant('gold', 1e9, 'teste');
      g.s.shop.gen = gen;
      const zero = gambleChances(area(g, 'z1'), g.s).filter((x) => x.chance === 0).map((x) => x.rarity);

      // Act
      g.apply({ type: 'gamble', area: 'z1', slot: slot as 'ring' });

      // Assert
      expect(zero).not.toContain(g.char!.inventory.at(-1)!.rarity);
    }), { numRuns: 60 });
  });
});

/**
 * Proteção contra azar do Primoroso na aposta (decisão do usuário em 2026-12-10, frente F1, parte 11): depois de N
 * apostas seguidas sem Primoroso, a próxima garante um. A contagem fica no `pity` do save (`gamble:exquisite`), é uma só
 * para todas as áreas e só conta aposta que podia dar Primoroso: o teto de raridade da zona continua valendo.
 */
describe('proteção contra azar do Primoroso na aposta', () => {
  it('deve garantir o Primoroso na aposta número guaranteeAt sem Primoroso', () => {
    // Arrange
    const g = hero();
    g.eco.grant('gold', 1e9, 'teste');
    const got: { rarity: number; pity: number | undefined }[] = [];

    // Act
    for (let gen = 0; gen < 30; gen++) {
      g.s.shop.gen = gen;
      g.s.shop.gambles = {};
      g.s.pity[GAMBLE_EXQUISITE] = guaranteeAt() - 1;
      g.apply({ type: 'gamble', area: 'z2', slot: 'gloves' });
      got.push({ rarity: g.char!.inventory.at(-1)!.rarity, pity: g.s.pity[GAMBLE_EXQUISITE] });
    }

    // Assert
    expect(got.every((x) => x.rarity === 2 && x.pity === 0)).toBe(true);
  });

  it('deve contar cada aposta sem Primoroso e mostrar quantas faltam para a garantida', () => {
    // Arrange
    const g = hero();
    g.eco.grant('gold', 1e9, 'teste');
    const before = exquisiteIn(g.s, area(g, 'z2'));

    // Act
    const rarity = betUntil(g, 'z2', (r) => r < 2);

    // Assert
    expect(rarity).toBeLessThan(2);
    expect(before).toBe(guaranteeAt());
    expect(g.s.pity[GAMBLE_EXQUISITE]).toBe(1);
    expect(exquisiteIn(g.s, area(g, 'z2'))).toBe(guaranteeAt() - 1);
  });

  it('deve zerar a contagem quando sai Primoroso pela chance normal', () => {
    // Arrange
    const g = hero();
    g.eco.grant('gold', 1e9, 'teste');
    g.s.pity[GAMBLE_EXQUISITE] = 3;

    // Act
    const rarity = betUntil(g, 'z2', (r) => r === 2);

    // Assert
    expect(rarity).toBe(2);
    expect(g.s.pity[GAMBLE_EXQUISITE]).toBe(0);
  });

  it('na aposta garantida a tela deve mostrar Primoroso com 100%, a mesma tabela do sorteio', () => {
    // Arrange
    const g = hero();
    g.s.pity[GAMBLE_EXQUISITE] = guaranteeAt() - 1;

    // Act
    const table = gambleChances(area(g, 'z2'), g.s);

    // Assert
    expect(exquisiteIn(g.s, area(g, 'z2'))).toBe(1);
    expect(table.find((x) => x.rarity === 2)?.chance).toBe(1);
    expect(table.reduce((s, x) => s + x.chance, 0)).toBeCloseTo(1, 10);
  });

  it('no Pátio da campanha nunca deve dar Primoroso nem contar a aposta, mesmo com a garantida pronta', () => {
    // Arrange
    const g = hero();
    g.eco.grant('gold', 1e9, 'teste');
    const ready = guaranteeAt() - 1;
    g.s.pity[GAMBLE_EXQUISITE] = ready;

    // Act
    g.apply({ type: 'gamble', area: 'z1', slot: 'helm' });

    // Assert
    expect(g.char!.inventory.at(-1)!.rarity).toBeLessThan(2);
    expect(g.s.pity[GAMBLE_EXQUISITE]).toBe(ready);
    expect(exquisiteIn(g.s, area(g, 'z1'))).toBeNull();
    expect(gambleChances(area(g, 'z1'), g.s).find((x) => x.rarity === 2)?.chance ?? 0).toBe(0);
  });

  it('deve manter a contagem quando o limite da área renova, porque ela é uma só para todas as áreas', () => {
    // Arrange
    const g = hero();
    g.s.pity[GAMBLE_EXQUISITE] = 7;

    // Act
    for (let i = 0; i < DATA.economy.shop.refreshMaps; i++) noteShopMap(g.s);

    // Assert
    expect(g.s.shop.gambles).toEqual({});
    expect(g.s.pity[GAMBLE_EXQUISITE]).toBe(7);
  });

  it('deve mostrar no Mercador quantas apostas faltam para o Primoroso garantido, e nada no Pátio', () => {
    // Arrange
    const g = hero();
    g.s.pity[GAMBLE_EXQUISITE] = guaranteeAt() - 3;

    // Act
    g.apply({ type: 'shopView', area: 'z2' });
    const salao = buildState(g, []).shop.gamble?.exquisiteIn;
    g.apply({ type: 'shopView', area: 'z1' });
    const patio = buildState(g, []).shop.gamble?.exquisiteIn;

    // Assert
    expect(salao).toBe(3);
    expect(patio).toBeNull();
  });

  it('nunca deve passar de guaranteeAt apostas seguidas sem Primoroso onde ele pode sair', async () => {
    await fc.assert(fc.property(fc.nat(), fc.nat({ max: 1000 }), (seed, gen) => {
      // Arrange
      const g = hero(seed);
      g.eco.grant('gold', 1e12, 'teste');
      g.s.shop.gen = gen;
      let streak = 0;
      let worst = 0;

      // Act
      for (let i = 0; i < guaranteeAt() * 3; i++) {
        g.s.shop.gambles = {};
        g.char!.inventory.length = 0;
        g.apply({ type: 'gamble', area: 'z2', slot: 'boots' });
        streak = g.char!.inventory[0]!.rarity >= 2 ? 0 : streak + 1;
        worst = Math.max(worst, streak);
      }

      // Assert
      expect(worst).toBeLessThan(guaranteeAt());
    }), { numRuns: 25 });
  });
});

// Helpers

/** Herói que já venceu o Pátio (Pátio e Salão com Mercador). */
function hero(seed = 4): Game {
  const g = new Game(newGameState(seed), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.char!.progress.cleared.push('z1');
  g.apply({ type: 'setAutoMode', mode: 'repeat' });
  return g;
}

function area(g: Game, key: string): { key: string; level: number } {
  const a = shopAreas(g, g.char!).find((x) => x.key === key);
  if (!a) throw new Error(`área ${key} fechada`);
  return a;
}

function finishMap(g: Game): void {
  if (!g.run) g.tick();
  const maps = g.char!.stats.maps;
  let guard = 0;
  while (g.char!.stats.maps === maps && guard++ < 30000) {
    const m = g.run?.mon;
    if (m) for (let i = 0; i < m.n; i++) if (m.alive[i]) m.hp[i] = Math.min(m.hp[i]!, 1);
    if (g.run) g.run.hero.hp = g.run.stats.life;
    g.tick();
  }
}

function guaranteeAt(): number {
  return DATA.economy.gamble.exquisite.guaranteeAt;
}

/** Aposta na área até sair uma raridade que passa no teste (trocando a renovação para variar o sorteio). */
function betUntil(g: Game, key: string, want: (rarity: number) => boolean): number {
  for (let gen = 0; gen < 500; gen++) {
    const saved = structuredClone(g.s.pity);
    g.s.shop.gen = gen;
    g.s.shop.gambles = {};
    g.char!.inventory.length = 0;
    g.apply({ type: 'gamble', area: key, slot: 'boots' });
    const r = g.char!.inventory[0]!.rarity;
    if (want(r)) return r;
    g.s.pity = saved;
  }
  throw new Error('nenhuma aposta passou no teste');
}
