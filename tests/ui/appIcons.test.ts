import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';

interface ManifestIcon { src: string; sizes: string; type: string }
const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as { icons: ManifestIcon[] };
const html = readFileSync('index.html', 'utf8');

describe('ícones do app (favicon e PWA)', () => {
  it('o manifest tem PNG de 192 e de 512 (o Android pede os dois para instalar)', () => {
    // Arrange
    const sizes = manifest.icons.filter((i) => i.type === 'image/png').map((i) => i.sizes);

    // Assert
    expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
  });

  it.each(manifest.icons)('$src existe em public/ e tem o tamanho que o manifest declara', (icon) => {
    // Arrange
    const file = join('public', icon.src);

    // Act
    const png = PNG.sync.read(readFileSync(file));

    // Assert
    expect(`${png.width}x${png.height}`).toBe(icon.sizes);
  });

  it('o HTML aponta o favicon e o ícone da Apple para arquivos que existem', () => {
    // Arrange
    const hrefs = [...html.matchAll(/<link rel="(?:icon|apple-touch-icon)" href="\.\/([^"]+)"/g)].map((m) => m[1]!);

    // Assert
    expect(hrefs.length).toBeGreaterThanOrEqual(2);
    for (const h of hrefs) expect(existsSync(join('public', h)), h).toBe(true);
  });

  it('o elmo de olhos ciano da época antiga saiu (public/icon.svg)', () => {
    expect(existsSync('public/icon.svg')).toBe(false);
    expect(html).not.toContain('icon.svg');
  });
});
