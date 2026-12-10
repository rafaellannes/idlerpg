// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { SaveNotice } from '../../src/bridge/client';
import type { CommandResult } from '../../src/bridge/protocol';
import { setLang } from '../../src/i18n';
import { SaveNoticeCard } from '../../src/ui/hud';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';

afterEach(() => cleanup());

describe('SaveNoticeCard (save que não abre, auditoria P8.1)', () => {
  it('avisa que o save não abriu e foi guardado, com o botão para baixar a cópia', () => {
    // Arrange
    const notice = signal<SaveNotice | null>({ kind: 'unreadable', detail: 'current: save de versão futura (999)', text: '[]' });

    // Act
    renderCard(notice);

    // Assert
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    expect(screen.getByText(/guardado/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Baixar cópia do save' })).toBeTruthy();
  });

  it('"Entendi" fecha o aviso', () => {
    // Arrange
    const notice = signal<SaveNotice | null>({ kind: 'backupUsed', detail: 'current: corrompido', text: '[]' });
    renderCard(notice);

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Entendi' }));

    // Assert
    expect(notice.value).toBeNull();
  });
});

describe('SaveNoticeCard: cópia guardada que dá para abrir', () => {
  it('lista o herói da cópia e "Restaurar" pede a restauração dessa cópia', () => {
    // Arrange
    const notice = signal<SaveNotice | null>({ kind: 'restorable', detail: '', text: '', copies: [{ key: 'quarentena-9-current', savedAt: 0, name: 'Original', level: 23 }] });
    const calls: string[] = [];
    renderCard(notice, { restoreSave: (k) => calls.push(`restaurar ${k}`) });

    // Act
    fireEvent.click(screen.getByRole('button', { name: /Restaurar Original/ }));

    // Assert
    expect(screen.queryByText(/nível 23/)).toBeNull(); // o aviso fecha depois de escolher
    expect(calls).toEqual(['restaurar quarentena-9-current']);
  });

  it('"Manter guardado" para de oferecer e fecha', () => {
    // Arrange
    const notice = signal<SaveNotice | null>({ kind: 'restorable', detail: '', text: '', copies: [{ key: 'quarentena-9-current', savedAt: 0, name: 'Original', level: 23 }] });
    const calls: string[] = [];
    renderCard(notice, { archiveSaves: (k) => calls.push(`arquivar ${k.join()}`) });

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Manter guardado' }));

    // Assert
    expect(calls).toEqual(['arquivar quarentena-9-current']);
    expect(notice.value).toBeNull();
  });
});

// Helpers

function renderCard(saveNotice: GameClient['saveNotice'], extra: Pick<GameClient, 'restoreSave' | 'archiveSaves'> = {}) {
  setLang('pt-BR');
  const client: GameClient = {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), saveNotice, lastRoom: null,
    send: (): Promise<CommandResult> => Promise.resolve({ ok: true }),
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
    ...extra,
  };
  return render(<RuntimeProvider value={{ client, sfx: null }}><SaveNoticeCard /></RuntimeProvider>);
}
