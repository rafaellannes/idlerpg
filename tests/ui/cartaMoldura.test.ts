import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * A moldura da carta do item segue a regra das bordas de casa (F8): o filete de dentro tem a cor da borda da casa da
 * mesma raridade (`.espaco.rN` em styles.css), o Abrasado tem filete duplo como a casa dele (border-style: double), e a
 * pedra de cada canto tem uma forma própria (■ ◆ ★ ⬟), para a raridade se ler também sem a cor.
 */
const RAR = ['comum', 'encantado', 'primoroso', 'abrasado'] as const;
interface Peca { mapa: string[]; cores: Record<string, string>; fatia: number[] }
const peca = (r: string): Peca => JSON.parse(readFileSync(`art/prompts/ui-carta-${r}.json`, 'utf8')) as Peca;
const css = readFileSync('src/ui/styles.css', 'utf8');

/** A cor e o estilo da borda da casa equipada da raridade n. */
function casa(n: number): { cor: string; dupla: boolean } {
  const rule = new RegExp(String.raw`\.espaco\.r${n} \{([^}]*)\}`).exec(css)?.[1] ?? '';
  return { cor: /border-color: (#[0-9a-f]{6})/.exec(rule)?.[1] ?? '', dupla: /border-style: double/.test(rule) };
}

/** As letras do filete de dentro, de fora para dentro, no meio da borda de cima. */
function corte(p: Peca): string[] {
  const x = Math.floor(p.mapa[0]!.length / 2);
  return p.mapa.slice(0, p.fatia[0]).map((row) => row[x]!);
}

describe('moldura da carta do item', () => {
  it.each(RAR.map((r, n) => ({ r, n })))('$r: o filete de dentro tem a cor da borda da casa', ({ r, n }) => {
    // Arrange
    const p = peca(r);
    const want = casa(n);

    // Act
    const lines = corte(p).filter((ch) => p.cores[ch]?.toLowerCase() === want.cor);

    // Assert
    expect(want.cor).toMatch(/^#[0-9a-f]{6}$/);
    expect(lines.length).toBe(want.dupla ? 2 : 1);
  });

  it('a pedra do canto tem uma forma diferente em cada raridade', () => {
    // Arrange: o desenho da pedra (o que não é a placa) no canto de cima à esquerda, dentro do contorno
    const shapes = RAR.map((r) => {
      const p = peca(r);
      const s = p.fatia[0]!;
      return p.mapa.slice(1, s).map((row) => row.slice(1, s).replace(/[^J]/g, '#').replaceAll('J', '.')).join('/');
    });

    // Act
    const distinct = new Set(shapes);

    // Assert
    expect(distinct.size).toBe(RAR.length);
  });
});
