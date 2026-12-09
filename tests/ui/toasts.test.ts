import { afterEach, describe, expect, it } from 'vitest';
import { pushToasts, toastList } from '../../src/ui/toasts';

afterEach(() => { toastList.value = []; });

describe('pushToasts', () => {
  it('deve trocar o aviso do mesmo tipo em vez de empilhar (três níveis seguidos viram só "Nível 4!")', () => {
    // Arrange
    const levelUp = (id: number, level: number) => ({ id, key: 'toast.levelUp', kind: 'good' as const, params: { level } });

    // Act
    pushToasts([levelUp(1, 2)]);
    pushToasts([levelUp(2, 3), levelUp(3, 4)]);

    // Assert
    expect(toastList.value.map((x) => x.params?.level)).toEqual([4]);
  });

  it('deve manter avisos de tipos diferentes', () => {
    // Act
    pushToasts([{ id: 1, key: 'toast.levelUp', kind: 'good', params: { level: 2 } }, { id: 2, key: 'toast.invFull', kind: 'warn' }]);

    // Assert
    expect(toastList.value.map((x) => x.key)).toEqual(['toast.levelUp', 'toast.invFull']);
  });

  it('não deve mostrar mais de 4 avisos ao mesmo tempo', () => {
    // Act
    pushToasts(Array.from({ length: 7 }, (_, i) => ({ id: i, key: `toast.k${i}`, kind: 'info' as const })));

    // Assert
    expect(toastList.value.length).toBe(4);
  });
});
