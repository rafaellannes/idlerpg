import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { packsFromZoneArt, partOf, pngSize } from '../../scripts/bundleParts';

const zoneArtSource = readFileSync('src/render/zoneArt.ts', 'utf8');

describe('packsFromZoneArt', () => {
  it('deve montar o pacote de cada zona com a sala e os monstros que ela traz pela primeira vez', () => {
    // Act
    const packs = packsFromZoneArt(zoneArtSource);

    // Assert
    expect(packs.z1?.toSorted()).toEqual(['carcereiro', 'diabrete', 'esqueleto', 'patio']);
    expect(packs.z2?.toSorted()).toEqual(['castela', 'cavaleiro', 'espectro', 'salao']);
  });

  it('o Covil da Ruptura (fora da campanha) deve ser um pacote próprio depois das zonas, não arte inicial', () => {
    // Act
    const packs = packsFromZoneArt(zoneArtSource);

    // Assert: a arte do Covil só vem quando a primeira sala dele aparece
    expect(packs.rupture_lair?.toSorted()).toEqual(['arauto', 'covil', 'cria']);
    expect(Object.keys(packs).at(-1)).toBe('rupture_lair');
  });

  it('um atlas usado em duas zonas deve contar só na primeira, que é quando ele é baixado', () => {
    // Act
    const packs = packsFromZoneArt(zoneArtSource);

    // Assert
    expect(Object.values(packs).flat().filter((f) => f === 'esqueleto')).toHaveLength(1);
  });
});

describe('partOf', () => {
  it('deve separar código, fontes, pacotes de zona e o resto da arte inicial pelo nome do arquivo do build', () => {
    // Arrange
    const packs = { z1: ['patio'], z2: ['castela'] };

    // Act
    const parts = ['assets/index-Dd0qjfdx.js', 'assets/Alegreya-x1.woff2', 'assets/castela-DGZ2d6q5.png', 'assets/patio-BYsGnbPf.png', 'assets/heroi-Cxf3iACH.png', 'licencas/OFL-Alegreya.txt']
      .map((f) => partOf(f, packs));

    // Assert
    expect(parts).toEqual(['código', 'fontes', 'zona z2', 'zona z1', 'arte inicial', 'outros']);
  });
});

describe('partOf da abertura', () => {
  it('deve separar a arte da abertura (prefixo "abertura-") numa linha própria do relatório', () => {
    // Arrange
    const packs = { z1: ['patio'] };

    // Act
    const parts = ['assets/abertura-fundo-Bq3x9KzA.png', 'assets/abertura-heroina-C-1a2b3c.png', 'assets/heroi-Cxf3iACH.png'].map((f) => partOf(f, packs));

    // Assert
    expect(parts).toEqual(['abertura', 'abertura', 'arte inicial']);
  });
});

describe('partOf com caminho do Windows', () => {
  it('deve achar o pacote também com barra invertida e hash com hífen', () => {
    // Arrange
    const packs = { z2: ['castela'] };

    // Act + Assert
    expect([partOf(String.raw`assets\castela-DGZ2d6q5.png`, packs), partOf('assets/castela-D-Z2d6q5.png', packs)]).toEqual(['zona z2', 'zona z2']);
  });
});

describe('pngSize', () => {
  it('deve ler largura e altura do cabeçalho do PNG', () => {
    // Arrange: o tamanho de verdade, pela imagem decodificada (o atlas muda de altura quando o kit ganha peça)
    const file = readFileSync('src/assets/rooms/salao.png');
    const png = PNG.sync.read(file);

    // Act
    const size = pngSize(file);

    // Assert
    expect(size).toEqual({ w: png.width, h: png.height });
  });

  it('deve devolver null para o que não é PNG', () => {
    // Act + Assert
    expect(pngSize(Buffer.from('não é imagem'))).toBeNull();
  });
});
