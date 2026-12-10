import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { buildState } from '../../src/sim/snapshot';
import { makeGame } from './helpers';

const nodes = DATA.classes.classes[0]!.nodes;

describe('talentos da classe em 3 ramos (docs/analise-sistemas.md 4)', () => {
  it('todo talento pertence a um ramo, e cada ramo tem pelo menos um notável', () => {
    // Act
    const branches = new Set(nodes.map((n) => n.branch));

    // Assert
    expect([...branches].toSorted()).toEqual(['blood', 'fury', 'iron']);
    for (const b of branches) expect(nodes.some((n) => n.branch === b && n.notable), b).toBe(true);
  });

  it('as dependências ficam dentro do próprio ramo (a árvore se lê em colunas)', () => {
    // Act
    const cross = nodes.flatMap((n) => Object.keys(n.req ?? {}).filter((r) => nodes.find((x) => x.id === r)?.branch !== n.branch).map((r) => `${n.id}←${r}`));

    // Assert
    expect(cross).toEqual([]);
  });

  it('a janela recebe o ramo, se é notável e o efeito por rank de cada talento', () => {
    // Act
    const tree = buildState(makeGame(), []).tree!;
    const thick = tree.entries.find((e) => e.id === 'thick')!;

    // Assert
    expect(thick).toMatchObject({ branch: 'blood', notable: false });
    expect(thick.mods).toEqual([{ stat: 'lifeInc', v: 5 }]);
  });
});
