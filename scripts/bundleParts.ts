/**
 * Separa o build por parte (código, fontes, arte inicial, pacote de cada zona) para o relatório do orçamento:
 * o total cresce a cada zona nova, então o relatório mostra o que cresceu e quanto pesa o download inicial.
 * Os pacotes vêm de src/render/zoneArt.ts, lido como texto (ele importa PNG pelo Vite, que o Node não carrega).
 */

/** Nome do arquivo de arte (sem extensão) de cada zona, na ordem da campanha; um atlas conta só na 1ª zona que o usa. */
export function packsFromZoneArt(source: string): Record<string, string[]> {
  const fileOf = new Map<string, string>();
  for (const m of source.matchAll(/import (\w+) from '\.\.\/assets\/(?:rooms|sprites)\/([\w-]+)\.png';/g)) fileOf.set(m[1]!, m[2]!);
  const kit = new Map<string, string>();
  for (const m of source.matchAll(/(\w+): \{ data: \w+ as RoomKitData, url: (\w+) \}/g)) kit.set(m[1]!, fileOf.get(m[2]!)!);
  const monster = new Map<string, string>();
  for (const m of source.matchAll(/(\w+): \{ data: [^,{}]+, url: (\w+), scale: [\d.]+ \}/g)) monster.set(m[1]!, fileOf.get(m[2]!)!);
  const order = [...(source.match(/ZONE_ORDER[^=]*= \[([^\]]*)\]/)?.[1] ?? '').matchAll(/'(\w+)'/g)].map((m) => m[1]!);
  const zones = new Map<string, string[]>();
  for (const m of source.matchAll(/(\w+): \{ palette: '(\w+)', monsters: \[([^\]]*)\] \}/g)) {
    const kinds = [...m[3]!.matchAll(/'(\w+)'/g)].map((k) => k[1]!);
    zones.set(m[1]!, [kit.get(m[2]!), ...kinds.map((k) => monster.get(k))].filter((f): f is string => !!f));
  }
  // Segundo plano (depois da primeira tela): o resto da primeira zona, os monstros de evento e o Mercador.
  const names = (text: string | undefined) => [...(text ?? '').matchAll(/'(\w+)'/g)].map((m) => m[1]!);
  const list = (name: string) => names(source.match(new RegExp(`${name}[^=]*= \\[([^\\]]*)\\]`))?.[1]);
  const alias = new Map([...source.matchAll(/(\w+): \{ of: '(\w+)'/g)].map((m) => [m[1]!, m[2]!]));
  const boot = new Set(list('BOOT_MONSTERS'));
  const firstKinds = names(source.match(new RegExp(`${order[0]}: \\{ palette: '\\w+', monsters: \\[([^\\]]*)\\]`))?.[1]);
  const npc = [...source.matchAll(/merchant: \{ data: [^,{}]+, url: (\w+) \}/g)].map((m) => fileOf.get(m[1]!)!);
  const background = [...firstKinds.filter((k) => !boot.has(k)), ...list('EVENT_MONSTERS')]
    .map((k) => monster.get(alias.get(k) ?? k)).concat(npc).filter((f): f is string => !!f);
  zones.set(order[0]!, (zones.get(order[0]!) ?? []).filter((f) => !background.includes(f)));
  zones.set('fundo', background);
  const seen = new Set<string>();
  const packs: Record<string, string[]> = {};
  // Zonas fora da campanha (o Covil da Ruptura) vêm depois: a arte delas carrega quando a primeira sala aparece.
  const sequence = [order[0]!, 'fundo', ...order.slice(1)];
  for (const zone of [...sequence, ...[...zones.keys()].filter((z) => !sequence.includes(z))]) {
    const files = zones.get(zone);
    if (!files) continue;
    packs[zone] = [...new Set(files.filter((f) => !seen.has(f)))];
    for (const f of files) seen.add(f);
  }
  return packs;
}

/** Parte do build a que um arquivo de dist/ pertence (o Vite acrescenta "-<hash>" ao nome). */
export function partOf(file: string, packs: Record<string, string[]>): string {
  // A página do roadmap (public/roadmap) é outra página, com cópias das fontes e da arte: o jogo nunca a baixa.
  if (/^roadmap[\\/]/.test(file)) return 'roadmap';
  const name = file.split(/[\\/]/).at(-1)!;
  const ext = name.slice(name.lastIndexOf('.') + 1);
  const base = name.slice(0, name.lastIndexOf('.')).replace(/-[\w-]{8}$/, '');
  const pack = Object.entries(packs).find(([, files]) => files.includes(base))?.[0];
  const part = pack === 'fundo' ? 'segundo plano' : pack ? `zona ${pack}` : null;
  // O JSON de atlas que vem sob demanda vira um .js com o nome do atlas: conta junto com a imagem.
  if (ext === 'js' && part) return part;
  // O jogo pede WebGL (arena.ts): os outros renderizadores do PixiJS só são buscados se ele falhar.
  if (ext === 'js' && /^(WebGPURenderer|CanvasRenderer)$/.test(base)) return 'sob demanda';
  if (['js', 'css', 'html', 'webmanifest', 'svg'].includes(ext)) return 'código';
  if (ext === 'woff2') return 'fontes';
  if (ext !== 'png') return 'outros';
  // Cena da abertura (src/assets/abertura): a primeira tela de quem abre o jogo; entra no download inicial, mas em linha
  // própria para o relatório mostrar quanto ela pesa.
  if (base.startsWith('abertura-')) return 'abertura';
  return part ?? 'arte inicial';
}

/** Largura e altura lidas do cabeçalho IHDR; null se não for PNG. */
export function pngSize(buf: Uint8Array): { w: number; h: number } | null {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buf.length < 24 || sig.some((b, i) => buf[i] !== b)) return null;
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  return { w: dv.getUint32(16), h: dv.getUint32(20) };
}
