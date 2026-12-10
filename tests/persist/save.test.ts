import { describe, expect, it } from 'vitest';
import { backupToKeep, pickLoad, restorable, unsafeToOverwrite } from '../../src/persist/save';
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

  it('não deve deixar uma cópia ilegível em current virar o backup, mesmo com trustCurrent (reauditoria, R4)', () => {
    // Arrange: algo de fora (outra versão aberta sem a trava, o disco) trocou o current com o jogo aberto
    const unreadable = { version: 999, savedAt: 5, state: { lixo: true } };

    // Act + Assert
    expect(backupToKeep(unreadable, true)).toBeNull();
    expect(backupToKeep(unreadable, true, 7)).toBeNull();
  });

  it('deve pular a validação (zod no save inteiro) só na cópia que o próprio jogo gravou, pelo savedAt', () => {
    // Arrange: a última gravação do jogo nesta sessão (o conteúdo não é conferido, por isso o estado de mentira)
    const own = { version: 2, savedAt: 123, state: { escrito: 'nesta sessão' } };

    // Act + Assert
    expect(backupToKeep(own, true, 123)).toBe(own);
    expect(backupToKeep(own, false, 123)).toBeNull();
  });

  it('deve continuar guardando como backup uma cópia válida que não foi o jogo que gravou', () => {
    // Arrange
    const prev = JSON.parse(JSON.stringify(makeSaveFile(makeGame(4).s, 5)));

    // Act + Assert
    expect(backupToKeep(prev, true, 7)).toBe(prev);
  });
});

describe('pickLoad (qual cópia abrir, auditoria P8.1)', () => {
  it('as duas cópias ilegíveis: nada abre e as duas vão para a lista de ilegíveis (para a quarentena)', () => {
    // Arrange
    const future = { ...JSON.parse(JSON.stringify(makeSaveFile(makeGame(4).s, 1))), version: 999 };

    // Act
    const r = pickLoad(future, future);

    // Assert
    expect(r.file).toBeNull();
    expect(r.unreadable.map((u) => u.key)).toEqual(['current', 'backup']);
    expect(r.error).toMatch(/versão futura/);
  });

  it('atual ilegível e backup bom: abre o backup e o atual vai para a quarentena', () => {
    // Arrange
    const good = JSON.parse(JSON.stringify(makeSaveFile(makeGame(4).s, 1)));

    // Act
    const r = pickLoad({ version: 5, state: { lixo: true } }, good);

    // Assert
    expect(r.source).toBe('backup');
    expect(r.file).not.toBeNull();
    expect(r.unreadable.map((u) => u.key)).toEqual(['current']);
  });

  it('sem save nenhum: jogo novo, sem nada na quarentena', () => {
    // Act
    const r = pickLoad(undefined, undefined);

    // Assert
    expect(r).toMatchObject({ file: null, source: 'none', unreadable: [] });
  });
});

describe('unsafeToOverwrite (nunca gravar por cima de uma cópia ilegível sem guardá-la)', () => {
  it('cópia de versão futura não pode ser sobrescrita sem ir antes para a quarentena', () => {
    // Arrange
    const future = { ...JSON.parse(JSON.stringify(makeSaveFile(makeGame(4).s, 1))), version: 999 };

    // Act + Assert
    expect(unsafeToOverwrite(future)).toBe(true);
  });

  it('cópia válida ou vazia pode ser sobrescrita', () => {
    // Arrange
    const good = JSON.parse(JSON.stringify(makeSaveFile(makeGame(4).s, 1)));

    // Act + Assert
    expect(unsafeToOverwrite(good)).toBe(false);
    expect(unsafeToOverwrite(undefined)).toBe(false);
  });
});

describe('restorable (cópias da quarentena que este jogo consegue abrir)', () => {
  it('lista só as que abrem, da mais nova para a mais velha, com nome e nível do herói', () => {
    // Arrange
    const g = makeGame(4);
    g.char!.level = 23;
    const good = JSON.parse(JSON.stringify(makeSaveFile(g.s, 1000)));
    const entries = [
      { key: 'quarentena-100-current', raw: good },
      { key: 'quarentena-200-backup', raw: { version: 999, state: {} } },
      { key: 'quarentena-300-current', raw: good },
    ];

    // Act
    const list = restorable(entries);

    // Assert
    expect(list.map((r) => r.key)).toEqual(['quarentena-300-current', 'quarentena-100-current']);
    expect(list[0]).toMatchObject({ name: 'Teste', level: 23 });
  });
});
