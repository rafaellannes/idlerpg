import { afterEach, describe, expect, it } from 'vitest';
import { SimClient } from '../../src/bridge/client';

/**
 * Avanço manual do modo de teste (`window.__TEST__.advance`, achado da partida de 35 min da F10): o resumo "Último mapa"
 * não sumia na "pausa" de 8 s porque o avanço só postava a mensagem e voltava. O laço do script enfileirava ~1500
 * avanços e o worker seguia fechando um mapa por segundo durante a pausa; cada resumo novo reiniciava os 5 s do cartão.
 * O avanço tem de terminar só quando o worker já andou e mandou o quadro e o estado: depois dele, o jogo fica parado.
 */

let client: SimClient | null = null;
afterEach(() => { (client as unknown as { worker: Worker } | null)?.worker.terminate(); client = null; });

describe('avanço do modo de teste', () => {
  it('a promessa do avanço só resolve com o worker parado: depois dela, nada muda sozinho', async () => {
    // Arrange: o mesmo cliente do jogo, no modo de teste (tempo congelado), com um herói
    client = new SimClient(true, 12345);
    const c = client;
    await until(() => c.ready.value && c.state.value !== null);
    await c.send({ type: 'createChar', name: 'Brasa', skipCampaign: false });
    const start = c.state.value!.tick;

    // Act: 200 avanços de 30 ticks em fila, como o laço do script, e uma pausa depois do último
    await Promise.all(Array.from({ length: 200 }, () => c.advance(30)));
    const after = { tick: c.state.value!.tick, frame: c.hud.value?.tick ?? -1 };
    await new Promise((r) => setTimeout(r, 1500));
    const paused = { tick: c.state.value!.tick, frame: c.hud.value?.tick ?? -1 };

    // Assert: os 6000 ticks já tinham andado quando a promessa resolveu, e a pausa não andou nenhum
    expect(after.tick - start).toBe(6000);
    expect(paused).toEqual(after);
  });
});

async function until(ok: () => boolean, ms = 20000): Promise<void> {
  const end = performance.now() + ms;
  while (!ok()) {
    if (performance.now() > end) throw new Error('o worker não ficou pronto a tempo');
    await new Promise((r) => setTimeout(r, 30));
  }
}
