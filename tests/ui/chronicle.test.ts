import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { FrameSnapshot } from '../../src/bridge/snapshots';
import { has } from '../../src/i18n';
import { DATA } from '../../src/sim/data';
import { CHRONICLE_CAP, appendChronicle, dropsFromFrame, entriesFromFrame, type ChronEntry } from '../../src/ui/chronicle';

describe('entriesFromFrame', () => {
  it('deve registrar um drop Primoroso com o tom dourado', () => {
    // Arrange
    const f = frame([{ t: 'drop', x: 1, y: 1, r: 2, label: 'greatsword', better: true }]);

    // Act
    const got = entriesFromFrame(f);

    // Assert
    expect(got).toEqual([{ at: 222, key: 'chron.drop', params: { base: 'greatsword', rarity: 2 }, tone: 'primoroso' }]);
  });

  it('deve ignorar drops Comuns e materiais, que seriam ruído', () => {
    // Arrange
    const f = frame([
      { t: 'drop', x: 1, y: 1, r: 0, label: 'ring', better: false },
      { t: 'drop', x: 1, y: 1, r: -1, label: 'skeleton', better: false },
    ]);

    // Act
    const got = entriesFromFrame(f);

    // Assert
    expect(got).toEqual([]);
  });

  it('deve registrar chefe derrotado, nível e Santuário ativado', () => {
    // Arrange
    const f = frame([
      { t: 'die', x: 1, y: 1, kind: 'jailer', tier: 3 },
      { t: 'level', level: 14 },
      { t: 'event', id: 'shrine', state: 'fury', x: 1, y: 1 },
    ]);

    // Act
    const got = entriesFromFrame(f).map((e) => e.key);

    // Assert
    expect(got).toEqual(['chron.boss', 'chron.level', 'chron.event.shrine']);
  });

  it('deve registrar o encontro com o Mercador Errante', () => {
    // Arrange
    const f = frame([{ t: 'event', id: 'merchant', state: 'met', x: 1, y: 1 }]);

    // Act
    const got = entriesFromFrame(f).map((e) => e.key);

    // Assert
    expect(got).toEqual(['chron.event.merchant']);
  });

  it('deve registrar o Cofre só quando abre, não quando chama os guardas', () => {
    // Arrange
    const f = frame([
      { t: 'event', id: 'coffer', state: 'guarded', x: 1, y: 1 },
      { t: 'event', id: 'coffer', state: 'open', x: 1, y: 1 },
    ]);

    // Act
    const got = entriesFromFrame(f).map((e) => e.key);

    // Assert
    expect(got).toEqual(['chron.event.coffer']);
  });
});

describe('chaves dos eventos de mapa na Crônica', () => {
  it('deve registrar o fim de todo evento de mapa dos dados, com texto em PT-BR (a chave é montada com o id)', () => {
    // Arrange: cada evento de src/data e os estados em que um evento termina (abre, é vencido, é encontrado)
    const ids = Object.keys(DATA.flags.events);
    const estados = ['open', 'done', 'met'];

    // Act
    const porId = ids.map((id) => ({ id, chaves: estados.flatMap((state) => entriesFromFrame(frame([{ t: 'event', id, state, x: 1, y: 1 }])).map((e) => e.key)) }));

    // Assert: "chron.event.ambush" chegou cru à Crônica no jogo (achado da coordenação, 35 min em 1440)
    expect(ids.length).toBeGreaterThanOrEqual(7);
    expect(porId.filter((x) => x.chaves.length === 0).map((x) => x.id)).toEqual([]);
    expect(porId.flatMap((x) => x.chaves).filter((k) => !has(k))).toEqual([]);
  });

  it('deve registrar o Enxame quando o Conjurador cai (o evento termina em "done", não em "open")', () => {
    // Arrange
    const f = frame([
      { t: 'event', id: 'swarm', state: 'active', x: 1, y: 1 },
      { t: 'event', id: 'swarm', state: 'done', x: 1, y: 1 },
    ]);

    // Act
    const got = entriesFromFrame(f).map((e) => e.key);

    // Assert
    expect(got).toEqual(['chron.event.swarm']);
  });
});

describe('appendChronicle', () => {
  it('deve pôr a entrada mais recente no topo', () => {
    // Arrange
    const old: ChronEntry[] = [{ id: 1, at: 10, key: 'chron.level', params: { level: 3 }, tone: 'plain' }];
    const add = [{ at: 20, key: 'chron.level', params: { level: 4 }, tone: 'plain' as const }];

    // Act
    const got = appendChronicle(old, add, 2);

    // Assert
    expect(got.map((e) => e.id)).toEqual([2, 1]);
  });

  it('nunca deve passar do limite nem perder a entrada mais nova', async () => {
    await fc.assert(fc.property(fc.nat({ max: 20 }), fc.integer({ min: 1, max: 20 }), (before, adding) => {
      // Arrange
      const old: ChronEntry[] = Array.from({ length: before }, (_, i) => ({ id: i + 1, at: i, key: 'k', params: {}, tone: 'plain' }));
      const add = Array.from({ length: adding }, (_, i) => ({ at: 100 + i, key: 'k', params: {}, tone: 'plain' as const }));

      // Act
      const got = appendChronicle(old, add, 1000);

      // Assert
      expect(got.length).toBeLessThanOrEqual(CHRONICLE_CAP);
      expect(got[0]?.at).toBe(100 + adding - 1);
    }));
  });
});

describe('dropsFromFrame', () => {
  it('deve listar todos os itens, de qualquer raridade, e nenhum material', () => {
    // Arrange
    const f = frame([
      { t: 'drop', x: 1, y: 1, r: 0, label: 'ring', better: false },
      { t: 'drop', x: 1, y: 1, r: -1, label: 'skeleton', better: false },
      { t: 'drop', x: 1, y: 1, r: 1, label: 'helm', better: false },
    ]);

    // Act
    const got = dropsFromFrame(f);

    // Assert
    expect(got).toEqual([{ base: 'ring', rarity: 0 }, { base: 'helm', rarity: 1 }]);
  });
});

// Helpers

function frame(fx: FrameSnapshot['fx']): Pick<FrameSnapshot, 'fx' | 'map'> {
  return { fx, map: { heat: 0, content: 'z1', zone: 'z1', circle: 0, level: 1, room: 1, rooms: 4, kills: 0, seconds: 222, boss: null, foes: { left: 0, total: 0 }, wave: { n: 1, of: 1 }, rare: null, bossRoom: true, plan: [], goal: null } };
}
