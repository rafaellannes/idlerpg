import { Texture } from 'pixi.js';
import { BAYER4, ctx2d, makeCanvas } from './pixel';

/**
 * Texturas de efeito pré-desenhadas (brancas, tingidas por sprite): nada de redesenhar Graphics a cada frame.
 * Bordas em degraus com pontilhado, combinando com a iluminação da sala.
 */
export interface FxTextures {
  disc: Texture;
  /**
   * Disco e onda lisos para áreas grandes (sala de enxame e conjuração): o pontilhado, ampliado sobre a arte HD, virava
   * um mosaico de quadrados.
   */
  discSoft: Texture;
  ringSoft: Texture;
  /** Disco cheio (sem pontilhado) e anel grosso: o aviso no chão (sombra, área que enche, contorno e borda). */
  solid: Texture;
  ringBold: Texture;
  ring: Texture;
  ringThin: Texture;
  arc: Texture;
  beam: Texture;
  orb: Texture;
  spark: Texture;
  hand: Texture;
  crystal: Texture;
  pillar: Texture;
  flame: Texture[];
  star: Texture;
  chevron: Texture;
}

function canvasTex(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void): Texture {
  const c = makeCanvas(w, h);
  draw(ctx2d(c));
  return Texture.from(c);
}

/** Disco pontilhado: denso no centro, ralo na borda. */
function ditherDisc(size: number): Texture {
  return canvasTex(size, size, (x) => {
    const r = size / 2;
    x.fillStyle = '#ffffff';
    for (let py = 0; py < size; py++) {
      for (let px = 0; px < size; px++) {
        const d = Math.hypot(px + 0.5 - r, py + 0.5 - r) / r;
        if (d > 1) continue;
        const density = d < 0.55 ? 1 : 1 - (d - 0.55) / 0.45;
        if (density > (BAYER4[(py & 3) * 4 + (px & 3)] ?? 0.5)) x.fillRect(px, py, 1, 1);
      }
    }
  });
}

/** Textura redonda lisa (sem pontilhado): `alpha(d)` pela distância ao centro, 1 na borda. */
function softRadial(size: number, alpha: (d: number) => number): Texture {
  const tex = canvasTex(size, size, (x) => {
    const r = size / 2;
    const img = x.createImageData(size, size);
    for (let py = 0; py < size; py++) {
      for (let px = 0; px < size; px++) {
        const a = alpha(Math.hypot(px + 0.5 - r, py + 0.5 - r) / r);
        img.data.set([255, 255, 255, Math.round(a * 255)], (py * size + px) * 4);
      }
    }
    x.putImageData(img, 0, 0);
  });
  tex.source.scaleMode = 'linear';
  return tex;
}

/** Disco cheio de borda em degraus (pixel), sem pontilhado: lê como área. */
function solidDisc(size: number): Texture {
  return canvasTex(size, size, (x) => {
    const r = size / 2;
    x.fillStyle = '#ffffff';
    for (let py = 0; py < size; py++) {
      for (let px = 0; px < size; px++) {
        if (Math.hypot(px + 0.5 - r, py + 0.5 - r) <= r - 0.5) x.fillRect(px, py, 1, 1);
      }
    }
  });
}

function ringTex(size: number, width: number): Texture {
  return canvasTex(size, size, (x) => {
    const r = size / 2;
    x.fillStyle = '#ffffff';
    for (let py = 0; py < size; py++) {
      for (let px = 0; px < size; px++) {
        const d = Math.hypot(px + 0.5 - r, py + 0.5 - r);
        if (d <= r - 0.5 && d >= r - 0.5 - width) x.fillRect(px, py, 1, 1);
      }
    }
  });
}

/**
 * Onda de choque: aro cheio na borda e brilho pontilhado que some para dentro. Antes era um traço de 2 px ampliado,
 * que na tela parecia um círculo de depuração (aviso de onda, grito, impacto, baú).
 */
function shockTex(size: number): Texture {
  return canvasTex(size, size, (x) => {
    const r = size / 2;
    x.fillStyle = '#ffffff';
    for (let py = 0; py < size; py++) {
      for (let px = 0; px < size; px++) {
        const d = r - 0.5 - Math.hypot(px + 0.5 - r, py + 0.5 - r); // distância da borda, para dentro
        if (d < 0) continue;
        const density = d < 3 ? 1 : d < 14 ? 0.75 * (1 - (d - 3) / 11) : 0;
        if (density > (BAYER4[(py & 3) * 4 + (px & 3)] ?? 0.5)) x.fillRect(px, py, 1, 1);
      }
    }
  });
}

export function buildFxTextures(): FxTextures {
  return {
    disc: ditherDisc(64),
    // Disco: cheio até 55% do raio e some até a borda. Onda: aro na borda e brilho que some para dentro.
    discSoft: softRadial(128, (d) => (d > 1 ? 0 : d < 0.55 ? 1 : (1 - d) / 0.45)),
    ringSoft: softRadial(128, (d) => (d > 1 ? 0 : d > 0.94 ? 0.9 : Math.max(0, (d - 0.6) / 0.34) * 0.6)),
    solid: solidDisc(64),
    ringBold: ringTex(64, 4),
    ring: shockTex(64),
    ringThin: ringTex(64, 1),
    // Arco de corte: meia-lua grossa aberta para a direita (rotacionada pelo ângulo do golpe).
    arc: canvasTex(32, 32, (x) => {
      x.fillStyle = '#ffffff';
      for (let py = 0; py < 32; py++) {
        for (let px = 0; px < 32; px++) {
          const dx = px + 0.5 - 16;
          const dy = py + 0.5 - 16;
          const d = Math.hypot(dx, dy);
          const a = Math.atan2(dy, dx);
          if (Math.abs(a) < 1.15 && d > 9 && d < 15 - Math.abs(a) * 2.2) x.fillRect(px, py, 1, 1);
        }
      }
    }),
    // Feixe de drop: coluna que some para cima em faixas.
    beam: canvasTex(5, 40, (x) => {
      for (let py = 0; py < 40; py++) {
        const k = py / 40;
        x.globalAlpha = Math.max(0.15, Math.round(k * 4) / 4);
        x.fillStyle = '#ffffff';
        x.fillRect(1, py, 3, 1);
        if (k > 0.6) x.fillRect(0, py, 5, 1);
      }
    }),
    orb: canvasTex(5, 5, (x) => {
      x.fillStyle = '#ffffff';
      x.fillRect(1, 0, 3, 5);
      x.fillRect(0, 1, 5, 3);
    }),
    spark: canvasTex(2, 2, (x) => {
      x.fillStyle = '#ffffff';
      x.fillRect(0, 0, 2, 2);
    }),
    // Mão de brasa da Ruptura (violeta, tingida).
    hand: canvasTex(14, 16, (x) => {
      const rows = [
        '..x..x..x.....', '..x..x..x..x..', '..x..x..x..x..', '..xx.xx.xx.x..', '..xxxxxxxxxx..',
        '...xxxxxxxxx..', '...xxxxxxxx...', '....xxxxxx....', '....xxxxxx....', '.....xxxx.....',
        '.....xxxx.....', '....xxxxxx....', '...xxxxxxxx...', '..xxxxxxxxxx..', '.xxxxxxxxxxxx.', 'xxxxxxxxxxxxxx',
      ];
      x.fillStyle = '#ffffff';
      rows.forEach((row, py) => row.split('').forEach((ch, px) => { if (ch === 'x') x.fillRect(px, py, 1, 1); }));
    }),
    crystal: canvasTex(6, 9, (x) => {
      x.fillStyle = '#ffffff';
      x.fillRect(2, 0, 2, 9);
      x.fillRect(1, 2, 4, 5);
      x.fillRect(0, 3, 6, 3);
    }),
    pillar: canvasTex(10, 18, (x) => {
      x.fillStyle = '#3e3b4c';
      x.fillRect(1, 2, 8, 14);
      x.fillStyle = '#5e5a70';
      x.fillRect(1, 2, 3, 14);
      x.fillStyle = '#8a869c';
      x.fillRect(0, 0, 10, 3);
      x.fillRect(0, 15, 10, 3);
      x.fillStyle = '#24222e';
      x.fillRect(7, 3, 2, 12);
    }),
    flame: [0, 1, 2].map((f) => canvasTex(5, 8, (x) => {
      const h = [7, 8, 6][f] ?? 7;
      x.fillStyle = '#f07a24';
      x.fillRect(1, 8 - h, 3, h);
      x.fillRect(0, 8 - h + 2, 5, h - 3);
      x.fillStyle = '#ffc04a';
      x.fillRect(1 + (f === 1 ? 1 : 0), 8 - h + 2, 2, h - 3);
      x.fillStyle = '#fff2b0';
      x.fillRect(2, 8 - h + 4, 1, Math.max(1, h - 6));
    })),
    star: canvasTex(5, 5, (x) => {
      x.fillStyle = '#ffffff';
      x.fillRect(2, 0, 1, 5);
      x.fillRect(0, 2, 5, 1);
    }),
    chevron: canvasTex(5, 4, (x) => {
      x.fillStyle = '#ffffff';
      x.fillRect(2, 0, 1, 1);
      x.fillRect(1, 1, 3, 1);
      x.fillRect(0, 2, 5, 1);
      x.fillRect(0, 3, 1, 1);
      x.fillRect(4, 3, 1, 1);
    }),
  };
}
