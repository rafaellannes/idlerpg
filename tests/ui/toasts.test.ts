import { afterEach, describe, expect, it } from 'vitest';
import { chronicle } from '../../src/ui/chronicle';
import { pushToasts, toastList } from '../../src/ui/toasts';

afterEach(() => { toastList.value = []; chronicle.value = []; });

const info = (id: number, key = `toast.k${id}`) => ({ id, key, kind: 'info' as const });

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

  it('mostra no máximo 1 aviso: o mais novo (UI.md, "um aviso por vez")', () => {
    // Act
    pushToasts(Array.from({ length: 7 }, (_, i) => info(i)));

    // Assert
    expect(toastList.value.map((x) => x.key)).toEqual(['toast.k6']);
  });

  it('uma dica na tela só sai para outra dica: o aviso comum vai direto para a Crônica', () => {
    // Arrange
    pushToasts([{ id: 1, key: 'tip.start', kind: 'tip' }]);

    // Act
    pushToasts([info(2, 'toast.upgraded')]);

    // Assert
    expect(toastList.value.map((x) => x.key)).toEqual(['tip.start']);
    expect(chronicle.value.map((e) => e.key)).toContain('toast.upgraded');
  });

  it('todo aviso entra na Crônica, o mais novo em cima, com o tempo do mapa', () => {
    // Act
    pushToasts([info(1, 'toast.advance'), { id: 2, key: 'toast.unlock', kind: 'good', params: { tab: 'bench' } }], 75);

    // Assert
    expect(chronicle.value.map((e) => [e.key, e.at])).toEqual([['toast.unlock', 75], ['toast.advance', 75]]);
    expect(chronicle.value[0]?.params).toEqual({ tab: 'bench' });
  });

  it('a subida de nível não entra duas vezes na Crônica (o frame já registra o nível)', () => {
    // Act
    pushToasts([{ id: 1, key: 'toast.levelUp', kind: 'good', params: { level: 5 } }]);

    // Assert
    expect(chronicle.value).toEqual([]);
  });
});
