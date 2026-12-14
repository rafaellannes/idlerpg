/**
 * Roteiro das capturas do README: cada cena espera o momento no jogo de verdade, grava e guarda os quadros em
 * art/raw/readme/<cena>/ (depois: `codificar.ts` e `revisar.ts`).
 *
 *   npx tsx scripts/readme/cenas.ts preparar          → jogo novo no perfil: herói, laboratório, build e campanha
 *   npx tsx scripts/readme/cenas.ts horda chefe ...   → as cenas, na ordem pedida, numa sessão só
 *
 * Cenas: abertura, horda, chefe, drop, cadeia, nivel, reforja, equipamento, skills, talentos.
 */
import { join } from 'node:path';
import { monstersOnScreen, ROOM_CLIP, saveFrames, session, VIEW, type Cap, type CapEvent, type Shot } from './capturar';

/**
 * Quadros por segundo guardados: o screencast dá de 36 a 50 no pico, e 16 cabem no orçamento de ~3 MB por laço de 3 s
 * (os horários são espalhados antes, ver tempo.ts).
 */
const FPS = 16;

async function enter(cap: Cap): Promise<void> {
  const play = cap.page.locator('.ab-jogar');
  if (await play.count()) {
    await play.click();
    await cap.wait(5000);
  }
  await cap.page.mouse.move(5, 540);
  // as cenas da arena ficam no Círculo IX com Fervor 10: o X escurece a sala com névoa e cobre os bandos de escudos
  await cap.cmd({ type: 'setAutoMode', mode: 'repeat' });
  await cap.cmd({ type: 'setFervorAuto', on: false });
  await cap.cmd({ type: 'selectMap', zone: 'z1', circle: 9 });
  await cap.cmd({ type: 'setFervor', circle: 9, level: 10 });
  await cap.wait(4000);
}

/** Herói novo, laboratório (níveis, itens Primorosos, materiais), a build de Redemoinho e cadeia, e a campanha. */
async function preparar(cap: Cap): Promise<void> {
  await cap.page.locator('.abertura .campo input').fill('Ysolde');
  await cap.page.locator('.ab-jogar').click();
  await cap.wait(6000);
  await cap.cmd({ type: 'skipOnboarding' });
  for (let i = 0; i < 10; i++) await cap.cmd({ type: 'lab', what: 'levels' });
  for (let i = 0; i < 12; i++) await cap.cmd({ type: 'lab', what: 'item' });
  await cap.cmd({ type: 'equipUpgrades' });
  await cap.cmd({ type: 'lab', what: 'materials' });
  const want: Record<string, number> = { whirlwind: 10, cleave: 10, open_wounds: 5, gore: 4, corpse_burst: 1, short_fuse: 5, blast_wave: 1, cinder_bones: 5, chain_reaction: 1, vow_fuse: 1 };
  for (let pass = 0; pass < 12; pass++) {
    const st = await cap.state();
    let moved = 0;
    for (const [id, n] of Object.entries(want)) {
      const e = st.tree?.entries.find((x) => x.id === id);
      if (e && e.rank < n && (await cap.cmd({ type: 'allocNode', nodeId: id })).ok) moved++;
    }
    if (!moved) break;
  }
  await cap.advance(10000); // a campanha (Pátio e Salão) e as Insígnias que caem nela
  for (const [skillId, index, insigniaId] of [['cleave', 0, 'fuse'], ['cleave', 1, 'conv_fire'], ['whirlwind', 0, 'shatter'], ['whirlwind', 1, 'fuse']] as const) {
    await cap.cmd({ type: 'setInsignia', skillId, index, insigniaId, confirm: true });
  }
  await cap.cmd({ type: 'allocAttr', attr: 'str', n: 25 });
  await cap.cmd({ type: 'allocAttr', attr: 'vit', n: 25 });
  await cap.cmd({ type: 'equipUpgrades' });
  await cap.cmd({ type: 'selectMap', zone: 'z1', circle: 9 });
  await cap.cmd({ type: 'setFervor', circle: 9, level: 10 });
  await cap.advance(600);
  const st = await cap.state();
  console.log('preparado: nível', st.char?.level, 'Círculos', st.maps?.circlesUnlocked, 'mortes', st.char?.deaths);
}

/**
 * Espera o evento e guarda a sala inteira em volta dele (o recorte de 800×450 sai depois, à mão, com recortar.ts).
 * Uma tomada em que a sala troca logo depois do evento não serve: a ação some no meio do laço; tenta de novo.
 */
async function eventScene(cap: Cap, name: string, match: (e: CapEvent) => boolean, before: number, after: number, max: number, minAfter = 1800): Promise<boolean> {
  const t0 = Date.now();
  while (Date.now() - t0 < max) {
    const got = await cap.recordEvent(match, before, after, max - (Date.now() - t0), 1);
    if (!got) break;
    const { shots, ev } = got;
    const rooms = await cap.roomChanges();
    const start = Math.max(-Infinity, ...rooms.filter((r) => r <= ev.at));
    const end = Math.min(Infinity, ...rooms.filter((r) => r > ev.at));
    console.log(`${name}: ${JSON.stringify({ ...ev, at: undefined })}, sala: ${Math.round(ev.at - start)} ms antes e ${Math.round(end - ev.at)} ms depois`);
    if (end - ev.at < minAfter) {
      console.log(`${name}: a sala trocou logo depois do evento; de novo`);
      continue;
    }
    const inRoom = shots.filter((s) => s.t > start + 150 && s.t < end - 50);
    await saveFrames(cap.page, name, inRoom, ROOM_CLIP, FPS);
    return true;
  }
  console.log(`${name}: o evento não veio em ${max / 1000} s`);
  return false;
}

async function horda(cap: Cap): Promise<void> {
  // o pico: a heroína no meio do bando, com muitos monstros perto dela e a sala cheia
  const t0 = Date.now();
  let seen = { all: 0, near: 0 };
  while (Date.now() - t0 < 180000) {
    seen = await monstersOnScreen(cap.page);
    if (seen.near >= 25 && seen.all >= 80) break;
    await cap.wait(150);
  }
  console.log('horda: monstros na tela', seen.all, 'perto da heroína', seen.near);
  const start = Date.now();
  const shots: Shot[] = await cap.record(7000, 1);
  const changed = (await cap.roomChanges()).filter((r) => r > start);
  if (changed.length) console.log('horda: a sala trocou durante a gravação; guardo só até a troca');
  const end = changed.length ? Math.min(...changed) : Infinity;
  await saveFrames(cap.page, 'horda', shots.filter((s) => s.t < end - 50), ROOM_CLIP, FPS);
}

async function abertura(cap: Cap): Promise<void> {
  await cap.page.reload();
  // "Entrar direto": com um herói só o jogo abre na arena; a abertura vem por Opções → "Ir para a abertura"
  await cap.page.waitForSelector('.abertura .ab-cena, .arena-host');
  if (!(await cap.page.locator('.abertura').count())) {
    await cap.page.locator('nav.menu button[aria-label^="Opções"]').click();
    await cap.page.getByRole('button', { name: 'Ir para a abertura' }).click();
  }
  await cap.page.waitForSelector('.abertura .ab-cena');
  await cap.wait(2500);
  await cap.shot('abertura');
  const shots = await cap.record(5500, 1, 'png');
  await saveFrames(cap.page, 'abertura-cheia', shots, { x: 0, y: 0, w: 1920, h: 1080 }, FPS, 300, 5000);
}

async function reforja(cap: Cap): Promise<void> {
  // uma peça Primorosa da bolsa com Têmpera abaixo de 3: na equipada (Têmpera 5) a Reforja pede confirmação, e o modal
  // cobriria a revelação dos afixos
  const st = await cap.state();
  // a de maior nível de item (as do laboratório, nível 51), para os tiers altos e o brilho do T1 aparecerem; arma, se houver
  const free = st.inventory.filter((i) => i.rarity === 2 && i.temper < 3 && !i.locked).toSorted((a, b) => b.ilvl - a.ilvl);
  const top = free.filter((i) => i.ilvl === free[0]?.ilvl);
  const piece = top.find((i) => i.slot === 'weapon') ?? top[0];
  if (!piece) throw new Error('sem peça Primorosa com Têmpera abaixo de 3 na bolsa');
  await cap.cmd({ type: 'lab', what: 'materials' }); // os Martelos do laboratório foram gastos na campanha
  await cap.page.keyboard.press('b');
  await cap.wait(1200);
  await cap.cmd({ type: 'benchSelect', itemId: piece.id });
  await cap.wait(600);
  await cap.page.locator('.bc-ferr.f-reforge').click();
  await cap.wait(600);
  await cap.page.mouse.move(5, 540);
  await cap.shot('reforja-antes');
  const rec = cap.record(4200, 1, 'jpeg'); // JPEG q100: o dobro de quadros do PNG, e o texto da carta não perde nada
  await cap.wait(500);
  await cap.page.locator('.bc-previa').getByRole('button', { name: /Martelo de Reforja/ }).click();
  await cap.page.mouse.move(5, 540);
  const shots = await rec;
  // tela inteira; o recorte da janela sai depois com recortar.ts
  await saveFrames(cap.page, 'reforja-cheia', shots, { x: 0, y: 0, w: 1920, h: 1080 }, FPS);
  await cap.shot('reforja-depois');
  await cap.page.keyboard.press('Escape');
}

/** Janela parada, em 1440×900 como as outras telas do README (Mapas, Mercador); a arena volta a 1920×1080 depois. */
async function still(cap: Cap, name: string, key: string): Promise<void> {
  await cap.page.setViewportSize({ width: 1440, height: 900 });
  await cap.wait(1500);
  await cap.page.keyboard.press(key);
  await cap.wait(1500);
  await cap.page.mouse.move(5, 450);
  await cap.wait(300);
  await cap.shot(name);
  await cap.page.keyboard.press('Escape');
  await cap.page.setViewportSize(VIEW);
  await cap.wait(1500);
}

async function nivel(cap: Cap): Promise<void> {
  const st = await cap.state();
  const main = st.char?.id;
  const r = await cap.cmd({ type: 'createChar', name: 'Maren', skipCampaign: false });
  if (!r.ok) console.log('nivel: createChar', r.err);
  await cap.cmd({ type: 'skipOnboarding' });
  await cap.wait(4000);
  await eventScene(cap, 'nivel', (e) => e.t === 'level', 1200, 2600, 180000);
  if (main) await cap.cmd({ type: 'selectChar', id: main });
  await cap.wait(3000);
}

const scenes: Record<string, (cap: Cap) => Promise<unknown>> = {
  abertura,
  horda,
  chefe: (cap) => eventScene(cap, 'chefe', (e) => e.t === 'die' && e.tier === 3, 3000, 2600, 420000),
  // o Primoroso fora do fogo do Redemoinho (2,5 tiles ou mais) e perto o bastante (até 7) para a heroína caber no recorte.
  // Com a bolsa cheia, um Primoroso que não é melhoria é vendido na hora, sem efeito de drop (receiveItem), e ela enche em
  // uns 80 s (7 Primorosos no primeiro minuto e meio, nenhum nos 160 s seguintes): esvaziada a cada 20 s enquanto a cena
  // espera. Peça a peça, as mesmas que a venda em lote levaria: a venda em lote mostra um aviso no alto da sala (y 133 a
  // 177 em 1920×1080), que entraria na gravação.
  drop: async (cap) => {
    const empty = async () => {
      const bag = (await cap.state()).inventory.filter((i) => !i.locked && i.rarity < 3 && i.temper === 0);
      for (const it of bag) await cap.cmd({ type: 'sell', itemId: it.id });
    };
    await empty();
    const timer = setInterval(() => void empty().catch(() => undefined), 20000);
    try {
      return await eventScene(cap, 'drop', (e) => {
        const d = Math.hypot((e.x ?? 99) - (e.hx ?? 0), (e.y ?? 99) - (e.hy ?? 0));
        return e.t === 'drop' && e.r === 2 && d >= 2.5 && d <= 7;
      }, 1400, 3000, 600000);
    } finally {
      clearInterval(timer);
    }
  },
  cadeia: (cap) => eventScene(cap, 'cadeia', (e) => e.t === 'chain' && (e.n ?? 0) >= 4, 2000, 2600, 300000),
  nivel,
  reforja,
  equipamento: (cap) => still(cap, 'equipamento', 'i'),
  skills: (cap) => still(cap, 'skills', 't'),
  talentos: (cap) => still(cap, 'talentos', 'n'),
};

const asked = process.argv.slice(2);
if (asked[0] === 'preparar') {
  await session(true, preparar);
} else {
  for (const s of asked) if (!scenes[s]) throw new Error(`cena desconhecida: ${s} (${Object.keys(scenes).join(', ')})`);
  await session(false, async (cap) => {
    await enter(cap);
    for (const s of asked) {
      console.log(`— ${s}`);
      await scenes[s]!(cap);
    }
  });
}
console.log('quadros em', join('art', 'raw', 'readme'));
