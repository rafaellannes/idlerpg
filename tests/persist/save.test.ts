import { describe, expect, it } from 'vitest';
import { backupToKeep } from '../../src/persist/save';
import { makeSaveFile } from '../../src/persist/migrations';
import { makeGame } from '../sim/helpers';

describe('backupToKeep', () => {
  it('deve guardar como backup o save atual que é válido', () => {
    // Arrange
    const prev = JSON.parse(JSON.stringify(makeSaveFile(makeGame(4).s, 1)));

    // Act + Assert
    expect(backupToKeep(prev, false)).toBe(prev);
  });

  it('não deve deixar um save atual inválido sobrescrever o backup bom', () => {
    // Act + Assert
    expect(backupToKeep({ version: 2, state: { lixo: true } }, false)).toBeNull();
  });

  it('deve pular a validação (cara) quando o save atual foi escrito ou carregado nesta sessão', () => {
    // Arrange
    const prev = { version: 2, state: { escrito: 'nesta sessão' } };

    // Act + Assert
    expect(backupToKeep(prev, true)).toBe(prev);
  });
});
