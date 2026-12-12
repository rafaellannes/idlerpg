import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { MON_FPS } from '../../src/render/monsterAnim';
import { BOOT_MONSTERS, EVENT_MONSTERS, KIT_ART, MONSTER_ALIAS, MONSTER_ART, ZONE_ART, ZONE_ORDER, nextZone } from '../../src/render/zoneArt';

describe('ZONE_ART', () => {
  it('cada zona registrada deve pedir a paleta e os monstros que os dados da zona usam', () => {
    for (const [zone, art] of Object.entries(ZONE_ART)) {
      // Arrange
      const z = DATA.zoneById.get(zone)!;

      // Act
      const palette = DATA.rooms.biomes[z.biome]?.palette;

      // Assert
      expect(art.palette).toBe(palette);
      expect([...art.monsters].toSorted()).toEqual([...new Set([...z.families, z.boss])].toSorted());
    }
  });

  it('a ordem das zonas deve ser a da campanha', () => {
    // Act + Assert
    expect(ZONE_ORDER).toEqual(DATA.zones.acts[0]!.zones);
  });

  it('todo kit e todo atlas registrado deve ser de uma paleta e de um monstro que existem', () => {
    // Act
    const palettes = new Set(Object.values(DATA.rooms.biomes).map((b) => b.palette));

    // Assert
    expect(Object.keys(KIT_ART).filter((p) => !palettes.has(p))).toEqual([]);
    expect(Object.keys(MONSTER_ART).filter((k) => !DATA.monsterById.has(k))).toEqual([]);
  });
});

describe('luz pedida pelos kits', () => {
  it('toda luz trocada por um kit deve ter cor #rrggbb, tipo de luz conhecido, força e raio positivos e halo entre 0 e 1', () => {
    // Arrange: o JSON do kit entra por cast (RoomKitData); uma cor errada viraria NaN no brilho sem erro nenhum
    const kinds = new Set(['torch', 'candle', 'lava', 'rune', 'door', 'ember']);

    // Act
    const bad = Object.entries(KIT_ART).flatMap(([palette, kit]) => Object.entries(kit.data.chars).flatMap(([ch, m]) => {
      const l = m.light;
      if (!l) return [];
      const ok = (l.color === undefined || /^#[0-9a-f]{6}$/i.test(l.color)) && (l.kind === undefined || kinds.has(l.kind))
        && (l.i === undefined || l.i > 0) && (l.r === undefined || l.r > 0) && (l.glow === undefined || (l.glow > 0 && l.glow <= 1));
      return ok ? [] : [`${palette} ${ch}: ${JSON.stringify(l)}`];
    }));

    // Assert
    expect(bad).toEqual([]);
    expect(KIT_ART.rupture?.data.chars.r?.light).toBeDefined();
  });
});

describe('arte das zonas em polimento', () => {
  it('as zonas 1 e 2 devem ter kit de sala e atlas para todos os monstros (nada desenhado por código)', () => {
    // Arrange
    const zones = ['z1', 'z2'];

    // Act
    const missing = zones.flatMap((zone) => {
      const art = ZONE_ART[zone]!;
      return [art.palette in KIT_ART ? [] : [`${zone}: sala ${art.palette}`], art.monsters.filter((m) => !(m in MONSTER_ART))].flat();
    });

    // Assert
    expect(missing).toEqual([]);
  });
});

describe('Covil da Ruptura', () => {
  it('deve trazer o atlas HD da Cria e do Arauto quando a sala do Covil aparece (o Arauto era desenhado por código)', () => {
    // Arrange
    const lair = DATA.zones.ruptureBoss;

    // Act
    const art = ZONE_ART[lair.id];

    // Assert
    expect(art?.monsters.filter((m) => !(m in MONSTER_ART))).toEqual([]);
    expect(art?.monsters).toContain(lair.boss);
  });

  it('deve trazer o kit de sala do Covil (o chão violeta desenhado por código engolia o Arauto e as crias)', () => {
    // Arrange
    const lair = DATA.zones.ruptureBoss;

    // Act
    const palette = ZONE_ART[lair.id]?.palette;

    // Assert
    expect(palette).toBe('rupture');
    expect(Object.keys(KIT_ART)).toContain(palette);
  });
});

describe('golpe dos atlas', () => {
  it('o golpe de cada direção deve estar na tela quando o dano cai (fim da preparação), não acabar antes', async () => {
    // Arrange: o clipe começa com a preparação e toca a MON_FPS.ataque; o dano cai no quadro preparação × FPS.
    const short: string[] = [];

    // Act
    for (const [kind, art] of Object.entries(MONSTER_ART)) {
      const hit = Math.floor(DATA.monsterById.get(kind)!.windup * MON_FPS.ataque);
      if (!Number.isFinite(hit)) short.push(`${kind}: sem preparação nos dados`);
      const data = typeof art.data === 'function' ? (await (art.data as () => Promise<{ default: unknown }>)()).default : art.data;
      const anims = (data as { animations: Record<string, string[]> }).animations;
      for (const [name, frames] of Object.entries(anims)) {
        if (name.startsWith('ataque/') && frames.length <= hit) short.push(`${kind} ${name}: ${frames.length} quadros, dano no ${hit}`);
      }
    }

    // Assert
    expect(short).toEqual([]);
  });
});

describe('arte da abertura', () => {
  it('a primeira tela espera os monstros comuns da zona 1, não o chefe', () => {
    // Arrange
    const z1 = DATA.zoneById.get('z1')!;

    // Act + Assert
    expect([...BOOT_MONSTERS].toSorted()).toEqual([...z1.families].toSorted());
    expect(BOOT_MONSTERS).not.toContain(z1.boss);
  });

  it('o atlas de um chefe fica no pacote: o retrato na janela de mapas lê os quadros na hora', () => {
    // Act
    const lazy = DATA.zones.zones.map((z) => z.boss).filter((b) => typeof MONSTER_ART[b]?.data === 'function');

    // Assert
    expect(lazy).toEqual([]);
  });
});

describe('EVENT_MONSTERS', () => {
  it('os monstros dos eventos têm atlas HD (eram desenhados em código: os "monstros amarelos genéricos")', () => {
    // Act
    const missing = EVENT_MONSTERS.filter((k) => !((MONSTER_ALIAS[k]?.of ?? k) in MONSTER_ART) || !DATA.monsterById.has(k));

    // Assert
    expect(missing).toEqual([]);
  });
});

describe('KIT_ART', () => {
  it('todo kit deve ter laje simples e bloco 2×2 sorteáveis (a sala sorteia dos dois; sem bloco a sala não era montada)', () => {
    // Act
    const missing = Object.entries(KIT_ART).flatMap(([palette, kit]) => [
      kit.data.floor.some((f) => f.cells === 1 && f.weight > 0) ? [] : [`${palette}: laje simples`],
      kit.data.floor.some((f) => f.cells === 2 && f.weight > 0) ? [] : [`${palette}: bloco 2×2`],
    ].flat());

    // Assert
    expect(missing).toEqual([]);
  });
});

describe('nextZone', () => {
  it('deve apontar a zona seguinte para pré-carregar, e nada depois da última', () => {
    // Act + Assert
    expect([nextZone('z1'), nextZone('z5'), nextZone('zz')]).toEqual(['z2', null, null]);
  });
});
