import { describe, expect, it } from 'vitest';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { classOf } from '../../src/sim/stats';
import { DATA } from '../../src/sim/data';

/**
 * O que a tela de Skills precisa do worker (docs/auditoria/2026-12-10-ui/prototipo-skills/README.md): a prévia de +1
 * rank, a prévia de trocar a skill da vaga e o nível em que o rank máximo sobe. A tela não calcula nada.
 */
function hero(setup: (g: Game) => void = () => undefined): Game {
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  setup(g);
  return g;
}

const nums = (g: Game) => {
  const s = buildState(g, []).stats!;
  return { dps: s.dps, life: Math.round(s.life), ehp: s.ehp.total };
};
const diff = (a: ReturnType<typeof nums>, b: ReturnType<typeof nums>) => ({ dps: b.dps - a.dps, life: b.life - a.life, ehp: b.ehp - a.ehp });

describe('rankPreview: os três números depois de +1 rank', () => {
  it.each([2, 5, 8])('na skill principal da barra (rank %i), a prévia é o que a ficha mostra depois de pôr o ponto', (r) => {
    // Arrange
    const g = hero((x) => { x.char!.level = 40; x.char!.skillPoints = 2; x.char!.tree[x.char!.loadout[0]!] = r; });
    const main = g.char!.loadout[0]!;
    const view = buildState(g, []).tree!.skills.find((s) => s.id === main)!;
    const before = nums(g);

    // Act
    g.apply({ type: 'allocNode', nodeId: main });

    // Assert
    expect(view.canRankUp).toBe(true);
    expect(view.rankPreview).toEqual(diff(before, nums(g)));
  });

  it('sem ponto para gastar, não há prévia de rank', () => {
    // Act
    const view = buildState(hero(), []).tree!.skills[0]!;

    // Assert
    expect(view.rankPreview).toBeNull();
  });
});

describe('swapPreview: os três números se a skill entrar na vaga dela', () => {
  it('trocar a principal por outra aprendida: a prévia é o que a ficha mostra depois da troca', () => {
    // Arrange
    const g = hero((x) => { x.char!.level = 20; x.char!.skillPoints = 3; });
    const other = classOf(g.char!).skills.find((s) => s.kind === 'main' && s.id !== g.char!.loadout[0])!.id;
    g.apply({ type: 'allocNode', nodeId: other });
    g.apply({ type: 'allocNode', nodeId: other });
    const view = buildState(g, []).tree!.skills.find((s) => s.id === other)!;
    const before = nums(g);

    // Act
    g.apply({ type: 'setLoadout', slot: 0, skillId: other });

    // Assert
    expect(view.slot).toBeNull();
    expect(view.swapPreview).toEqual(diff(before, nums(g)));
  });

  it('a skill que já está na barra, ou ainda não aprendida, não tem prévia de troca', () => {
    // Arrange
    const t = buildState(hero(), []).tree!;

    // Act
    const onBar = t.skills.find((s) => s.slot !== null)!;
    const unlearned = t.skills.find((s) => s.rank === 0)!;

    // Assert
    expect(onBar.swapPreview).toBeNull();
    expect(unlearned.swapPreview).toBeNull();
  });
});

describe('rankCapNext: o nível em que o rank máximo sobe', () => {
  it.each([[1, 4], [10, 12], [12, 16], [35, 36]])('no nível %i, o próximo teto abre no %i', (level, next) => {
    // Arrange
    const g = hero((x) => { x.char!.level = level; });

    // Act
    const t = buildState(g, []).tree!;

    // Assert
    expect(t.rankCapNext).toBe(next);
  });

  it('com o rank máximo no teto da classe, não há próximo', () => {
    // Arrange
    const g = hero((x) => { x.char!.level = 60; });

    // Act
    const t = buildState(g, []).tree!;

    // Assert
    expect(t.rankCap).toBe(classOf(g.char!).skillRankCap.max);
    expect(t.rankCapNext).toBeNull();
  });
});

describe('insigniaOptions[].preview: os três números com a Insígnia encaixada', () => {
  it('a prévia de encaixar é o que a ficha mostra depois do comando', () => {
    // Arrange
    const g = hero((x) => { x.char!.level = 20; });
    const main = g.char!.loadout[0]!;
    g.eco.grant('ins:brutality', 1, 'teste');
    const view = buildState(g, []).tree!.skills.find((s) => s.id === main)!;
    const opt = view.insigniaOptions.find((o) => o.id === 'brutality')!;
    const before = nums(g);

    // Act
    g.apply({ type: 'setInsignia', skillId: main, index: 0, insigniaId: 'brutality' });

    // Assert
    expect(opt.preview).toEqual(diff(before, nums(g)));
    expect(opt.preview.dps).toBeGreaterThan(0);
  });
});

describe('use.minEnemies da Suprema: quantos inimigos perto a IA espera para soltar', () => {
  it('vem dos dados (config.ultimatePack), o mesmo número que o combate usa, e não 1 como as outras', () => {
    // Arrange
    const g = hero();

    // Act
    const ults = buildState(g, []).tree!.skills.filter((s) => s.kind === 'ultimate');

    // Assert
    expect(DATA.config.ultimatePack).toBeGreaterThan(1);
    expect(ults.length).toBeGreaterThan(0);
    for (const s of ults) expect(s.use.minEnemies).toBe(DATA.config.ultimatePack);
  });
});
