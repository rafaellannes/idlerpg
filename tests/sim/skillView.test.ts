import { describe, expect, it } from 'vitest';
import { buildState } from '../../src/sim/snapshot';
import { makeGame } from './helpers';

describe('tree.skills (o que a janela de Skills mostra)', () => {
  it('traz cada skill com os marcos, quais já valem e a escolha (sem escolha, a primeira)', () => {
    // Arrange
    const g = makeGame();
    g.char!.tree.cleave = 4;

    // Act
    const cleave = buildState(g, []).tree!.skills.find((s) => s.id === 'cleave')!;

    // Assert
    expect(cleave.milestones.map((m) => [m.at, m.reached])).toEqual([[2, true], [4, true], [5, false], [6, false], [8, false], [10, false]]);
    const four = cleave.milestones.find((m) => m.at === 4)!;
    expect(four.options!.map((o) => [o.id, o.chosen])).toEqual([['cleave_wide', true], ['cleave_bleed', false]]);
    expect(four.options![0]!.params).toEqual({ targets: 2 });
  });

  it('mostra as Insígnias guardadas que cabem na skill, com o ganho de DPS de encaixar', () => {
    // Arrange
    const g = makeGame();
    g.eco.grant('ins:brutality', 1, 'teste');

    // Act
    const cleave = buildState(g, []).tree!.skills.find((s) => s.id === 'cleave')!;

    // Assert
    const b = cleave.insigniaOptions.find((o) => o.id === 'brutality')!;
    expect(b.gain.single).toBeGreaterThan(0.1);
    expect(b.params.more_phys).toBeCloseTo(0.3);
  });

  it('diz em que vaga a skill está e se dá para subir o rank', () => {
    // Arrange
    const g = makeGame();
    g.char!.skillPoints = 1;
    g.char!.level = 4; // teto de rank 2: as principais (rank 1 grátis) podem subir

    // Act
    const skills = buildState(g, []).tree!.skills;

    // Assert
    expect(skills.find((s) => s.id === 'cleave')!.slot).toBe(0);
    expect(skills.find((s) => s.id === 'heavy')!.slot).toBeNull();
    expect(skills.find((s) => s.id === 'heavy')!.canRankUp).toBe(true);
  });

  it('skill de vaga fechada diz quando a vaga abre, com o número dos dados', () => {
    // Arrange
    const g = makeGame();

    // Act
    const ww = buildState(g, []).tree!.skills.find((s) => s.id === 'whirlwind')!;

    // Assert
    expect(ww.canRankUp).toBe(false);
    expect(ww.err).toBe('skills.opens.level');
    expect(ww.errParams).toEqual({ n: 2 });
  });
});
