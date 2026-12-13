// @vitest-environment happy-dom
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, posix } from 'node:path';
import { describe, expect, it } from 'vitest';
import flags from '../../src/data/flags.json';
import zones from '../../src/data/zones.json';
import ptBR from '../../src/i18n/pt-BR.json';

/** A página estática do roadmap (public/roadmap), publicada ao lado do jogo em /idlerpg/roadmap/. */
const DIR = 'public/roadmap';
const html = readFileSync(join(DIR, 'index.html'), 'utf8');
const doc = new DOMParser().parseFromString(html, 'text/html');

describe('roadmap: página', () => {
  it('deve ser uma página em português com o título, as cinco etapas na ordem e o botão de volta para o jogo', () => {
    // Act
    const stages = [...doc.querySelectorAll('ol.trilha > li h2')].map((h) => h.textContent.trim());

    // Assert
    expect(doc.documentElement.lang).toBe('pt-BR');
    expect(doc.querySelector('h1')?.textContent.trim()).toBe('Roadmap');
    expect(stages).toEqual(['Agora: versão de teste', 'Depois do teste', 'Fase 1 completa', 'Fase 2', 'Fase 3']);
    expect(doc.querySelector('a.botao')?.getAttribute('href')).toBe('../');
  });

  it('deve nomear cada etapa pelo próprio título, para o leitor de tela anunciar onde está', () => {
    // Act
    const sections = [...doc.querySelectorAll('ol.trilha > li > section')];
    const named = sections.map((s) => doc.getElementById(s.getAttribute('aria-labelledby') ?? '')?.tagName);

    // Assert
    expect(named).toEqual(['H2', 'H2', 'H2', 'H2', 'H2']);
  });
});

describe('roadmap: arquivos', () => {
  it('não deve buscar nada fora do site: endereço externo só em link que a pessoa clica', () => {
    // Act
    const external = localRefs({ includeExternal: true }).filter((r) => /^(https?:)?\/\//.test(r));

    // Assert
    expect(external).toEqual([]);
  });

  it('deve achar todo arquivo que pede, na pasta do roadmap ou na pasta pública do jogo', () => {
    // Act
    const missing = localRefs({ includeExternal: false })
      .filter((r) => r !== '../')
      .filter((r) => !existsSync(join('public', posix.normalize(posix.join('roadmap', r)))));

    // Assert
    expect(missing).toEqual([]);
  });

  it('deve usar cópias idênticas das fontes e da arte do jogo, para não ficar com a cara de uma versão antiga', () => {
    // Arrange
    const sources = ['src/assets/fonts', 'src/assets/abertura', 'src/assets/ui'];
    const copies = ['fontes', 'arte'].flatMap((sub) => readdirSync(join(DIR, sub)).map((name) => join(DIR, sub, name)));

    // Act
    const stale = copies.filter((copy) => {
      const name = copy.split(/[\\/]/).at(-1)!;
      const source = sources.map((s) => join(s, name)).find((p) => existsSync(p));
      return !source || !readFileSync(source).equals(readFileSync(copy));
    });

    // Assert
    expect(copies.length).toBeGreaterThan(0);
    expect(stale).toEqual([]);
  });
});

describe('roadmap: texto', () => {
  it('não deve prometer no "Agora" uma zona que a versão de teste não abre (flags.json → content.zoneLimit)', () => {
    // Arrange
    const names: Record<string, unknown> = ptBR;
    const closed = zones.acts[0]!.zones.slice(flags.content.zoneLimit).map((z) => String(names[`zone.${z}`]));
    const now = doc.querySelector('.agora')?.textContent ?? '';

    // Act
    const promised = closed.filter((name) => now.includes(name));

    // Assert
    expect(closed).not.toContain('undefined');
    expect(closed.length).toBeGreaterThan(0);
    expect(promised).toEqual([]);
  });

  it('não deve citar outros jogos, como pede o glossário', () => {
    // Act
    const found = ['path of exile', 'poe', 'hero siege', 'ashensfall', 'torchlight', 'last epoch', 'diablo'].filter((n) =>
      new RegExp(`\\b${n}\\b`, 'i').test(visibleText()));

    // Assert
    expect(found).toEqual([]);
  });

  it('não deve prometer datas', () => {
    // Act
    const dates = visibleText().match(/\b20\d{2}\b|\b(janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|trimestre|semestre)\b/gi);

    // Assert
    expect(dates).toBeNull();
  });

  it('não deve mostrar nada interno do projeto (frentes, commits, ferramentas)', () => {
    // Act
    const internal = visibleText().match(/\bF\d{1,2}[a-z]?\b|\b[0-9a-f]{7,40}\b|axe-core|vitest|pixijs|game-ui|frontend-design|worker|coordena/gi);

    // Assert
    expect(internal).toBeNull();
  });
});

// Helpers

/** Endereços que a página pede ou aponta: src e href dos elementos e url() do CSS embutido. */
function localRefs({ includeExternal }: { includeExternal: boolean }): string[] {
  const fetched = [...doc.querySelectorAll('[src], link[href]')].map((e) => e.getAttribute('src') ?? e.getAttribute('href') ?? '');
  const css = [...doc.querySelectorAll('style')].flatMap((s) => [...s.textContent.matchAll(/url\('?([^')]+)'?\)/g)].map((m) => m[1]!));
  const links = includeExternal ? [] : [...doc.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')!).filter((h) => !/^https?:/.test(h));
  return [...fetched, ...css, ...links];
}

function visibleText(): string {
  return doc.body.textContent.replaceAll(/\s+/g, ' ');
}
