import { describe, expect, it } from 'vitest';
import { PRESETS } from '../../src/sim/bot';
import { simulate } from '../../src/sim/headless';

/**
 * Teste rápido do simulador (2 h de jogo por preset). As metas completas rodam em `npm run balance`.
 * Falha se algum preset ficar fora de faixas largas de ritmo.
 */
describe('balanceamento (simulador sem tela)', () => {
  for (const p of PRESETS) {
    it(`${p.id}: ritmo dentro das faixas em 2 h`, () => {
      const r = simulate(p.id, 2, 1);
      expect(r.level).toBeGreaterThanOrEqual(12);
      expect(r.level).toBeLessThanOrEqual(30);
      expect(r.cleared.length).toBeGreaterThanOrEqual(2); // ritmo do design desde 2026-12-10: 2 h vencem o Pátio e o Salão
      expect(r.killsPerHour).toBeGreaterThan(1000); // combate mais lento desde 2026-12-10 (metas do design)
      expect(r.killsPerHour).toBeLessThan(7000);
      expect(r.deathsPerHour).toBeLessThan(6);
      expect(r.avgMapSeconds).toBeGreaterThan(30);
      expect(r.avgMapSeconds).toBeLessThan(300);
      // abates por minuto no mapa: só os mapas concluídos, então nunca passa do total de abates
      const mapMinutes = (r.maps * r.avgMapSeconds) / 60;
      expect(r.killsPerMapMinute).toBeGreaterThan(0);
      expect(r.killsPerMapMinute * mapMinutes).toBeLessThanOrEqual(r.kills + 1e-6);
    });
  }
});
