/**
 * Números de dano (sem PixiJS, testável). O teste jogando achou os números grandes demais (algarismo 3×5 ampliado
 * 5× = 35 px), cinzas (contorno no tom da própria cor) e amontoados. Agora:
 * - fonte 5×7 com contorno escuro (font.ts), cada pixel da fonte em número inteiro de pixels da tela;
 * - cor por elemento, crítico dourado-claro maior e com "!", dano recebido em vermelho;
 * - golpes seguidos no mesmo alvo e do mesmo tipo somam num número só.
 */

export type NumberKind = 'phys' | 'fire' | 'cold' | 'light' | 'crit' | 'taken' | 'heal' | 'info' | 'chain';

/**
 * Escala (pixels lógicos por pixel da fonte) para um pixel da fonte cair em N pixels inteiros da tela. No mínimo 2 px
 * de tela por pixel da fonte quando a resolução deixa (com 1 px, o número de 5×7 sumia no chão numa janela pequena).
 */
export function glyphScale(res: number, big: boolean): number {
  const base = Math.max(Math.min(2, Math.floor(res)), Math.round(res * 0.6), 1);
  const px = big ? base + 1 : base;
  return px / res;
}

/** `depth`: elo da cadeia (0 = golpe direto); um número somado fica com a cor do elo mais fundo. */
export interface NumberStyle { color: string; big: boolean; suffix: string; kind: NumberKind; depth: number }

const ELEMENT: Record<'phys' | 'fire' | 'cold' | 'light', string> = {
  phys: '#fff4e0', fire: '#ff9a4a', cold: '#8ae4ff', light: '#fff07a',
};

/** Contorno escuro de todo número (render/font.ts glyph7): a cor de cada número precisa contrastar com ele. */
export const NUMBER_OUTLINE = '#140a08';
/** Cores dos textos que não são golpe: cura, esquiva/bloqueio e subida de nível. */
export const INFO_COLORS = { heal: '#7cf08a', info: '#dcd6f0', level: '#ffd84a' } as const;

/**
 * Golpe em cadeia (um gatilho disparado por outro, frente de combate): o número esquenta a cada elo e para no 8º, o teto
 * do Voto Ruína em Cadeia. Do 1º ao 3º, o fogo (amarelo, laranja, vermelho; o vermelho escuro #b8361a da proposta ficava
 * sem contraste com o contorno); do 4º ao 8º, a chama passa do ponto: carmim, magenta, violeta e, no último, azul (a
 * chama mais quente). Um passo de matiz de ~25–40° por elo, para dois elos vizinhos nunca se confundirem, e todas com
 * contraste ≥ 4,5 contra o contorno (tests/render/numbers.test.ts).
 */
export const CHAIN_COLORS = ['#ffc04a', '#ff8a2a', '#ff5a3a', '#ff3a64', '#ff42b0', '#d84cff', '#a070ff', '#6a9cff'] as const;
const CHAIN = CHAIN_COLORS;
export function chainColor(depth: number): string | null {
  if (!(depth >= 1)) return null;
  return CHAIN[Math.min(CHAIN.length, Math.floor(depth)) - 1] ?? null;
}

/**
 * Cor e tamanho do número de um golpe (`who`: 'm' monstro atingido, 'h' heroína atingida; `depth`: elo da cadeia que
 * causou o golpe, 0 = golpe direto).
 */
export function numberStyle(dt: 'phys' | 'fire' | 'cold' | 'light', crit: boolean, who: 'm' | 'h', depth = 0): NumberStyle {
  if (who === 'h') return { color: '#ff5a4a', big: false, suffix: '', kind: 'taken', depth: 0 };
  // O crítico só soma com crítico (somado com golpe comum virava um número enorme).
  if (crit) return { color: '#ffd84a', big: true, suffix: '!', kind: 'crit', depth: 0 };
  const chain = chainColor(depth);
  if (chain) return { color: chain, big: false, suffix: '', kind: 'chain', depth: Math.floor(depth) };
  return { color: ELEMENT[dt], big: false, suffix: '', kind: dt, depth: 0 };
}

/** Contraste WCAG entre duas cores #rrggbb (1 a 21). */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1, 7), 16);
  const ch = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch((n >> 16) & 255) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
}

export interface RecentNumber { x: number; y: number; t: number; kind: NumberKind }

/** Janela e raio da soma: golpes no mesmo alvo dentro de 0,3 s viram um número só. */
export const MERGE_WINDOW = 0.3;
export const MERGE_RADIUS = 8;

/**
 * Grupo de soma: golpes de qualquer elemento e da cadeia no mesmo alvo viram um número só (skill game-feel: "um número
 * por alvo por tick" nas cadeias); o crítico só soma com crítico (somado com golpe comum virava um número enorme).
 */
export type NumberGroup = 'dmg' | 'crit' | 'taken' | 'heal' | 'info';
export function numberGroup(kind: NumberKind): NumberGroup {
  if (kind === 'crit' || kind === 'taken' || kind === 'heal' || kind === 'info') return kind;
  return 'dmg';
}

/** Índice do número recente (mesmo alvo, dentro da janela) que deve receber a soma, ou -1. */
export function findMerge(recent: readonly RecentNumber[], x: number, y: number, t: number, kind: NumberKind): number {
  const g = numberGroup(kind);
  for (let i = recent.length - 1; i >= 0; i--) {
    const r = recent[i]!;
    if (numberGroup(r.kind) !== g || t - r.t > MERGE_WINDOW) continue;
    if (Math.abs(r.x - x) <= MERGE_RADIUS && Math.abs(r.y - y) <= MERGE_RADIUS) return i;
  }
  return -1;
}

/** Aglomerado: com CROWD_MAX números vivos do mesmo grupo a até CROWD_RADIUS px, o próximo soma no mais perto. */
export const CROWD_RADIUS = 24;
export const CROWD_MAX = 2;

/**
 * Índice do número vivo (de qualquer idade) que deve receber a soma porque o lugar já está cheio, ou -1. Numa horda com
 * crítico alto, dez alvos vizinhos abriam dez números que subiam para o mesmo espaço (em cima da heroína).
 */
export function crowdMerge(live: readonly { x: number; y: number; kind: NumberKind }[], x: number, y: number, kind: NumberKind): number {
  const g = numberGroup(kind);
  let near = 0;
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < live.length; i++) {
    const r = live[i]!;
    if (numberGroup(r.kind) !== g) continue;
    const d = Math.hypot(r.x - x, r.y - y);
    if (d > CROWD_RADIUS) continue;
    near++;
    if (d < bestD) { bestD = d; best = i; }
  }
  return near >= CROWD_MAX ? best : -1;
}

/** Distância máxima para somar por falta de lugar. */
export const ROOM_RADIUS = 2 * CROWD_RADIUS;

/**
 * Sem lugar livre para nascer: índice do número do mesmo grupo mais perto que ainda está na idade de soma (HEAL_MERGE;
 * `born[i]` = quando ele nasceu), ou -1.
 */
export function roomMerge(born: readonly number[], recent: readonly RecentNumber[], x: number, y: number, t: number, kind: NumberKind): number {
  const g = numberGroup(kind);
  let best = -1;
  let bestD = ROOM_RADIUS;
  for (let i = 0; i < recent.length; i++) {
    const r = recent[i]!;
    if (numberGroup(r.kind) !== g || t - born[i]! > HEAL_MERGE) continue;
    const d = Math.hypot(r.x - x, r.y - y);
    if (d <= bestD) { bestD = d; best = i; }
  }
  return best;
}

/** Folga entre o lado do corpo da heroína e a borda do número afastado. */
export const HERO_SIDE = 14;

/** Quanto um número sobe ao longo da vida, em pixels lógicos. */
export const NUMBER_RISE = 10;
/** Altura da letra na folha (render/font.ts glyph7), com a linha da sombra, em pixels da fonte. */
const GLYPH_ROWS = 10;

/** Curas que chegam neste intervalo somam no número que já está subindo (duas lado a lado viravam um borrão). */
export const HEAL_MERGE = 0.4;

/**
 * Palavras ("BLQ", "ESQ") ficam à esquerda dela, na altura do dano: acima dele subiam até o contador de abates, e no
 * mesmo ponto o dano de outro golpe nascia em cima.
 */
export function wordBesideX(heroX: number, halfW: number): number {
  return heroX - HERO_SIDE - halfW - 6;
}

/**
 * Faixa que um texto ocupa ao longo da vida dele: da base (com a linha da sombra) até o topo da letra depois de subir.
 * `y` é o pivô de onde ele nasce (ou está).
 */
export function sweptBox(x: number, y: number, w: number, scale: number): NumberBox {
  return { x, y: y + scale, w, h: GLYPH_ROWS * scale + NUMBER_RISE };
}

/** A coluna do dano recebido, reservada mesmo sem número nela: o dano pode chegar depois da cura ou da palavra. */
export function heroColumn(heroX: number, takenY: number, scale: number): NumberBox {
  return sweptBox(heroX, takenY, 5 * 6 * scale + 2, scale);
}

/** A cura fica ao lado dela (à direita), fora da coluna do dano e das palavras; a folga cobre o sorteio de ±3 px. */
export function healBesideX(heroX: number, halfW: number): number {
  return heroX + HERO_SIDE + halfW + 6;
}

/**
 * x do número, afastado para o lado da heroína se ele nasceria em cima do corpo dela (`hx`, `hy` = pés dela). `halfW` é a
 * meia largura do número: um "65!" grande centrado logo ao lado ainda encostava nela.
 */
export function awayFromHero(x: number, y: number, hx: number, hy: number, halfW = 0): number {
  const dx = x - hx;
  if (!numberOverHero(dx, y - hy)) return x;
  return hx + (dx >= 0 ? 1 : -1) * (HERO_SIDE + halfW);
}

/** No máximo tantos números na tela; acima disso, só críticos e dano recebido aparecem (o Redemoinho atinge muitos). */
export const MAX_NUMBERS = 12;
/** "BLQ" e "ESQ" contam no limite e somem quando já há tantos números vivos (auditoria P3.1: empilhavam na heroína). */
export const INFO_MAX = 6;
/** Teto duro: nem crítico passa disso (200 monstros com o Redemoinho no rank 10 viravam sopa de números). */
export const HARD_MAX = 16;

/** Alfa de um número de golpe enquanto passa por cima do corpo da heroína (ela continua achável no pico). */
export const NUMBER_OVER_HERO_ALPHA = 0.4;

/**
 * O número (pivô embaixo, no meio do texto) está por cima do corpo da heroína? `dx`, `dy` = posição do número menos a
 * dos pés dela, em pixels lógicos; o corpo ocupa ~24 px de altura e ~12 de largura acima dos pés.
 */
export function numberOverHero(dx: number, dy: number): boolean {
  return Math.abs(dx) < 12 && dy > -28 && dy < 8;
}

/**
 * Pode aparecer mais um número com `live` números vivos? Dano recebido e cura sempre aparecem (somam no mesmo lugar,
 * então são poucos); texto de esquiva/bloqueio só até INFO_MAX; golpe comum até MAX_NUMBERS; crítico até HARD_MAX.
 */
export function numberAllowed(kind: NumberKind, big: boolean, live: number): boolean {
  if (kind === 'taken' || kind === 'heal') return true;
  if (kind === 'info') return live < INFO_MAX;
  return live < (big ? HARD_MAX : MAX_NUMBERS);
}

/** Caixa de um número na tela: `x` no meio, `y` embaixo (o pivô dos números), largura e altura em pixels lógicos. */
export interface NumberBox { x: number; y: number; w: number; h: number }

/** As caixas se cruzam? */
export function boxesOverlap(a: NumberBox, b: NumberBox): boolean {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 && a.y - a.h < b.y && b.y - b.h < a.y;
}

/** Folga mínima entre dois números, em pixels lógicos (sem ela "1893!" e "586!" liam como um número só). */
export const NUMBER_GAP = 2;

/** Crítico: nasce maior (1,8×) e encolhe no primeiro 1/8 da vida. */
export function numberScale(big: boolean, k: number): number {
  return big && k < 0.12 ? 1.8 - (0.8 * k) / 0.12 : 1;
}

/** Altura já subida na fração `k` da vida. */
export function numberRise(k: number): number {
  return NUMBER_RISE * Math.sqrt(k);
}

/** Um número na tela ao longo da vida: `x`, `y` = pivô onde nasceu; `w` e `px` (pixel da fonte) já na escala final. */
export interface NumberTrack { x: number; y: number; w: number; px: number; born: number; life: number; big: boolean }

/** A caixa dele no instante `at` (s). */
export function trackBox(n: NumberTrack, at: number): NumberBox {
  const k = Math.min(1, Math.max(0, (at - n.born) / n.life));
  const s = numberScale(n.big, k);
  return { x: n.x, y: n.y - numberRise(k) + n.px * s, w: n.w * s, h: GLYPH_ROWS * n.px * s };
}

/** Instantes conferidos depois do nascimento (s), mais juntos no começo, onde o crítico encolhe e a subida é rápida. */
const PLACE_INSTANTS = [0, 0.03, 0.07, 0.11, 0.17, 0.26, 0.38, 0.52, 0.7];
/** Fração da vida em que o número já está quase apagado e não conta mais como obstáculo. */
const FADED = 0.9;

/** O número `n`, nascendo agora, cruza `o` (ou fica sem a folga) em algum instante em que os dois estão visíveis? */
export function numbersCollide(n: NumberTrack, o: NumberTrack): boolean {
  for (const d of PLACE_INSTANTS) {
    const at = n.born + d;
    if (d >= n.life * FADED || at - o.born >= o.life * FADED) break;
    if (boxesOverlap(padded(trackBox(n, at)), trackBox(o, at))) return true;
  }
  return false;
}

/** A caixa crescida da folga para todos os lados. */
function padded(b: NumberBox): NumberBox {
  return { x: b.x, y: b.y + NUMBER_GAP, w: b.w + 2 * NUMBER_GAP, h: b.h + 2 * NUMBER_GAP };
}

/**
 * Tentativas de lugar, na ordem (em larguras e alturas do número): o próprio, acima, os lados e abaixo. Nada a mais de uma
 * largura de lado nem de duas alturas acima: mais longe, o número não lia como do alvo.
 */
const PLACE_TRIES: readonly (readonly [number, number])[] = [[0, 0], [0, -1], [0, -2], [-1, 0], [1, 0], [-1, -1], [1, -1], [0, 1]];

/**
 * Primeiro lugar em que o número novo não cruza nenhum vivo (contando a subida de todos) nem as caixas paradas `fixed`
 * (contador de abates, selo, coluna do dano), ou null quando não há.
 */
export function placeNumber(n: NumberTrack, live: readonly NumberTrack[], fixed: readonly NumberBox[] = []): { x: number; y: number } | null {
  const stepX = n.w + NUMBER_GAP;
  const stepY = GLYPH_ROWS * n.px + NUMBER_GAP;
  for (const [dx, dy] of PLACE_TRIES) {
    const t = { ...n, x: n.x + dx * stepX, y: n.y + dy * stepY };
    const swept = padded(sweptBox(t.x, t.y, t.w, t.px));
    if (fixed.some((o) => boxesOverlap(swept, o))) continue;
    if (!live.some((o) => numbersCollide(t, o))) return { x: t.x, y: t.y };
  }
  return null;
}

