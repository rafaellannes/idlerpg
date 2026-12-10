import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import type { Game } from '../../src/sim/game';
import { makeGame } from './helpers';

const GIFT = DATA.onboarding.insigniaGift!.insignia;

describe('Presente da 1ª vitória no Salão: Insígnia de cadeia', () => {
  it('deve vir encaixada sozinha na skill principal, com um aviso só', () => {
    // Arrange
    const g = makeGame(5);

    // Act
    const toasts = playUntilSalao(g);

    // Assert
    const main = g.char!.loadout[0]!;
    expect(g.char!.insignias[main]).toContain(GIFT);
    expect(g.eco.balance(`ins:${GIFT}`)).toBe(0);
    expect(toasts.filter((k) => k === 'toast.gotChainGift')).toHaveLength(1);
  });

  it('com as duas vagas da skill principal ocupadas, fica guardada (não troca o que o jogador pôs)', () => {
    // Arrange
    const g = makeGame(5);
    const main = g.char!.loadout[0]!;
    g.char!.insignias[main] = ['brutality', 'wide'];

    // Act
    playUntilSalao(g);

    // Assert
    expect(g.char!.insignias[main]).toEqual(['brutality', 'wide']);
    expect(g.eco.balance(`ins:${GIFT}`)).toBe(1);
  });

  it('o jogador pode tirar depois: volta para o estoque', () => {
    // Arrange
    const g = makeGame(5);
    playUntilSalao(g);
    const main = g.char!.loadout[0]!;
    const idx = g.char!.insignias[main]!.indexOf(GIFT);

    // Act
    const r = g.apply({ type: 'setInsignia', skillId: main, index: idx, insigniaId: null });

    // Assert
    expect(r.ok).toBe(true);
    expect(g.eco.balance(`ins:${GIFT}`)).toBe(1);
  });
});

// Helpers

/** Joga até a 1ª vitória no Salão (zona com presente) e devolve as chaves dos avisos que apareceram. */
function playUntilSalao(g: Game): string[] {
  const keys: string[] = [];
  let seen = 0;
  for (let t = 0; t < 40 * 60 * DATA.config.tickRate && !g.char!.progress.cleared.includes('z2'); t++) {
    g.tick();
    for (const ts of g.toasts) if (ts.id > seen) { seen = ts.id; keys.push(ts.key); }
  }
  if (!g.char!.progress.cleared.includes('z2')) throw new Error('não venceu o Salão em 40 min');
  return keys;
}
