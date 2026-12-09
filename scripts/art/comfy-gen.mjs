// Gera imagens no ComfyUI local (FLUX.1 schnell, Apache-2.0) pela API HTTP.
// Uso:
//   node scripts/art/comfy-gen.mjs --prompt "..." --out art/raw/heroi.png [--w 1024 --h 1024 --seed 7 --count 1]
//   node scripts/art/comfy-gen.mjs --prompt "..." --init art/raw/heroi.png --denoise 0.6 --out art/raw/heroi-pose.png
// Precisa do ComfyUI rodando em http://127.0.0.1:8188 (ver docs/arte.md, "Geração local").
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, basename, extname } from 'node:path';

const HOST = process.env.COMFY_HOST ?? 'http://127.0.0.1:8188';
const MODELS = {
  unet: 'flux1-schnell-Q5_K_S.gguf',
  t5: 't5xxl_fp8_e4m3fn.safetensors',
  clip: 'clip_l.safetensors',
  vae: 'ae.safetensors',
};

function args(argv) {
  const out = {};
  for (let i = 2; i < argv.length; i += 2) {
    const k = argv[i]?.replace(/^--/, '');
    if (!k || argv[i + 1] === undefined) throw new Error(`argumento sem valor: ${argv[i]}`);
    out[k] = argv[i + 1];
  }
  if (!out.prompt || !out.out) throw new Error('use --prompt "..." --out arquivo.png');
  return {
    prompt: out.prompt,
    out: out.out,
    w: Number(out.w ?? 1024),
    h: Number(out.h ?? 1024),
    seed: Number(out.seed ?? Math.floor(Math.random() * 2 ** 31)),
    steps: Number(out.steps ?? 4),
    count: Number(out.count ?? 1),
    init: out.init,
    denoise: Number(out.denoise ?? 0.6),
  };
}

async function upload(path) {
  const form = new FormData();
  form.append('image', new Blob([readFileSync(path)], { type: 'image/png' }), basename(path));
  form.append('overwrite', 'true');
  const r = await fetch(`${HOST}/upload/image`, { method: 'POST', body: form });
  if (!r.ok) throw new Error(`upload falhou: ${r.status} ${await r.text()}`);
  return (await r.json()).name;
}

function workflow(o, seed, initName) {
  const g = {
    unet: { class_type: 'UnetLoaderGGUF', inputs: { unet_name: MODELS.unet } },
    clip: { class_type: 'DualCLIPLoader', inputs: { clip_name1: MODELS.t5, clip_name2: MODELS.clip, type: 'flux' } },
    vae: { class_type: 'VAELoader', inputs: { vae_name: MODELS.vae } },
    pos: { class_type: 'CLIPTextEncode', inputs: { text: o.prompt, clip: ['clip', 0] } },
    neg: { class_type: 'CLIPTextEncode', inputs: { text: '', clip: ['clip', 0] } },
    sample: {
      class_type: 'KSampler',
      inputs: { model: ['unet', 0], positive: ['pos', 0], negative: ['neg', 0], latent_image: ['latent', 0], seed, steps: o.steps, cfg: 1, sampler_name: 'euler', scheduler: 'simple', denoise: 1 },
    },
    decode: { class_type: 'VAEDecode', inputs: { samples: ['sample', 0], vae: ['vae', 0] } },
    save: { class_type: 'SaveImage', inputs: { images: ['decode', 0], filename_prefix: 'oathbrand' } },
  };
  if (initName) {
    g.load = { class_type: 'LoadImage', inputs: { image: initName } };
    g.latent = { class_type: 'VAEEncode', inputs: { pixels: ['load', 0], vae: ['vae', 0] } };
    g.sample.inputs.denoise = o.denoise;
  } else {
    g.latent = { class_type: 'EmptySD3LatentImage', inputs: { width: o.w, height: o.h, batch_size: 1 } };
  }
  return g;
}

async function run(o, seed, initName, out) {
  const t0 = Date.now();
  const r = await fetch(`${HOST}/prompt`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: workflow(o, seed, initName) }) });
  const body = await r.json();
  if (!r.ok || body.error) throw new Error(`ComfyUI recusou: ${JSON.stringify(body.error ?? body).slice(0, 600)}`);
  const id = body.prompt_id;
  for (;;) {
    await new Promise((res) => setTimeout(res, 1500));
    const h = await (await fetch(`${HOST}/history/${id}`)).json();
    const item = h[id];
    if (!item) continue;
    if (item.status?.status_str === 'error') throw new Error(`falhou: ${JSON.stringify(item.status.messages).slice(0, 800)}`);
    const img = item.outputs?.save?.images?.[0];
    if (!img) continue;
    const q = new URLSearchParams({ filename: img.filename, subfolder: img.subfolder, type: img.type });
    const data = Buffer.from(await (await fetch(`${HOST}/view?${q}`)).arrayBuffer());
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, data);
    console.log(`${out} (semente ${seed}, ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    return;
  }
}

const o = args(process.argv);
const initName = o.init ? await upload(o.init) : undefined;
for (let i = 0; i < o.count; i++) {
  const out = o.count > 1 ? o.out.replace(extname(o.out), `-${i + 1}${extname(o.out)}`) : o.out;
  await run(o, o.seed + i, initName, out);
}
