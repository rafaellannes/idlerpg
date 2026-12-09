// Captura de tela em tamanho real para revisar a UI pixel a pixel (o painel do navegador encolhe a imagem).
// Usa o Chromium do Playwright já instalado na máquina, pelo protocolo de depuração (sem dependência nova).
//
//   node scripts/art/shot.mjs --url "http://localhost:5174/?test=1" --w 1920 --h 1080 --out art/raw/shots/a.png \
//        [--js arquivo.js] [--clip x,y,w,h] [--zoom 2]
//
// --js: código rodado na página antes da captura (pode usar await). --zoom amplia o recorte sem suavizar.
// --seq N --step passo.js: depois do --js, roda o passo e captura N vezes (out-00.png, out-01.png...), para
// revisar animação (golpe, morte) avançando a simulação aos poucos.
// CHROME no ambiente troca o executável.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]]);
  return acc;
}, []));
const url = args.url ?? 'http://localhost:5174/?test=1';
const w = Number(args.w ?? 1920);
const h = Number(args.h ?? 1080);
const out = args.out ?? 'art/raw/shots/shot.png';
const zoom = Number(args.zoom ?? 1);
const chrome = process.env.CHROME
  ?? join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe');
const port = 9300 + Math.floor((process.pid % 600));
const profile = mkdtempSync(join(tmpdir(), 'oath-shot-'));

const proc = spawn(chrome, [
  '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, `--window-size=${w},${h}`,
  '--hide-scrollbars', '--mute-audio', '--no-first-run', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function target() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* ainda subindo */ }
    await sleep(200);
  }
  throw new Error('Chromium não respondeu');
}

let ws;
let seq = 0;
const pending = new Map();
const waiters = [];
/** Erros e avisos do console da página, mostrados no fim (sem repetir). */
const problems = new Map();
function send(method, params = {}) {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}
function once(method) {
  return new Promise((resolve) => waiters.push({ method, resolve }));
}

try {
  ws = new WebSocket(await target());
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message)); else p.resolve(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      const text = `exceção: ${d.exception?.description ?? d.text}`.split(String.fromCharCode(10)).slice(0, 4).join(' | ');
      problems.set(text, (problems.get(text) ?? 0) + 1);
    } else if (msg.method === 'Runtime.consoleAPICalled' && (msg.params.type === 'error' || msg.params.type === 'warning')) {
      const text = `${msg.params.type}: ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`.slice(0, 300);
      problems.set(text, (problems.get(text) ?? 0) + 1);
    }
    if (msg.method) {
      for (let i = waiters.length - 1; i >= 0; i--) {
        if (waiters[i].method === msg.method) waiters.splice(i, 1)[0].resolve(msg.params);
      }
    }
  });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  const loaded = once('Page.loadEventFired');
  await send('Page.navigate', { url });
  await loaded;
  await sleep(1500);
  if (args.js) {
    const code = readFileSync(args.js, 'utf8');
    const r = await send('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`erro no --js: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
    if (r.result?.value !== undefined) console.log('js →', JSON.stringify(r.result.value));
  }
  const params = { format: 'png' };
  if (args.clip) {
    const [x, y, cw, ch] = args.clip.split(',').map(Number);
    params.clip = { x, y, width: cw, height: ch, scale: zoom };
  }
  mkdirSync(dirname(out), { recursive: true });
  if (args.seq) {
    const step = readFileSync(args.step, 'utf8');
    for (let i = 0; i < Number(args.seq); i++) {
      await send('Runtime.evaluate', { expression: `(async () => { ${step} })()`, awaitPromise: true });
      const s = await send('Page.captureScreenshot', params);
      writeFileSync(out.replace(/\.png$/, `-${String(i).padStart(2, '0')}.png`), Buffer.from(s.data, 'base64'));
    }
  }
  const shot = await send('Page.captureScreenshot', params);
  writeFileSync(out, Buffer.from(shot.data, 'base64'));
  console.log(`${out} (${w}×${h}${args.clip ? `, recorte ${args.clip} ×${zoom}` : ''})`);
  for (const [text, n] of problems) console.log(`  ${n}× ${text}`);
} finally {
  ws?.close();
  proc.kill();
  await sleep(300);
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* o Chromium pode segurar o perfil por um instante */ }
}
