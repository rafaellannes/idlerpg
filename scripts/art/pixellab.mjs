// Anima sprites pelo PixelLab (API v2 oficial, https://api.pixellab.ai/v2). Ver docs/arte.md, "Animação: PixelLab".
// Uso:
//   node scripts/art/pixellab.mjs balance
//   node scripts/art/pixellab.mjs animate --in art/raw/heroi.png --action "sword slash" --out art/raw/anim/ataque
//        [--frames 8 --canvas 128 --engine pixminimax|v3 --seed 7 --direction south-west --view "low top-down"
//         --subject "..." --pose "..."]
// Chave: variável PIXELLAB_TOKEN ou o arquivo pixellabtoken.json na raiz (fora do git). Nunca é impressa.
// Cada chamada gasta gerações da conta: conferir o saldo antes de lotes grandes.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { PNG } from 'pngjs';

const API = 'https://api.pixellab.ai/v2';

function token() {
  const env = process.env.PIXELLAB_TOKEN?.trim();
  if (env) return env;
  if (existsSync('pixellabtoken.json')) return readFileSync('pixellabtoken.json', 'utf8').trim();
  throw new Error('sem chave: defina PIXELLAB_TOKEN ou crie pixellabtoken.json (fora do git)');
}

async function call(method, path, body) {
  const r = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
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

const cmd = process.argv[2];
if (cmd === 'balance') console.log(JSON.stringify(await call('GET', '/balance')));
else if (cmd === 'animate') await animate(args(process.argv));
else throw new Error('comandos: balance | animate');
