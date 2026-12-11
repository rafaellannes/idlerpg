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
  for (const m of source.matchAll(/(\w+): \{ data: \w+, url: (\w+), scale: [\d.]+ \}/g)) monster.set(m[1]!, fileOf.get(m[2]!)!);
  const order = [...(source.match(/ZONE_ORDER[^=]*= \[([^\]]*)\]/)?.[1] ?? '').matchAll(/'(\w+)'/g)].map((m) => m[1]!);
  const zones = new Map<string, string[]>();
  for (const m of source.matchAll(/(\w+): \{ palette: '(\w+)', monsters: \[([^\]]*)\] \}/g)) {
    const kinds = [...m[3]!.matchAll(/'(\w+)'/g)].map((k) => k[1]!);
    zones.set(m[1]!, [kit.get(m[2]!), ...kinds.map((k) => monster.get(k))].filter((f): f is string => !!f));
  }
  const seen = new Set<string>();
  const packs: Record<string, string[]> = {};
  // Zonas fora da campanha (o Covil da Ruptura) vêm depois: a arte delas carrega quando a primeira sala aparece.
  for (const zone of [...order, ...[...zones.keys()].filter((z) => !order.includes(z))]) {
    const files = zones.get(zone);
    if (!files) continue;
    packs[zone] = files.filter((f) => !seen.has(f));
    for (const f of files) seen.add(f);
  }
  return packs;
}

/** Parte do build a que um arquivo de dist/ pertence (o Vite acrescenta "-<hash>" ao nome). */
export function partOf(file: string, packs: Record<string, string[]>): string {
  const name = file.split(/[\\/]/).at(-1)!;
  const ext = name.slice(name.lastIndexOf('.') + 1);
  const base = name.slice(0, name.lastIndexOf('.')).replace(/-[\w-]{8}$/, '');
  if (['js', 'css', 'html', 'webmanifest', 'svg'].includes(ext)) return 'código';
  if (ext === 'woff2') return 'fontes';
  if (ext !== 'png') return 'outros';
  // Cena da abertura (src/assets/abertura): a primeira tela de quem abre o jogo; entra no download inicial, mas em linha
  // própria para o relatório mostrar quanto ela pesa.
  if (base.startsWith('abertura-')) return 'abertura';
  for (const [zone, files] of Object.entries(packs)) if (files.includes(base)) return `zona ${zone}`;
  return 'arte inicial';
}

/** Largura e altura lidas do cabeçalho IHDR; null se não for PNG. */
export function pngSize(buf: Uint8Array): { w: number; h: number } | null {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buf.length < 24 || sig.some((b, i) => buf[i] !== b)) return null;
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  return { w: dv.getUint32(16), h: dv.getUint32(20) };
}
