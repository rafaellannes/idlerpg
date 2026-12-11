/**
 * Enquadramento da abertura (puro, sem DOM), o do esqueleto aprovado (docs/auditoria/2026-12-10-ui/prototipo-abertura):
 * a cena cobre a tela em escala inteira, o letreiro no canto de cima, a placa com o nome aos pés da heroína e a coluna
 * "Heróis da Era" na moldura das janelas: em paisagem à direita, embaixo; em pé embaixo da placa, com o letreiro centrado
 * em cima e um respiro entre ele e a cabeça da heroína.
 *
 * A escala vale em pixels do aparelho (com devicePixelRatio 1,5 ou 3 a conta continua inteira e a arte não borra).
 */
import { isPortrait } from './layout';

/** Fundo do pátio (abertura-fundo.png), em pixels da arte. */
export const SCENE_W = 344;
export const SCENE_H = 192;
/** Pés do braseiro e da heroína: o pixel da arte onde cada um toca o chão (os quadros são desenhados a partir daqui). */
export const BRAZIER_FEET = { x: 94, y: 167 } as const;
export const HEROINE_FEET = { x: 160, y: 166 } as const;
/** A heroína na arte (sem a capa e a espada que passam pouco): da cabeça aos pés. */
export const HEROINE_BOX = { x0: 129, y0: 80, x1: 195, y1: 166 } as const;
/** O grupo (braseiro e heroína), que a câmera centra na área livre ao lado da coluna. */
export const GROUP = { x0: 62, x1: 208 } as const;
/** Linha de cima da placa do nome, em pixels da arte (4 abaixo dos pés). */
export const PLATE_Y = 170;
/** A marca da Era que acende atrás da heroína ao entrar (marca-acende-128.png: 9 quadros de 128). */
export const MARK = { x: 96, y: 52, size: 128, frames: 9 } as const;
/** Letreiro (abertura-logo.png). */
export const LOGO_W = 163;
export const LOGO_H = 36;
/**
 * Altura da placa em px do CSS: borda de 22 em cima e embaixo e o miolo. Em paisagem, nome e classe (ao criar, o campo do
 * nome e a classe); em pé, só o nome (ao criar, o campo de 44 px), para a lista caber embaixo.
 */
export const PLATE_H = { paisagem: 112, retrato: 72, retratoCriando: 88 } as const;
/** Largura da placa em px do CSS (um nome que não couber termina em reticências). */
export const PLATE_W = { paisagem: 320, retrato: 260 } as const;
/** Subtítulo do letreiro ("A Era da Cinza"), em px do CSS com a margem. */
export const SUB_H = 32;
/** Respiro mínimo entre o letreiro e a cabeça da heroína, em px do CSS. */
export const HEAD_GAP = 16;
/**
 * Em pé, criando: a altura de coluna (px do CSS, com a moldura) que mostra a criação inteira sem rolar (título, classes,
 * descrição, as 4 skills e o botão), e quanto a chave "Pular a campanha" acrescenta. Abaixo disso o letreiro encolhe
 * (até 1×) e a cena sobe junto; medido no Chromium em tests/browser/opening.test.tsx ("criação em pé").
 */
export const CREATE_COLUMN = { base: 352, skip: 64 } as const;

export type OpeningMode = 'paisagem' | 'retrato';

export interface Rect { left: number; top: number; right: number; bottom: number }

export interface OpeningLayout {
  mode: OpeningMode;
  /** devicePixelRatio usado na conta. */
  dpr: number;
  /** Pixels do aparelho por pixel da arte da cena (inteiro, ≥ 1). */
  k: number;
  /** Onde o pixel (0, 0) da arte cai no canvas, em pixels do aparelho (inteiros). */
  ox: number;
  oy: number;
  canvasW: number;
  canvasH: number;
  /** A heroína na tela (px do CSS): o letreiro não pode encostar nela. */
  heroine: Rect;
  /** Letreiro: escala inteira em pixels do aparelho e o retângulo em px do CSS; `sub`: mostra "A Era da Cinza". */
  logo: { k: number; left: number; top: number; width: number; height: number; sub: boolean };
  /** Placa: centro em x, topo, largura e altura, em px do CSS. */
  plate: { cx: number; top: number; width: number; height: number };
  /** Coluna: em paisagem presa embaixo à direita, de altura automática (até `maxHeight`); em pé, de `top` até embaixo. */
  ui: { left: number; width: number; bottom: number; maxHeight: number; top?: number };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * @param vw largura da janela em px do CSS
 * @param vh altura da janela em px do CSS
 * @param dpr devicePixelRatio
 * @param creating a placa é o campo do nome (em pé ela fica mais alta)
 * @param skip a criação mostra a chave "Pular a campanha" (em pé, a coluna precisa de mais altura)
 */
export function openingLayout(vw: number, vh: number, dpr: number, creating = false, skip = false): OpeningLayout {
  const d = dpr > 0 && Number.isFinite(dpr) ? dpr : 1;
  const canvasW = Math.round(vw * d);
  const canvasH = Math.round(vh * d);
  return isPortrait(vw, vh) ? portrait(vw, vh, d, canvasW, canvasH, creating, skip) : landscape(vw, vh, d, canvasW, canvasH);
}

/**
 * Em pé: letreiro centrado em cima, a cena logo abaixo dele (respiro até a cabeça), a placa e a coluna embaixo. Criando,
 * se a coluna não chega a `CREATE_COLUMN`, o letreiro encolhe até 1× (como na paisagem baixa) e a cena sobe com ele.
 */
function portrait(vw: number, vh: number, d: number, canvasW: number, canvasH: number, creating: boolean, skip: boolean): OpeningLayout {
  const k = Math.max(1, Math.round((vw < 600 ? 2 : 3) * d));
  let lk = k;
  while (lk > 1 && (LOGO_W * lk) / d > vw - 24) lk--;
  let l = portraitWith(vw, vh, d, canvasW, canvasH, creating, k, lk);
  const need = CREATE_COLUMN.base + (skip ? CREATE_COLUMN.skip : 0);
  const minLk = Math.max(1, Math.round(d));
  if (creating) while (lk > minLk && vh - 6 - (l.ui.top ?? 0) < need) l = portraitWith(vw, vh, d, canvasW, canvasH, creating, k, --lk);
  return l;
}

function portraitWith(vw: number, vh: number, d: number, canvasW: number, canvasH: number, creating: boolean, k: number, lk: number): OpeningLayout {
  const logoW = (LOGO_W * lk) / d;
  const logoH = (LOGO_H * lk) / d;
  const logoTop = 10;
  const ox = Math.round(Math.min(0, Math.max(canvasW - SCENE_W * k, canvasW / 2 - HEROINE_FEET.x * k)));
  // A cabeça fica HEAD_GAP abaixo do letreiro; a cena nunca desce a ponto de mostrar a borda de cima do fundo.
  const oy = Math.min(0, Math.round((logoTop + logoH + HEAD_GAP) * d - HEROINE_BOX.y0 * k));
  const plateTop = (oy + PLATE_Y * k) / d;
  const plateH = creating ? PLATE_H.retratoCriando : PLATE_H.retrato;
  const width = Math.min(vw - 12, 520);
  const top = plateTop + plateH + 6;
  return {
    mode: 'retrato', dpr: d, k, ox, oy, canvasW, canvasH,
    heroine: heroineRect(ox, oy, k, d),
    logo: { k: lk, left: (vw - logoW) / 2, top: logoTop, width: logoW, height: logoH, sub: false },
    plate: { cx: (ox + HEROINE_FEET.x * k) / d, top: plateTop, width: Math.min(PLATE_W.retrato, vw - 24), height: plateH },
    ui: { left: (vw - width) / 2, width, top, bottom: 6, maxHeight: Math.max(0, vh - 6 - top) },
  };
}

/** Paisagem: a cena cobre a tela, o grupo no meio da área livre, a coluna embaixo à direita, o letreiro em cima à esquerda. */
function landscape(vw: number, vh: number, d: number, canvasW: number, canvasH: number): OpeningLayout {
  const short = vh < 560;
  const margin = short ? 12 : 32;
  const bottom = short ? 12 : 40;
  const colW = Math.round(clamp(vw * 0.3, 360, 440));
  const free = vw - colW - margin;
  const logoCss = vw >= 1200 && vh >= 700 ? 3 : short ? 1 : 2;
  const logoLeft = short ? 16 : 48;
  let lk = Math.max(1, Math.round(logoCss * d));
  // o letreiro não entra na coluna (janela estreita deitada)
  while (lk > 1 && logoLeft + (LOGO_W * lk) / d > vw - margin - colW - 16) lk--;
  const logoW = (LOGO_W * lk) / d;
  const logoH = (LOGO_H * lk) / d;
  const logoTop = short ? 12 : 32;
  const sub = !short;
  const logoBottom = logoTop + logoH + (sub ? SUB_H : 0);
  // Placa: começa 6 px abaixo da linha da placa na arte e termina `edge` acima da borda da tela.
  const edge = 12;
  const plateRoom = vh - edge - PLATE_H.paisagem - 6;
  // Escala: a que cobre a tela, mas sem que a cabeça encoste no letreiro (com a placa cabendo embaixo) nem que o grupo
  // passe para baixo da coluna.
  const cover = Math.max(2, Math.ceil(Math.max(canvasW / SCENE_W, canvasH / SCENE_H)));
  const fitHead = Math.min(
    ((plateRoom - logoBottom - HEAD_GAP) * d) / (PLATE_Y - HEROINE_BOX.y0),
    ((vh - logoBottom - HEAD_GAP) * d) / (SCENE_H - HEROINE_BOX.y0),
  );
  const fitSide = (free * d) / (GROUP.x1 - GROUP.x0);
  const k = Math.max(1, Math.min(cover, Math.floor(fitHead), Math.floor(fitSide)));
  const groupCx = (GROUP.x0 + GROUP.x1) / 2;
  // O grupo no meio da área livre; a câmera não passa da borda do fundo, desde que isso não leve o grupo para baixo da
  // coluna ou para fora da tela (aí o fundo se funde no escuro da página).
  const want = Math.round((free / 2) * d - groupCx * k);
  const gLo = -GROUP.x0 * k;
  const gHi = Math.floor(free * d - GROUP.x1 * k);
  const camLo = Math.max(gLo, canvasW - SCENE_W * k);
  const camHi = Math.min(gHi, 0);
  const ox = camLo <= camHi ? clamp(want, camLo, camHi) : clamp(want, gLo, Math.max(gLo, gHi));
  // Fundo preso embaixo; sobe o necessário para a placa caber (a borda de baixo do fundo se funde no escuro da página).
  const oy = Math.floor(Math.min(canvasH - SCENE_H * k, plateRoom * d - PLATE_Y * k));
  // Placa aos pés da heroína; em janela estreita ela desliza para o lado de fora da coluna, nunca para baixo dela.
  const feetX = (ox + HEROINE_FEET.x * k) / d;
  const right = vw - margin - colW - 8;
  const plateW = Math.min(PLATE_W.paisagem, right - 8);
  const plateHi = right - plateW / 2;
  const plateCx = clamp(feetX, Math.min(margin + plateW / 2, plateHi), plateHi);
  return {
    mode: 'paisagem', dpr: d, k, ox, oy, canvasW, canvasH,
    heroine: heroineRect(ox, oy, k, d),
    logo: { k: lk, left: logoLeft, top: logoTop, width: logoW, height: logoH, sub },
    plate: { cx: plateCx, top: (oy + PLATE_Y * k) / d + 6, width: plateW, height: PLATE_H.paisagem },
    ui: { left: vw - margin - colW, width: colW, bottom, maxHeight: vh - bottom - (short ? 12 : 56) },
  };
}

function heroineRect(ox: number, oy: number, k: number, d: number): Rect {
  return {
    left: (ox + HEROINE_BOX.x0 * k) / d, top: (oy + HEROINE_BOX.y0 * k) / d,
    right: (ox + HEROINE_BOX.x1 * k) / d, bottom: (oy + HEROINE_BOX.y1 * k) / d,
  };
}

/** Retângulo do letreiro (com o subtítulo, quando aparece), em px do CSS. */
export function logoRect(l: OpeningLayout): Rect {
  return { left: l.logo.left, top: l.logo.top, right: l.logo.left + l.logo.width, bottom: l.logo.top + l.logo.height + (l.logo.sub ? SUB_H : 0) };
}

/** Retângulo da coluna em px do CSS (em paisagem, a altura máxima: a penumbra da cena cobre até onde ela pode ir). */
export function uiRect(l: OpeningLayout, vh: number): Rect {
  const bottom = vh - l.ui.bottom;
  const top = l.ui.top ?? bottom - l.ui.maxHeight;
  return { left: l.ui.left, top, right: l.ui.left + l.ui.width, bottom };
}
