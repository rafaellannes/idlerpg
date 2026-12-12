/**
 * Todo pacote que o navegador carrega nos testes precisa estar em `optimizeDeps.include` dos dois projetos de navegador.
 * O que o Vite só descobre no meio da rodada (o `idb`, que entra pelo worker; o `pixi.js` por `import()`) faz ele
 * pré-empacotar de novo e recarregar a página: "Failed to fetch dynamically imported module" e "iframe did not become ready".
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import config from '../vitest.config';

const root = join(import.meta.dirname, '..');

/** Pacotes importados em tempo de execução (fora `import type`, caminhos relativos, `node:` e o próprio Vitest). */
function runtimeImports(dir: string): string[] {
  const found: string[] = [];
  const statement = /^\s*(?:import|export)\s+(?!type\s)(?:[\w*{}\s,$]+?\s+from\s+)?['"]([^'"]+)['"]|(?<!typeof )\bimport\(\s*['"]([^'"]+)['"]\s*\)/gm;
  for (const file of readdirSync(join(root, dir), { recursive: true, encoding: 'utf8' })) {
    if (!/\.tsx?$/.test(file)) continue;
    for (const m of readFileSync(join(root, dir, file), 'utf8').matchAll(statement)) {
      const id = m[1] ?? m[2] ?? '';
      if (!/^(\.|node:|vitest($|\/))/.test(id)) found.push(id);
    }
  }
  return found;
}

/** O JSX dos `.tsx` vira este import na transformação, sem aparecer no código. */
const injected = ['preact/jsx-dev-runtime'];

describe('dependências dos testes de navegador', () => {
  const needed = [...new Set([...injected, ...['src', 'tests/browser', 'tests/browser-toque'].flatMap(runtimeImports)])];

  test.each(['browser', 'browser-toque'])('projeto %s declara de antemão tudo o que o navegador importa', (name) => {
    // Arrange
    const projects = (config.test?.projects ?? []) as { test?: { name?: string }; optimizeDeps?: { include?: string[] } }[];

    // Act
    const include = projects.find((p) => p.test?.name === name)?.optimizeDeps?.include ?? [];

    // Assert
    expect(needed.filter((id) => !include.includes(id))).toEqual([]);
  });
});
