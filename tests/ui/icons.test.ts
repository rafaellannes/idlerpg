import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import classes from '../../src/data/classes.json';
import items from '../../src/data/items.json';
import { ITEM_ICON, LOCK_ICON, MENU_ICON, SKILL_ICON, TALENT_ICON, itemIcon, menuIcon, skillIcon, talentIcon } from '../../src/ui/icons';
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
