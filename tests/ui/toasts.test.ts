import { afterEach, describe, expect, it } from 'vitest';
import { chronicle } from '../../src/ui/chronicle';
import { pushToasts, releaseHeldToasts, toastList } from '../../src/ui/toasts';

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

describe('pushToasts com a abertura na tela (F8: o mundo segue rodando atrás dela)', () => {
  afterEach(() => releaseHeldToasts());

  it('a dica espera a abertura fechar: não aparece atrás dela, vai para a Crônica e aparece quando o jogo entra', () => {
    // Arrange
    pushToasts([{ id: 1, key: 'tip.start', kind: 'tip' }], 0, true);
    const during = toastList.value.map((x) => x.key);

    // Act
    releaseHeldToasts();

    // Assert
    expect({ during, after: toastList.value.map((x) => x.key), chronicle: chronicle.value.map((e) => e.key) })
      .toEqual({ during: [], after: ['tip.start'], chronicle: ['tip.start'] });
  });

  it('o aviso comum que chega com a abertura na tela fica só na Crônica (e a Crônica não repete nada ao soltar)', () => {
    // Arrange
    pushToasts([info(1, 'toast.upgraded'), { id: 2, key: 'tip.death', kind: 'tip' }, { id: 3, key: 'tip.death', kind: 'tip' }], 0, true);

    // Act
    releaseHeldToasts();
    releaseHeldToasts();

    // Assert
    expect({ shown: toastList.value.map((x) => x.id), chronicle: chronicle.value.map((e) => e.key) })
      .toEqual({ shown: [3], chronicle: ['tip.death', 'tip.death', 'toast.upgraded'] }); // a Crônica lista do mais novo ao mais velho
  });
});
