// Anima sprites pelo PixelLab (API v2 oficial, https://api.pixellab.ai/v2). Ver docs/arte.md, "Animação: PixelLab".
// Uso:
//   node scripts/art/pixellab.mjs balance
//   node scripts/art/pixellab.mjs animate --in art/raw/heroi.png --action "sword slash" --out art/raw/anim/ataque
//        [--frames 8 --canvas 128 --engine pixminimax|v3 --seed 7 --direction south-west --view "low top-down"
//         --subject "..." --pose "..."]
//   node scripts/art/pixellab.mjs character --in art/raw/heroi.png --desc "..." --out art/raw/pl/heroi [--dirs 8]
//   node scripts/art/pixellab.mjs anim-char --id <personagem> --out art/raw/pl/heroi --name ataque
//        --action "..." | --template walking  [--dirs south,east,north --frames 8 --mode pixminimax|v3|template]
//   node scripts/art/pixellab.mjs pull --id <personagem> --out art/raw/pl/heroi
//   node scripts/art/pixellab.mjs char-pro --desc "..." --out art/raw/pl/monstros/esqueleto [--size 128
//        --style <personagem> --seed 7 --view "low top-down"]   personagem do zero no estilo de outra (8 direções)
//   node scripts/art/pixellab.mjs room --theme "..." --out art/raw/pl/salas/patio [--doors w:0:2,e:6:2 --tile 64
//        --style <sala> --cells "#######/..."]   sala inteira + kit de construção (25 gerações com --tile 48/64)
//   node scripts/art/pixellab.mjs object --desc "..." --out art/raw/pl/obj/pilar.png [--w 64 --h 128
//        --view "high top-down" --seed 7]   objeto de mapa com fundo transparente
//   node scripts/art/pixellab.mjs tileset --lower "..." --upper "..." --out art/raw/pl/rocha [--tile 64 --trans 0
//        --style kit.png --seed 7]   conjunto de transição (16 peças de canto) no modo pro
//   node scripts/art/pixellab.mjs objects --list lista.json --dir art/raw/pl/obj [--par 3 --colors paleta.png]
//        vários objetos em fila (o Tier 1 aceita 8 trabalhos ao mesmo tempo; 429 espera e tenta de novo)
// Chave: variável PIXELLAB_TOKEN ou o arquivo pixellabtoken.json na raiz (fora do git). Nunca é impressa.
// Cada chamada gasta gerações da conta: conferir o saldo antes de lotes grandes.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { PNG } from 'pngjs';

const API = 'https://api.pixellab.ai/v2';

function token() {
  const env = process.env.PIXELLAB_TOKEN?.trim();
  if (env) return env;
  // A chave fica na raiz do projeto, qualquer que seja a pasta de onde o comando roda.
  const file = fileURLToPath(new URL('../../pixellabtoken.json', import.meta.url));
  if (existsSync(file)) return readFileSync(file, 'utf8').trim();
  throw new Error('sem chave: defina PIXELLAB_TOKEN ou crie pixellabtoken.json (fora do git)');
}

async function call(method, path, body) {
  let r;
  // 429: o plano aceita poucos trabalhos ao mesmo tempo; espera e tenta de novo em vez de falhar.
  for (let tries = 0; ; tries++) {
    r = await fetch(`${API}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status !== 429 || tries >= 40) break;
    await new Promise((res) => setTimeout(res, 15_000));
  }
  const text = await r.text();
  if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${text.slice(0, 600)}`);
  return JSON.parse(text);
}

function args(argv) {
  const out = {};
  for (let i = 3; i < argv.length; i += 2) {
    const k = argv[i]?.replace(/^--/, '');
    if (!k || argv[i + 1] === undefined) throw new Error(`argumento sem valor: ${argv[i]}`);
    out[k] = argv[i + 1];
  }
  return out;
}

// Centraliza o sprite numa tela transparente, com os pés perto da borda de baixo (espaço para o golpe).
function padded(path, size) {
  const src = PNG.sync.read(readFileSync(path));
  if (src.width > size || src.height > size) throw new Error(`sprite ${src.width}x${src.height} maior que a tela ${size}`);
  const dst = new PNG({ width: size, height: size });
  const ox = Math.floor((size - src.width) / 2);
  const oy = size - src.height - Math.max(2, Math.floor(size * 0.06));
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      const s = (y * src.width + x) * 4, d = ((y + oy) * size + x + ox) * 4;
      for (let c = 0; c < 4; c++) dst.data[d + c] = src.data[s + c];
    }
  }
  return PNG.sync.write(dst).toString('base64');
}

function decode(img) {
  const b64 = typeof img === 'string' ? img : img?.base64;
  if (!b64) throw new Error('quadro sem base64 na resposta');
  return PNG.sync.read(Buffer.from(b64.replace(/^data:image\/\w+;base64,/, ''), 'base64'));
}

function sheet(frames) {
  const w = frames[0].width, h = frames[0].height;
  const out = new PNG({ width: w * frames.length, height: h });
  frames.forEach((f, i) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const s = (y * f.width + x) * 4, d = (y * out.width + i * w + x) * 4;
        for (let c = 0; c < 4; c++) out.data[d + c] = f.data[s + c] ?? 0;
      }
    }
  });
  return PNG.sync.write(out);
}

async function waitJob(id) {
  const t0 = Date.now();
  for (;;) {
    const j = await call('GET', `/background-jobs/${id}`);
    if (j.status === 'completed') return j;
    if (j.status === 'failed') throw new Error(`job falhou: ${JSON.stringify(j.last_response).slice(0, 600)}`);
    if (Date.now() - t0 > 15 * 60_000) throw new Error('job passou de 15 min');
    await new Promise((r) => setTimeout(r, 4000));
  }
}

async function animate(o) {
  if (!o.in || !o.action || !o.out) throw new Error('use --in sprite.png --action "..." --out pasta');
  const engine = o.engine ?? 'pixminimax';
  const size = Number(o.canvas ?? 128);
  const first = { type: 'base64', base64: padded(o.in, size), format: 'png' };
  const body = { first_frame: first, frame_count: Number(o.frames ?? 8), seed: Number(o.seed ?? 0), no_background: true };
  // --loop 1: termina na pose inicial, para o clipe repetir sem emenda (ataque e parado no jogo idle)
  if (o.loop === '1') body.last_frame = first;
  if (engine === 'pixminimax') {
    Object.assign(body, { description: o.action });
    if (o.direction) body.direction = o.direction;
    if (o.view) body.view = o.view;
    if (o.subject) body.subject_description = o.subject;
    if (o.pose) body.initial_pose = o.pose;
  } else {
    Object.assign(body, { action: o.action });
  }
  const t0 = Date.now();
  const r = await call('POST', engine === 'pixminimax' ? '/animate-pixminimax' : '/animate-with-text-v3', body);
  const job = await waitJob(r.background_job_id);
  const imgs = job.last_response?.images ?? job.last_response?.frames;
  if (!Array.isArray(imgs) || imgs.length === 0) throw new Error(`resposta sem quadros: ${Object.keys(job.last_response ?? {})}`);
  const frames = imgs.map(decode);
  mkdirSync(o.out, { recursive: true });
  frames.forEach((f, i) => writeFileSync(`${o.out}/frame_${String(i).padStart(3, '0')}.png`, PNG.sync.write(f)));
  writeFileSync(`${o.out}/sheet.png`, sheet(frames));
  const bal = await call('GET', '/balance');
  console.log(`${o.out}: ${frames.length} quadros ${frames[0].width}x${frames[0].height}, ${Math.round((Date.now() - t0) / 1000)} s, saldo ${bal.subscription?.generations} gerações`);
}

async function fetchPng(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`download ${r.status}: ${url.slice(0, 80)}`);
  return PNG.sync.read(Buffer.from(await r.arrayBuffer()));
}

async function waitCharacter(id) {
  const t0 = Date.now();
  for (;;) {
    const c = await call('GET', `/characters/${id}`);
    if (c.status === 'completed') return c;
    if (c.status === 'failed') throw new Error(`personagem ${id} falhou`);
    if (Date.now() - t0 > 15 * 60_000) throw new Error('personagem passou de 15 min');
    await new Promise((r) => setTimeout(r, 5000));
  }
}

// Baixa direções e animações de uma personagem para <out>/rotacoes/<dir>.png e <out>/<anim>/<dir>/frame_NNN.png
async function pull(id, out) {
  const c = await waitCharacter(id);
  mkdirSync(`${out}/rotacoes`, { recursive: true });
  for (const [dir, url] of Object.entries(c.rotation_urls ?? {})) {
    if (url) writeFileSync(`${out}/rotacoes/${dir}.png`, PNG.sync.write(await fetchPng(url)));
  }
  for (const g of c.animations ?? []) {
    const name = (g.display_name || g.animation_type || g.animation_group_id).replace(/[^\w-]+/g, '-').toLowerCase();
    for (const d of g.directions ?? []) {
      const dir = `${out}/${name}/${d.direction}`;
      mkdirSync(dir, { recursive: true });
      const frames = [];
      for (const [i, url] of (d.frames ?? []).entries()) {
        const f = await fetchPng(url);
        frames.push(f);
        writeFileSync(`${dir}/frame_${String(i).padStart(3, '0')}.png`, PNG.sync.write(f));
      }
      if (frames.length) writeFileSync(`${dir}/sheet.png`, sheet(frames));
    }
  }
  writeFileSync(`${out}/personagem.json`, JSON.stringify({ id: c.id, name: c.name, size: c.size, view: c.view, directions: c.directions, animations: (c.animations ?? []).map((g) => ({ name: g.display_name || g.animation_type, group: g.animation_group_id, directions: (g.directions ?? []).map((d) => d.direction) })) }, null, 2));
  return c;
}

// Cria a personagem a partir de um sprite nosso (olhando para a câmera) e gera as direções.
async function character(o) {
  if (!o.in || !o.desc || !o.out) throw new Error('use --in sprite.png --desc "..." --out pasta [--name --dirs 8 --canvas 128 --seed]');
  const size = Number(o.canvas ?? 128);
  // --keep pasta/rotacoes --keepdirs east,west,...: direções já aprovadas, usadas como estão (só o resto é gerado)
  let direction_images;
  if (o.keep && o.keepdirs) {
    direction_images = Object.fromEntries(o.keepdirs.split(',').map((d) => [d, { type: 'base64', base64: readFileSync(`${o.keep}/${d}.png`).toString('base64'), format: 'png' }]));
  }
  const src = PNG.sync.read(readFileSync(o.in));
  const ref = src.width === size && src.height === size ? readFileSync(o.in).toString('base64') : padded(o.in, size);
  const r = await call('POST', '/create-character-v3', {
    description: o.desc, name: o.name ?? o.desc.slice(0, 50),
    reference_image: { type: 'base64', base64: ref, format: 'png' }, direction_images,
    n_directions: Number(o.dirs ?? 8), view: o.view ?? 'low top-down', template_id: 'mannequin',
    no_background: true, seed: o.seed ? Number(o.seed) : undefined,
  });
  console.log(`personagem ${r.character_id} criada, aguardando direções...`);
  await pull(r.character_id, o.out);
  const bal = await call('GET', '/balance');
  console.log(`${o.out}: direções salvas, saldo ${bal.subscription?.generations} gerações`);
}

// Anima uma personagem já criada, uma tarefa por direção.
async function animChar(o) {
  if (!o.id || !o.out || (!o.action && !o.template && !o.taction)) throw new Error('use --id ... --out pasta --action "..." | --template id | --taction walking [--dirs south,east --frames 8 --mode pixminimax --name ...]');
  const body = {
    character_id: o.id, directions: (o.dirs ?? 'south').split(','), animation_name: o.name,
    seed: o.seed ? Number(o.seed) : undefined, keep_first_frame: o.keep !== '0',
  };
  if (!o.taction) body.frame_count = Number(o.frames ?? 8); // modelos prontos têm a própria contagem
  if (o.template) Object.assign(body, { mode: o.mode ?? 'template', template_animation_id: o.template });
  // --taction: modelo do site (walking, running, idle breathing...) escrito por direção, no pixminimax ou v3
  else if (o.taction) Object.assign(body, { mode: o.mode ?? 'pixminimax', template_action: o.taction });
  else Object.assign(body, { mode: o.mode ?? 'pixminimax', action_description: o.action });
  if (o.group) body.animation_group_id = o.group;
  const t0 = Date.now();
  let r;
  if (o.loop === '1') {
    // Ciclo: cada direção termina na própria pose de rotação (a API só aceita quadro final com uma direção por vez).
    const c = await waitCharacter(o.id);
    const jobs = [];
    for (const dir of body.directions) {
      const url = c.rotation_urls?.[dir];
      if (!url) throw new Error(`sem rotação ${dir}`);
      const end = PNG.sync.write(await fetchPng(url)).toString('base64');
      const one = await call('POST', '/characters/animations', { ...body, directions: [dir], end_frame: { type: 'base64', base64: end, format: 'png' }, animation_group_id: body.animation_group_id });
      body.animation_group_id = one.animation_group_id;
      jobs.push(...(one.background_job_ids ?? []));
    }
    r = { directions: body.directions, animation_group_id: body.animation_group_id };
    for (const id of jobs) await waitJob(id);
  } else {
    r = await call('POST', '/characters/animations', body);
    for (const id of r.background_job_ids ?? []) await waitJob(id);
  }
  await pull(o.id, o.out);
  const bal = await call('GET', '/balance');
  console.log(`${o.name ?? o.action ?? o.template} [${r.directions}] grupo ${r.animation_group_id}: ${Math.round((Date.now() - t0) / 1000)} s, saldo ${bal.subscription?.generations} gerações`);
}

// Cria um estado (variação) da personagem com uma edição aplicada igual em todas as direções.
async function state(o) {
  if (!o.id || !o.edit || !o.out) throw new Error('use --id ... --edit "..." --out pasta [--name --seed]');
  const r = await call('POST', '/create-character-state', {
    character_id: o.id, edit_description: o.edit, state_name: o.name, no_background: true,
    use_color_palette_from_reference: true, seed: o.seed ? Number(o.seed) : undefined,
  });
  console.log(`estado ${r.character_id} na fila...`);
  await waitJob(r.background_job_id);
  await pull(r.character_id, o.out);
  const bal = await call('GET', '/balance');
  console.log(`${o.out}: estado ${r.character_id}, saldo ${bal.subscription?.generations} gerações`);
}

// Redesenha só a área branca da máscara (preto = preserva).
async function inpaint(o) {
  if (!o.in || !o.mask || !o.desc || !o.out) throw new Error('use --in img.png --mask mascara.png --desc "..." --out saida.png [--seed]');
  const b64 = (p) => {
    const png = PNG.sync.read(readFileSync(p));
    return { image: { type: 'base64', base64: readFileSync(p).toString('base64'), format: 'png' }, size: { width: png.width, height: png.height } };
  };
  const r = await call('POST', '/inpaint-v3', {
    description: o.desc, inpainting_image: b64(o.in), mask_image: b64(o.mask),
    seed: Number(o.seed ?? 0), no_background: o.nobg === '1', crop_to_mask: true,
  });
  const job = await waitJob(r.background_job_id);
  const imgs = job.last_response?.images ?? (job.last_response?.image ? [job.last_response.image] : []);
  if (!imgs.length) throw new Error(`inpaint sem imagem: ${Object.keys(job.last_response ?? {})}`);
  writeFileSync(o.out, PNG.sync.write(decode(imgs[0])));
  const bal = await call('GET', '/balance');
  console.log(`${o.out}: saldo ${bal.subscription?.generations} gerações`);
}

// Peça de interface (moldura, barra, botão) a partir de texto.
async function ui(o) {
  if (!o.desc || !o.out) throw new Error('use --desc "..." --out peca.png [--w 512 --h 192 --palette "..." --seed]');
  const r = await call('POST', '/generate-ui-v2', {
    description: o.desc, image_size: { width: Number(o.w ?? 512), height: Number(o.h ?? 512) },
    color_palette: o.palette, seed: o.seed ? Number(o.seed) : undefined, no_background: o.nobg !== '0',
  });
  const job = await waitJob(r.background_job_id);
  const imgs = job.last_response?.images ?? (job.last_response?.image ? [job.last_response.image] : []);
  if (!imgs.length) throw new Error(`ui sem imagem: ${Object.keys(job.last_response ?? {})}`);
  imgs.forEach((img, i) => writeFileSync(imgs.length > 1 ? o.out.replace(/\.png$/, `-${i + 1}.png`) : o.out, PNG.sync.write(decode(img))));
  const bal = await call('GET', '/balance');
  console.log(`${o.out}: ${imgs.length} imagem(ns), saldo ${bal.subscription?.generations} gerações`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function download(url, auth = false) {
  let r = await fetch(url, auth ? { headers: { Authorization: `Bearer ${token()}` } } : undefined);
  if ((r.status === 401 || r.status === 403) && !auth) r = await fetch(url, { headers: { Authorization: `Bearer ${token()}` } });
  if (!r.ok) throw new Error(`download ${r.status}: ${url.replace(/\?.*/, '').slice(0, 90)}`);
  return Buffer.from(await r.arrayBuffer());
}

// Personagem do zero pelo modo pro, no estilo de uma personagem existente (a heroína), com as 8 direções.
async function charPro(o) {
  if (!o.desc || !o.out) throw new Error('use --desc "..." --out pasta [--size 128 --style id --seed 7]');
  const size = Number(o.size ?? 128);
  const r = await call('POST', '/create-character-pro', {
    description: o.desc, image_size: { width: size, height: size }, method: 'create_with_style',
    view: o.view ?? 'low top-down', template_id: o.template ?? 'mannequin', style_character_id: o.style,
    style_description: o.styledesc, seed: o.seed ? Number(o.seed) : undefined, no_background: true,
  });
  const id = r.character_id ?? r.id;
  if (!id) throw new Error(`personagem sem id: ${JSON.stringify(r).slice(0, 300)}`);
  console.log(`personagem ${id} pedida`);
  for (const j of r.background_job_ids ?? (r.background_job_id ? [r.background_job_id] : [])) await waitJob(j);
  await pull(id, o.out);
  const bal = await call('GET', '/balance');
  console.log(`${o.out}: personagem ${id}, saldo ${bal.subscription?.generations} gerações`);
}

// Sala inteira (vista de cima, 7×6 células de 32 px) e o kit de construção dela (paredes, quinas, porta e piso
// em peças, também no --tile pedido). Grava <out>/sala.png, sala.json e o kit extraído em <out>/kit/.
async function room(o) {
  if (!o.theme || !o.out) throw new Error('use --theme "..." --out pasta [--doors w:0:2,e:6:2 --tile 64 --style id]');
  const doors = (o.doors ?? 'w:0:2,e:6:2').split(',').map((d) => {
    const [side, col, row] = d.split(':');
    return { side, col: Number(col), row: Number(row) };
  });
  const body = {
    theme: o.theme, doors, view: 'top-down', tile_size: Number(o.tile ?? 64), name: o.name,
    style_room_id: o.style, style_room_floor: o.stylefloor === '0' ? false : undefined,
    cells: o.cells ? o.cells.split('/') : undefined,
  };
  mkdirSync(o.out, { recursive: true });
  const r = await call('POST', '/create-room', body);
  const id = r.room_id ?? r.id;
  if (!id) throw new Error(`sala sem id: ${JSON.stringify(r).slice(0, 300)}`);
  writeFileSync(`${o.out}/pedido.json`, JSON.stringify({ id, body }, null, 2));
  console.log(`sala ${id} pedida; leva ~4 min`);
  const t0 = Date.now();
  let info;
  for (;;) {
    info = await call('GET', `/rooms/${id}`);
    if (info.status === 'completed') break;
    if (info.status === 'failed') throw new Error(`sala falhou: ${info.error}`);
    if (Date.now() - t0 > 20 * 60_000) throw new Error('sala passou de 20 min');
    process.stdout.write(`  ${info.stage ?? '...'} ${info.progress_percent ?? ''}%
`);
    await sleep(20_000);
  }
  writeFileSync(`${o.out}/sala.json`, JSON.stringify(info, null, 2));
  if (info.image_url) writeFileSync(`${o.out}/sala.png`, await download(info.image_url));
  if (info.building_kit) {
    let zip;
    for (let i = 0; i < 6 && !zip; i++) {
      try { zip = await download(`${API}/rooms/${id}/kit.zip`, true); } catch (e) { if (!String(e).includes('409')) throw e; await sleep(15_000); }
    }
    if (zip) {
      writeFileSync(`${o.out}/kit.zip`, zip);
      mkdirSync(`${o.out}/kit`, { recursive: true });
      execFileSync('tar', ['-xf', 'kit.zip', '-C', 'kit'], { cwd: o.out });
    }
  }
  const bal = await call('GET', '/balance');
  console.log(`${o.out}: sala ${info.picture_size?.width}x${info.picture_size?.height}, kit ${info.kit_tile_sizes}, saldo ${bal.subscription?.generations} gerações`);
}

// Objeto de mapa (pilar, entulho, runa...) com fundo transparente.
async function object(o) {
  if (!o.desc || !o.out) throw new Error('use --desc "..." --out obj.png [--w 64 --h 64 --view "high top-down" --seed 7]');
  const r = await call('POST', '/map-objects', {
    description: o.desc, image_size: { width: Number(o.w ?? 64), height: Number(o.h ?? 64) },
    view: o.view ?? 'high top-down', outline: o.outline ?? 'selective outline', shading: o.shading ?? 'detailed shading',
    detail: o.detail ?? 'high detail', seed: o.seed ? Number(o.seed) : undefined,
    color_image: o.colors ? { type: 'base64', base64: readFileSync(o.colors).toString('base64') } : undefined,
  });
  const t0 = Date.now();
  let info;
  for (;;) {
    try {
      info = await call('GET', `/map-objects/${r.object_id}`);
    } catch (e) {
      if (!String(e).includes(': 423 ')) throw e; // ainda gerando
      await sleep(8000);
      continue;
    }
    if (info.status === 'completed' && info.download_url) break;
    if (info.status === 'failed') throw new Error(`objeto falhou: ${JSON.stringify(info).slice(0, 300)}`);
    if (Date.now() - t0 > 10 * 60_000) throw new Error('objeto passou de 10 min');
    await sleep(5000);
  }
  mkdirSync(dirname(o.out), { recursive: true });
  writeFileSync(o.out, await download(info.download_url));
  console.log(`${o.out}: ${info.width}x${info.height}`);
}

// Conjunto de transição em cantos (Wang): grava cada peça em <out>/<id>.png e os padrões em <out>/tileset.json.
async function tileset(o) {
  if (!o.lower || !o.upper || !o.out) throw new Error('use --lower "..." --upper "..." --out pasta [--tile 64 --trans 0 --style img.png]');
  const size = Number(o.tile ?? 64);
  const body = {
    lower_description: o.lower, upper_description: o.upper, transition_description: o.transdesc ?? '',
    tile_size: { width: size, height: size }, mode: 'pro', view: o.view ?? 'high top-down',
    transition_size: Number(o.trans ?? 0), seed: o.seed ? Number(o.seed) : undefined,
    style_image: o.style ? { type: 'base64', base64: readFileSync(o.style).toString('base64'), format: 'png' } : undefined,
  };
  const r = await call('POST', '/create-tileset', body);
  const id = r.tileset_id ?? r.id ?? r.tileset?.id;
  if (!id) throw new Error(`tileset sem id: ${JSON.stringify(r).slice(0, 300)}`);
  console.log(`tileset ${id} pedido`);
  mkdirSync(o.out, { recursive: true });
  const t0 = Date.now();
  let info;
  for (;;) {
    try {
      info = await call('GET', `/tilesets/${id}`);
      if (info.tileset?.tiles?.length) break;
    } catch (e) {
      if (!String(e).includes(': 423 ')) throw e;
    }
    if (Date.now() - t0 > 15 * 60_000) throw new Error('tileset passou de 15 min');
    await sleep(10_000);
  }
  const meta = info.tileset.tiles.map((t) => {
    writeFileSync(`${o.out}/${t.id}.png`, PNG.sync.write(decode(t.image)));
    return { id: t.id, name: t.name, corners: t.corners, pattern_4x4: t.pattern_4x4 };
  });
  writeFileSync(`${o.out}/tileset.json`, JSON.stringify({ id, request: { ...body, style_image: undefined }, tiles: meta }, null, 2));
  const bal = await call('GET', '/balance');
  console.log(`${o.out}: ${meta.length} peças, saldo ${bal.subscription?.generations} gerações`);
}

// Lista: [{ "name": "pilar", "desc": "...", "w": 64, "h": 128, "view": "high top-down", "seed": 51 }, ...]
async function objects(o) {
  if (!o.list || !o.dir) throw new Error('use --list lista.json --dir pasta [--par 3 --colors paleta.png]');
  const list = JSON.parse(readFileSync(o.list, 'utf8'));
  const queue = list.filter((it) => o.force === '1' || !existsSync(`${o.dir}/${it.name}.png`));
  const worker = async () => {
    for (let it = queue.shift(); it; it = queue.shift()) {
      for (let tries = 0; ; tries++) {
        try {
          await object({ desc: it.desc, out: `${o.dir}/${it.name}.png`, w: it.w, h: it.h, view: it.view, seed: it.seed, colors: o.colors });
          break;
        } catch (e) {
          if (!String(e).includes('429') || tries > 30) { console.log(`${it.name}: ${String(e).slice(0, 200)}`); break; }
          await sleep(20_000);
        }
      }
    }
  };
  await Promise.all(Array.from({ length: Number(o.par ?? 3) }, worker));
  const bal = await call('GET', '/balance');
  console.log(`lote pronto; saldo ${bal.subscription?.generations} gerações`);
}

const cmd = process.argv[2];
if (cmd === 'balance') console.log(JSON.stringify(await call('GET', '/balance')));
else if (cmd === 'inpaint') await inpaint(args(process.argv));
else if (cmd === 'ui') await ui(args(process.argv));
else if (cmd === 'animate') await animate(args(process.argv));
else if (cmd === 'character') await character(args(process.argv));
else if (cmd === 'anim-char') await animChar(args(process.argv));
else if (cmd === 'state') await state(args(process.argv));
else if (cmd === 'char-pro') await charPro(args(process.argv));
else if (cmd === 'room') await room(args(process.argv));
else if (cmd === 'object') await object(args(process.argv));
else if (cmd === 'objects') await objects(args(process.argv));
else if (cmd === 'tileset') await tileset(args(process.argv));
else if (cmd === 'pull') { const o = args(process.argv); await pull(o.id, o.out); console.log('ok', o.out); }
else throw new Error('comandos: balance | animate | character | anim-char | state | pull');
