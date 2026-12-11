import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import classes from '../../src/data/classes.json';
import items from '../../src/data/items.json';
import { HUD_ICON, ITEM_ICON, LOCK_ICON, MENU_ICON, SKILL_ICON, TALENT_ICON, coinIcon, itemIcon, menuIcon, routeIcon, skillIcon, talentIcon } from '../../src/ui/icons';
import { TAB_ORDER } from '../../src/ui/nav';

const baseIds = new Set(items.bases.map((b) => b.id));
const skillIds = new Set(classes.classes.flatMap((c) => c.skills.map((s) => s.id)));

describe('cadeado', () => {
  it('deve existir o cadeado da F8 com 16 × 16 px (o tamanho que a bolsa e o kit reservam)', () => {
    // Act
    const png = readFileSync(new URL('../../src/assets/ui/cadeado.png', import.meta.url));

    // Assert
    expect(LOCK_ICON).toMatch(/cadeado/);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([16, 16]);
  });
});

describe('itemIcon', () => {
  it('deve achar o ícone pelo id da base', () => {
    // Act
    const url = itemIcon('short_sword');

    // Assert
    expect(url).toMatch(/short_sword/);
  });

  it('deve devolver undefined para base sem ícone (a interface mostra a sigla)', () => {
    // Act
    const url = itemIcon('base_que_nao_existe');

    // Assert
    expect(url).toBeUndefined();
  });

  it('todo PNG de item deve ter o nome de uma base existente (pega erro de digitação no arquivo)', () => {
    // Act
    const orphans = Object.keys(ITEM_ICON).filter((id) => !baseIds.has(id));

    // Assert
    expect(orphans).toEqual([]);
  });
});

describe('skillIcon', () => {
  it('deve achar o ícone pelo id da habilidade', () => {
    // Act
    const url = skillIcon('cleave');

    // Assert
    expect(url).toMatch(/cleave/);
  });

  it('todo PNG de habilidade deve ter o nome de uma habilidade existente', () => {
    // Act
    const orphans = Object.keys(SKILL_ICON).filter((id) => !skillIds.has(id));

    // Assert
    expect(orphans).toEqual([]);
  });
});

describe('menuIcon', () => {
  it('deve ter um ícone para cada janela do menu (o menu de baixo é só de ícones)', () => {
    // Act
    const missing = TAB_ORDER.filter((id) => !menuIcon(id));

    // Assert
    expect(missing).toEqual([]);
  });

  it('todo PNG do menu deve ter o nome de uma janela existente', () => {
    // Arrange
    const tabs = new Set<string>(TAB_ORDER);

    // Act
    const orphans = Object.keys(MENU_ICON).filter((id) => !tabs.has(id));

    // Assert
    expect(orphans).toEqual([]);
  });
});

describe('talentIcon', () => {
  const nodes = classes.classes.flatMap((c) => c.nodes);

  it('todo talento da classe deve ter ícone próprio', () => {
    // Act
    const missing = nodes.filter((n) => !talentIcon(n.id)).map((n) => n.id);

    // Assert
    expect(missing).toEqual([]);
  });

  it('nenhum ramo deve repetir ícone (antes todo nó de Sangue tinha a mesma gota)', () => {
    // Act
    const repeated = ['blood', 'iron', 'fury'].flatMap((b) => {
      const urls = nodes.filter((n) => n.branch === b).map((n) => talentIcon(n.id));
      return urls.filter((u, i) => urls.indexOf(u) !== i);
    });

    // Assert
    expect(repeated).toEqual([]);
  });

  it('todo PNG de talento deve ter o id de um talento existente', () => {
    // Act
    const orphans = Object.keys(TALENT_ICON).filter((id) => !nodes.some((n) => n.id === id));

    // Assert
    expect(orphans).toEqual([]);
  });
});

/** Tamanho do PNG em src/assets/hud (largura, altura), pelo cabeçalho. */
function hudSize(name: string): [number, number] {
  const png = readFileSync(new URL(`../../src/assets/hud/${name}.png`, import.meta.url));
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
}

/** Os ids dos eventos de mapa, lidos das classes do simulador (um evento novo sem ícone na rota falha aqui). */
const EVENT_IDS = readdirSync(new URL('../../src/sim/events/', import.meta.url))
  .flatMap((f) => [...readFileSync(new URL(`../../src/sim/events/${f}`, import.meta.url), 'utf8').matchAll(/readonly id = '(\w+)'/g)].map((m) => m[1]!));

describe('ícones 1× do HUD (F8)', () => {
  it('deve ter as moedas da barra (ouro, Cinza, Lascas) à mão, com 16 × 16 px', () => {
    // Act
    const coins = ['gold', 'ash', 'shard'].map((k) => ({ url: coinIcon(k), size: hudSize(`moeda-${k}`) }));

    // Assert
    for (const c of coins) {
      expect(c.url).toMatch(/hud\/moeda-/);
      expect(c.size).toEqual([16, 16]);
    }
  });

  it('deve ter um ícone à mão de 20 × 20 px na rota para cada evento de mapa', () => {
    // Act
    const missing = EVENT_IDS.filter((id) => !routeIcon(id)?.includes('hud/sala-'));
    const names = Object.keys(HUD_ICON).filter((k) => k.startsWith('sala-'));

    // Assert
    expect(EVENT_IDS.length).toBeGreaterThanOrEqual(8);
    expect(missing).toEqual([]);
    for (const n of names) expect(hudSize(n)).toEqual([20, 20]);
  });

  it('deve usar a lanterna do Mercador na aba dele, cabendo nos 36 px dos ícones do menu', () => {
    // Act
    const url = menuIcon('merchant');
    const [w, h] = hudSize('menu-merchant');

    // Assert
    expect(url).toMatch(/hud\/menu-merchant/);
    expect(Math.max(w, h)).toBeLessThanOrEqual(36);
  });
});
