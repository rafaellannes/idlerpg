/** Auditoria: a Ruptura aparece (com o aviso que manda ir à aba Ruptura) antes de a aba existir? npx tsx audit/sim/ruptura-cedo.ts */
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
for (const seed of [1, 2, 3, 12345]) {
  const g = new Game(newGameState(seed));
  g.apply({ type: 'createChar', name: 'R', skipCampaign: false });
  let found = false;
  for (let t = 0; t < 36000 && !found; t++) {
    g.tick();
    const hit = g.toasts.find((x) => x.key.includes('rupture') || x.key.includes('Rupture'));
    if (hit) {
      const tabs = buildState(g, []).tabs;
      console.log(`seed ${seed}: aviso "${hit.key}" aos ${(t / 600).toFixed(1)} min, zona ${g.char!.mapChoice.zone}, aba Ruptura no menu: ${tabs.includes('league') ? 'sim' : 'NÃO'}`);
      found = true;
    }
    if (g.toasts.length > 20) g.toasts.length = 0;
  }
  if (!found) console.log(`seed ${seed}: sem aviso de Ruptura em 1 h`);
}
