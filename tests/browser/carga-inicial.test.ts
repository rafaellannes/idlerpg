import { loadTextures } from 'pixi.js';
import { afterEach, describe, expect, it } from 'vitest';
import { commands, page } from 'vitest/browser';
import { Arena } from '../../src/render/arena';

/**
 * Abertura (reauditoria de 12/12, N2): a arena aparece com o que a primeira sala usa (kit do Pátio, Esqueleto, Diabrete).
 * O chefe, os monstros de evento e o Mercador só entram minutos depois: baixam em segundo plano e não seguram a tela.
 */
const LATE = '**/{carcereiro,guarda,conjurador,cria,mercador}*.png*';
let arena: Arena | null = null;
let host: HTMLDivElement | null = null;

afterEach(async () => {
  await commands.releaseRequests(LATE);
  arena?.destroy(); arena = null;
  host?.remove(); host = null;
});

describe('carga inicial da arena', () => {
  it('abre sem esperar a arte do chefe, dos eventos e do Mercador', async () => {
    // Arrange: esses PNG ficam presos na rede; sem worker de imagem, para o pedido passar pela rota da página
    await page.viewport(1000, 600);
    loadTextures.config!.preferWorkers = false;
    host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:0;top:0;width:1000px;height:600px;background:#000';
    document.body.append(host);
    await commands.holdRequests(LATE);

    // Act
    const created = Arena.create(host, { reduceFx: () => false, damageNumbers: () => 'all', testMode: false }).then((a) => { arena = a; return 'abriu'; });
    const result = await Promise.race([created, new Promise<string>((r) => setTimeout(() => r('presa na arte que não é da abertura'), 15000))]);

    // Assert
    expect(result).toBe('abriu');
  });
});
