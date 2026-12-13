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
    expect(packs.z1?.toSorted()).toEqual(['diabrete', 'esqueleto', 'patio']);
    expect(packs.z2?.toSorted()).toEqual(['castela', 'cavaleiro', 'espectro', 'salao']);
  });

  it('o chefe da zona 1, os monstros de evento e o Mercador vêm em segundo plano, depois da primeira tela', () => {
    // Act
    const packs = packsFromZoneArt(zoneArtSource);

    // Assert: a Cria é do Covil, mas também é monstro de evento, então já baixa logo depois da abertura
    expect(packs.fundo?.toSorted()).toEqual(['carcereiro', 'conjurador', 'cria', 'guarda', 'mercador']);
    expect(Object.keys(packs).slice(0, 2)).toEqual(['z1', 'fundo']);
  });

  it('o Covil da Ruptura (fora da campanha) deve ser um pacote próprio depois das zonas, não arte inicial', () => {
    // Act
    const packs = packsFromZoneArt(zoneArtSource);

    // Assert: a arte do Covil só vem quando a primeira sala dele aparece
    expect(packs.rupture_lair?.toSorted()).toEqual(['arauto', 'covil']);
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

describe('partOf do atlas que vem sob demanda', () => {
  it('o JSON de atlas separado do pacote conta na mesma parte da imagem', () => {
    // Arrange
    const packs = { z1: ['patio'], fundo: ['guarda'], z2: ['cavaleiro'] };

    // Act
    const parts = ['assets/guarda-Dd0qjfdx.js', 'assets/cavaleiro-DGZ2d6q5.js', 'assets/index-Cxf3iACH.js'].map((f) => partOf(f, packs));

    // Assert
    expect(parts).toEqual(['segundo plano', 'zona z2', 'código']);
  });
});

describe('partOf dos renderizadores', () => {
  it('os renderizadores que só vêm sem WebGL ficam fora do download inicial', () => {
    // Act
    const parts = ['assets/WebGPURenderer-Bt_13vpD.js', 'assets/CanvasRenderer-D6YgMkDl.js', 'assets/WebGLRenderer-BQHbPbiR.js'].map((f) => partOf(f, {}));

    // Assert
    expect(parts).toEqual(['sob demanda', 'sob demanda', 'código']);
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

describe('partOf do roadmap', () => {
  it('deve contar tudo o que está na pasta roadmap/ como a página do roadmap, fora do download do jogo', () => {
    // Arrange
    const packs = { z1: ['patio'] };
    const files = ['roadmap/index.html', 'roadmap/fontes/alegreya-400.woff2', String.raw`roadmap\arte\abertura-fundo.png`, 'roadmap/arte/patio.png'];

    // Act
    const parts = files.map((f) => partOf(f, packs));

    // Assert
    expect(parts).toEqual(['roadmap', 'roadmap', 'roadmap', 'roadmap']);
  });

  it('não deve tomar por roadmap um arquivo do jogo que só tem a palavra no nome', () => {
    // Arrange
    const packs = { z1: ['patio'] };

    // Act + Assert
    expect([partOf('assets/roadmap-Bq3x9KzA.png', packs), partOf('assets/abertura-fundo-Bq3x9KzA.png', packs)]).toEqual(['arte inicial', 'abertura']);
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
