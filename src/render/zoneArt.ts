/**
 * Arte HD por zona: kit da sala (paleta) e atlas dos monstros. A arena só busca as imagens de uma zona quando a sala
 * dela aparece (e pré-carrega a próxima): a zona 1 entra antes da primeira tela, o resto vem durante o jogo.
 * Os JSON dos atlas são pequenos e ficam no pacote; o peso está nos PNG, que são arquivos separados.
 * O teste tests/render/zoneArt.test.ts confere este registro contra src/data (zonas, famílias e paletas).
 */
import covilData from '../assets/rooms/covil.json';
import covilUrl from '../assets/rooms/covil.png';
import mercadorData from '../assets/sprites/mercador.json';
import mercadorUrl from '../assets/sprites/mercador.png';
import patioData from '../assets/rooms/patio.json';
import patioUrl from '../assets/rooms/patio.png';
import salaoData from '../assets/rooms/salao.json';
import salaoUrl from '../assets/rooms/salao.png';
import arautoData from '../assets/sprites/arauto.json';
import arautoUrl from '../assets/sprites/arauto.png';
import carcereiroData from '../assets/sprites/carcereiro.json';
import carcereiroUrl from '../assets/sprites/carcereiro.png';
import castelaData from '../assets/sprites/castela.json';
import castelaUrl from '../assets/sprites/castela.png';
import cavaleiroData from '../assets/sprites/cavaleiro.json';
import cavaleiroUrl from '../assets/sprites/cavaleiro.png';
import diabreteData from '../assets/sprites/diabrete.json';
import diabreteUrl from '../assets/sprites/diabrete.png';
import esqueletoData from '../assets/sprites/esqueleto.json';
import esqueletoUrl from '../assets/sprites/esqueleto.png';
import guardaData from '../assets/sprites/guarda.json';
import guardaUrl from '../assets/sprites/guarda.png';
import conjuradorData from '../assets/sprites/conjurador.json';
import conjuradorUrl from '../assets/sprites/conjurador.png';
import criaData from '../assets/sprites/cria.json';
import criaUrl from '../assets/sprites/cria.png';
import espectroData from '../assets/sprites/espectro.json';
import espectroUrl from '../assets/sprites/espectro.png';
import type { RoomKitData } from './room';

/** Kit de sala por paleta de bioma (as paletas sem kit seguem desenhadas por código). */
export const KIT_ART: Readonly<Record<string, { data: RoomKitData; url: string }>> = {
  courtyard: { data: patioData as RoomKitData, url: patioUrl },
  hall: { data: salaoData as RoomKitData, url: salaoUrl },
  rupture: { data: covilData as RoomKitData, url: covilUrl },
};

/** Atlas HD por tipo de monstro (os tipos sem atlas seguem desenhados por código). */
export const MONSTER_ART: Readonly<Record<string, { data: unknown; url: string; scale: number }>> = {
  skeleton: { data: esqueletoData, url: esqueletoUrl, scale: 1 },
  imp: { data: diabreteData, url: diabreteUrl, scale: 0.8 },
  jailer: { data: carcereiroData, url: carcereiroUrl, scale: 1 },
  knight: { data: cavaleiroData, url: cavaleiroUrl, scale: 1 },
  wraith: { data: espectroData, url: espectroUrl, scale: 1 },
  frost_lady: { data: castelaData, url: castelaUrl, scale: 1.2 },
  coffer_guard: { data: guardaData, url: guardaUrl, scale: 1 },
  rupture_spawn: { data: criaData, url: criaUrl, scale: 0.85 },
  // 1,15: na escala 1 o Arauto tinha o peso de corpo do Carcereiro (84×152 contra 106×130); ver DECISOES.
  rupture_herald: { data: arautoData, url: arautoUrl, scale: 1.15 },
  // 0,9: com a escala de elite do jogo (tamanho 1,25 × 1,2, limitado a 1,35) fica com 132 px, 16% acima do Cavaleiro
  // comum (114 px) e 1,47× a heroína; como Aparição ×1,2 ficava com 159 px.
  conjurer: { data: conjuradorData, url: conjuradorUrl, scale: 0.9 },
};

/** Tipos sem atlas próprio que usam o desenho de outro em outro tamanho (as crias da sala de enxame são Crias menores). */
export const MONSTER_ALIAS: Readonly<Record<string, { of: string; scale: number }>> = {
  brood: { of: 'rupture_spawn', scale: 0.6 },
};

/** O que cada zona precisa (paleta da sala, famílias e chefe), na ordem da campanha. */
export const ZONE_ART: Readonly<Record<string, { palette: string; monsters: readonly string[] }>> = {
  z1: { palette: 'courtyard', monsters: ['skeleton', 'imp', 'jailer'] },
  z2: { palette: 'hall', monsters: ['skeleton', 'knight', 'wraith', 'frost_lady'] },
  // Covil da Ruptura: fora da campanha (não está em ZONE_ORDER); a arte vem quando a primeira sala dele aparece, e o
  // Arauto só nasce na última sala.
  rupture_lair: { palette: 'rupture', monsters: ['rupture_spawn', 'rupture_herald'] },
};
export const ZONE_ORDER: readonly string[] = ['z1', 'z2', 'z3', 'z4', 'z5'];

/** Monstros dos eventos (baú e Ruptura): podem aparecer em qualquer zona, então entram com a zona 1. */
export const EVENT_MONSTERS: readonly string[] = ['coffer_guard', 'rupture_spawn', 'conjurer', 'brood'];

/** Personagens que não lutam (o Mercador Errante, F8 lote B): evento de qualquer zona, entram com a zona 1. */
export const NPC_ART = { merchant: { data: mercadorData as unknown, url: mercadorUrl } } as const;

/** Próxima zona da campanha (para pré-carregar enquanto o herói ainda está na atual). */
export function nextZone(zone: string): string | null {
  const i = ZONE_ORDER.indexOf(zone);
  return i >= 0 && i + 1 < ZONE_ORDER.length ? ZONE_ORDER[i + 1]! : null;
}
