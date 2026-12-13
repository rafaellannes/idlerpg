import { Application, Assets, Container, NineSliceSprite, Sprite, Spritesheet, Texture, TextureStyle, TilingSprite, type SpritesheetData, type Ticker } from 'pixi.js';
import { hazardStyle, warnStyle, type WarnLayer } from './warnStyle';
import heroiData from '../assets/sprites/heroi.json';
import heroiUrl from '../assets/sprites/heroi.png';
import fxSlashUrl from '../assets/fx/slash.png';
import fxHitUrl from '../assets/fx/hit.png';
import fxBeamUrl from '../assets/fx/beam.png';
import fxDustUrl from '../assets/fx/dust.png';
import fxClawUrl from '../assets/fx/claw.png';
import fxCoinsUrl from '../assets/fx/coins.png';
import fxFireballUrl from '../assets/fx/fireball.png';
import fxIceshardUrl from '../assets/fx/iceshard.png';
import fxIcespikesUrl from '../assets/fx/icespikes.png';
import fxWarnUrl from '../assets/fx/warn.png';
import fxAshUrl from '../assets/fx/ash.png';
import fxEmberUrl from '../assets/fx/ember.png';
import fxSmokeUrl from '../assets/fx/smoke.png';
import fxBladeUrl from '../assets/fx/blade.png';
import fxBoomUrl from '../assets/fx/boom.png';
import markDoorColdUrl from '../assets/marca/marca-sulco-128.png';
import markDoorSheetUrl from '../assets/marca/marca-acende-128.png';
import markAltarColdUrl from '../assets/marca/marca-sulco-192.png';
import markAltarSheetUrl from '../assets/marca/marca-acende-192.png';
import { BrandMarks, sliceSheet, type BrandTextures } from './brandMark';
import fxBrasaUrl from '../assets/fx/brasa.png';
import fxPiraUrl from '../assets/fx/pira.png';
import fxBloqueioUrl from '../assets/fx/bloqueio.png';
import fxRachaUrl from '../assets/fx/racha.png';
import fxSangueUrl from '../assets/fx/sangue.png';
import fxOndaUrl from '../assets/fx/onda.png';
import fxClaraoUrl from '../assets/fx/clarao.png';
import fxGritoUrl from '../assets/fx/grito.png';
import fxLibertarUrl from '../assets/fx/libertar.png';
import fxAuraUrl from '../assets/fx/aura.png';
import stunStarUrl from '../assets/ui/estrela-atordoado.png';
import celulaUrl from '../assets/ui/celula-bolsa.png';
import setaMelhorUrl from '../assets/ui/seta-melhor.png';
import { BADGE_BORDER, BADGE_LIFE, BADGE_LIFT, badgeLayout } from './badge';
import { CAST_ART_SPAN, castArtScale, stunOrbit, type CastArt } from './castArt';
import { STAIN_BURST, STAIN_COLOR, STAIN_DEFAULT, STAIN_SCORCH, StainField, stainTexture } from './stains';
import evChestUrl from '../assets/events/bau-fechado.png';
import evChestOpenUrl from '../assets/events/bau-aberto.png';
import evShrineUrl from '../assets/events/santuario.png';
import evRiftUrl from '../assets/events/fenda.png';
import type { FrameSnapshot, RoomView } from '../bridge/snapshots';
import type { FrameFx } from '../sim/combat';
import { Rng } from '../sim/rng';
import { GLYPH7_ADVANCE, GLYPH7_HEIGHT, glyph7, shortNumber } from './font';
import { INFO_COLORS, NUMBER_OVER_HERO_ALPHA, HEAL_MERGE, NUMBER_GAP, numberRise, numberScale, roomMerge, healBesideX, heroColumn, sweptBox, wordBesideX, awayFromHero, chainColor, crowdMerge, findMerge, glyphScale, numberAllowed, numberOverHero, numberStyle, placeNumber, type NumberBox, type NumberKind, type NumberStyle, type NumberTrack } from './numbers';
import { HeroOverlay } from './heroOverlay';
import { groupGrow, groupTrigs } from './trigGroup';
import { PYRE_INHALE, PYRE_MAX_PILLARS, PYRE_RESTLESS, PyreField, pillarPicks, rippleDelays } from './pyre';
import { VOW, VowMarks } from './vows';
import { BURST_MIN, BurstTracker, type BurstCall } from './burst';
import { chainEndDiameter, corpseBurstDiameter, corpseFade, quietCommonDeaths, runePoints, swarmCall } from './swarm';
import { EXECUTE_BELOW, INS_PER_FRAME, brutalStar, insFamilyTint, leechPath } from './insigniaFx';
import { skillIcon } from '../ui/icons';
import { FEEL, FrameBudget, type FxEntry, HitStop, Trauma, shakeNoise, stepEffects } from './feel';
import { buildFxTextures, type FxTextures } from './fxtex';
import { HD_SHADE_FLOOR, SPRITE_SHADE_FLOOR, barTop, monsterTint, tierScale } from './monsterLook';
import { approach, edgeAlpha, mixColor } from './ambient';
import { ELEMENT_COLOR, RARITY_COLOR, TILE, buildRoom, buildRoomHD, buildSurround, buildSurroundHD, glowAlpha, hexNum, lightAt, lightLevel, shadeFor, type Light, type RoomKit } from './room';
import { EraAir, type AirTextures } from './atmosphere';
import { HERO_CLIPS, HERO_FACINGS, heroFrame, type HeroClip, type HeroFacing } from './heroAnim';
import { buildAtlas, type Atlas, type MonsterSkin } from './sprites';
import { fitViewport, panFocus, panOffset, roomRect } from './viewport';
import { isPortrait } from '../ui/layout';
import { DROP_REVEAL } from './dropLook';
import { BOOT_MONSTERS, EVENT_MONSTERS, KIT_ART, MONSTER_ALIAS, MONSTER_ART, NPC_ART, ZONE_ART, nextZone } from './zoneArt';
import { merchantFrame } from './merchantView';
import { MON_CLIPS, deathSeconds, monsterFrame, type MonClip, type MonCounts } from './monsterAnim';

/**
 * Arena de combate (PixiJS v8). Só desenha snapshots: nunca decide regra de jogo.
 * Resolução lógica 320x192 (sala 20x12 tiles de 16 px), escala inteira via CSS, filtro nearest.
 * Posições interpoladas entre frames (10/s); efeitos são sprites pré-desenhados reaproveitados em pool.
 */
/** Sprites de efeito desenhados (fundo preto, para somar luz). */
interface FxArt {
  slash: Texture; hit: Texture; beam: Texture; dust: Texture;
  /** Efeitos dos monstros (lote 16 do FLUX): garra, moedas do baú, bola de fogo, lança e espinhos de gelo, aviso no chão. */
  claw: Texture; coins: Texture; fireball: Texture; iceshard: Texture; icespikes: Texture; warn: Texture;
  /** Lâmina das Lâminas Espectrais (FLUX, lote 22), em cinza: o jogo tinge pelo elemento. */
  blade: Texture;
  /** Seta de "melhor que o equipado" sobre o drop, à mão em densidade HD, com cores próprias. */
  better: Texture;
  /** Explosão de brasa (FLUX local, lote 23): gatilhos de estouro e onda e o fim de cadeia, tingida pelo elo. */
  boom: Texture;
  /**
   * Frente F3b (lote24-votos): brasa guardada da Pira Adormecida, coluna de fogo da detonação, arco do bloqueio, chão
   * rachado (Passo Sísmico, Réplica; também os veios da Ruína em Cadeia na heroína) e estouro de sangue (Hemorragia).
   */
  brasa: Texture; pira: Texture; bloqueio: Texture; racha: Texture; sangue: Texture;
  /**
   * Lote A da F8 (lote26-casts), no lugar dos anéis e discos desenhados por código dos casts: onda de impacto e clarão
   * no chão (cinza, tingidos), estouro de linhas de força do Grito de Guerra (cinza), erupção de fúria do Libertar (cor
   * própria) e a aura de elite, raro e chefe no chão (cinza, tingida pelo tipo).
   */
  onda: Texture; clarao: Texture; grito: Texture; libertar: Texture; aura: Texture;
  /** Estrela do atordoado (à mão, ui/estrela-atordoado.png): três andam em elipse acima da cabeça, sem girar o sprite. */
  stunStar: Texture;
}
/** Objetos dos eventos em HD (baú fechado e aberto, santuário, fenda da Ruptura). */
interface EventArt { chestClosed: Texture; chestOpen: Texture; shrine: Texture; rift: Texture }

export const ARENA_W = 320;
export const ARENA_H = 192;
/**
 * Personagens em alta definição (PixelLab): 4 pixels do sprite por pixel lógico. O canvas renderiza na
 * resolução da tela (escala inteira × devicePixelRatio), então na escala 4 cada pixel do sprite é um pixel real.
 */
const HD = 4;
/** Pés da heroína na tela de 192 px do atlas (ver scripts/art/atlas.mjs). */
/** Ponto do pé no quadro da heroína (vem do atlas: o empacotador grava a âncora em cada quadro). */
const HERO_FOOT = (Object.values(heroiData.frames)[0] as { anchor?: { x: number; y: number } } | undefined)?.anchor ?? { x: 0.5, y: 1 };
const FRAME_MS = 100;
const ELEMENTS = ['phys', 'fire', 'cold', 'light'] as const;
const KIND_PARTICLE: Record<string, number> = {
  skeleton: 0xc4b896, imp: 0xc8382a, knight: 0x6a6378, wraith: 0xa8dcff, gargoyle: 0x8a869c, rupture_spawn: 0xc07af0,
  coffer_guard: 0xe8b84a, conjurer: 0xff8a3a, brood: 0xc07af0, jailer: 0xb0b0c8, frost_lady: 0xa8dcff, elder_gargoyle: 0x8a869c, forge_master: 0xf07a24,
  ember_lord: 0xffc04a, rupture_herald: 0xc07af0,
};
const MATERIAL_COLOR: Record<string, number> = { ascension: 0x7ad8ff, reforge: 0xf07a24, polish: 0x8ee07a, shard: 0xc07af0, gold: 0xffd84a };
const AURA: Record<number, number> = { 1: 0x5a8cff, 2: 0xffd84a, 3: 0xff4a3a };
/** Estrelas do atordoado: quantas e os raios da elipse acima da cabeça, em pixels lógicos. */
const STUN_STARS = 3;
const STUN_RX = 7;
const STUN_RY = 2;
/** Elite Conjurador (sala de enxame, F6): violeta no corpo, na aura e nas runas que giram nos pés dele. */
const CONJURER_AURA = 0xa050ff;
const CONJURER_RUNE = 0xc890ff;
/** Tinta do golpe por elemento (a arte do crescente é brasa; o tinto puxa para gelo ou raio). */
const EL_TINT: Record<string, number> = { fire: 0xffa060, cold: 0x9fdcff, light: 0xfff29a };

export interface ArenaOptions {
  reduceFx: () => boolean;
  /** Números de dano: todos, só críticos (e dano recebido) ou nenhum (Opções). */
  damageNumbers?: () => 'all' | 'crit' | 'off';
  /**
   * Intensidade dos efeitos (Opções, 0 a 1; padrão 1): opacidade dos efeitos de luz e da poeira e quantidade de
   * partículas. A heroína, os avisos de ameaça, o clarão no monstro atingido e os números não mudam.
   */
  fxIntensity?: () => number;
  testMode: boolean;
}

/**
 * Teto de efeitos vivos e de corpos. Com a aba escondida o navegador para de desenhar, mas os frames da simulação continuam
 * chegando (1 por segundo, com todos os eventos do segundo): sem teto, os efeitos e corpos se acumulavam sem fim (memória e
 * travamento na volta). Acima do teto, os mais antigos acabam na hora; o estouro da volta continua, com os mais novos.
 */
export const MAX_EFFECTS = 900;
/** Ângulo do arco na arte `fx/bloqueio.png` (o lado de fora do escudo para a direita = 0). */
const BLOCK_ART_ANGLE = 0;
/** Segundos de cada coluna de fogo da Pira Adormecida (depois do atraso da onda). */
const PILLAR_LIFE = 0.8;
export const MAX_CORPSES = 60;

/** Monstro em alta definição (atlas do PixelLab): clipes por direção desenhada, altura e largura lógicas. */
interface MonsterArt {
  clips: Record<MonClip, Partial<Record<HeroFacing, Texture[]>>>;
  counts: MonCounts;
  /** Escala da arte (o diabrete é desenhado um pouco menor que a heroína). */
  scale: number;
  h: number;
  w: number;
  foot: { x: number; y: number };
}

interface MonsterView {
  root: Container;
  body: Sprite;
  flash: Sprite;
  /** Barra de vida (raro, elite e campeão): nasce quando aparece; `barY` é a altura dela sobre a cabeça. */
  hp: { bg: Sprite; fill: Sprite } | null;
  barY: number;
  shadow: Sprite;
  aura: Sprite | null;
  /** Runas girando nos pés (só o Elite Conjurador). */
  rune: Container | null;
  /** Tinta do corpo (elite azulado, raro dourado, Conjurador violeta). */
  baseTint: number;
  /** Insígnias: recuo dobrado da Brutalidade até este instante, marca do Carrasco e atordoado no quadro anterior. */
  brutalUntil: number;
  skull: Sprite | null;
  stunPrev: boolean;
  /** Três estrelas do atordoado (à mão) andando em elipse acima da cabeça; nascem no primeiro atordoamento. */
  stun: Container | null;
  skin: MonsterSkin;
  /** Arte HD do tipo (null = sprite desenhado por código). */
  art: MonsterArt | null;
  /** Para onde olha (radianos), início do golpe em curso e se a preparação estava ativa no quadro anterior. */
  face: number; attackAt: number | null; windup: boolean;
  px: number; py: number; x: number; y: number;
  tier: number; size: number; seen: number;
  /** Congelado (a doença do frio no máximo): animação parada e gelo forte. */
  iced: boolean;
}

/** Brasa das bordas: textura de 1 px a cada 4 px lógicos (é um degradê), com `EDGE_MARGIN` para fora da sala. */
const EDGE_PX = 4;
const EDGE_MARGIN = TILE;
function emberEdgeTexture(w: number, h: number): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil((w + EDGE_MARGIN * 2) / EDGE_PX);
  canvas.height = Math.ceil((h + EDGE_MARGIN * 2) / EDGE_PX);
  const g = canvas.getContext('2d')!;
  const img = g.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const a = edgeAlpha((x + 0.5) * EDGE_PX - EDGE_MARGIN, (y + 0.5) * EDGE_PX - EDGE_MARGIN, w, h, EDGE_MARGIN, TILE * 3);
      img.data.set([255, 255, 255, Math.round(a * 255)], (y * canvas.width + x) * 4);
    }
  }
  g.putImageData(img, 0, 0);
  const tex = Texture.from(canvas);
  tex.source.scaleMode = 'linear';
  return tex;
}

/** Corpo de monstro tocando a morte depois de sair da simulação. */
interface Corpse { v: MonsterView; at: number; fast: boolean }

/**
 * Teto de efeitos pequenos por frame da simulação (estrela de golpe conta 1, estouro de morte comum conta 3). Com 200
 * monstros no Redemoinho eram ~200 estrelas e ~30 estouros por tick, criados e jogados fora: picos de coleta de lixo
 * com a CPU 4× mais lenta (R7 da reauditoria). 60 por tick ainda enche a tela de luz.
 */
const MINOR_FX_PER_FRAME = 60;
/**
 * Teto de efeitos de gatilho desenhados por frame (especificação de gatilhos, C6): acima dele, só os números aparecem.
 * O Redemoinho no rank 5 solta uma onda por abate; numa horda são dezenas por tick.
 */
export const TRIG_PER_FRAME = 24;
/**
 * Faíscas por frame da simulação (todas as fontes: golpe, morte, gatilho, Pira). Uma cadeia de 8 elos com as Insígnias
 * de cadeia soltava centenas num tick; acima disso a faísca a mais não se vê, só custa.
 */
export const SPARKS_PER_FRAME = 160;
/** Surgimentos de cria desenhados por quadro (a primeira leva da sala são 20 de uma vez). */
const BROOD_POPS_PER_FRAME = 12;
/** Raio do aviso de conjuração (tiles) enquanto o evento não traz o seu: as crias da F6 surgem de 0,5 a 2,7 tiles dele. */
const SWARM_WARN_TILES = 2.7;
/** Rótulos de fim de cadeia por frame (o maior primeiro). */
const CHAIN_LABELS_PER_FRAME = 2;

/** Cor do aro e do estouro na morte por tipo (elite azul, raro dourado; a mesma da aura no chão). */
const DEATH_RING: Record<number, number> = { 1: 0x7aa8ff, 2: 0xffd84a };


/**
 * O clarão do golpe é um sprite somado sobre o corpo. Apagado ele fica fora do desenho: só com alfa 0, o Pixi o mantinha
 * no lote e o modo aditivo quebrava o lote duas vezes por monstro (~340 chamadas por quadro numa horda, contra ~20).
 */
function setFlash(v: MonsterView, alpha: number): void {
  v.flash.alpha = alpha;
  v.flash.visible = alpha > 0;
}

/** Várias texturas de uma vez, pelo mesmo nome das chaves: os pedidos saem juntos. */
async function loadAll<K extends string>(urls: Record<K, string>): Promise<Record<K, Texture>> {
  const entries = await Promise.all((Object.keys(urls) as K[]).map(async (k) => [k, await Assets.load<Texture>(urls[k])] as const));
  return Object.fromEntries(entries) as Record<K, Texture>;
}

function monsterArtOf(sheet: Spritesheet, scale: number): MonsterArt {
  const clips = {} as MonsterArt['clips'];
  const counts = {} as MonCounts;
  for (const clip of MON_CLIPS) {
    clips[clip] = {};
    counts[clip] = {};
    for (const dir of HERO_FACINGS) {
      const frames = sheet.animations[`${clip}/${dir}`];
      if (frames?.length) { clips[clip][dir] = frames; counts[clip][dir] = frames.length; }
    }
  }
  const ref = clips.andar.south?.[0];
  if (!ref) throw new Error('atlas de monstro sem andar/south');
  const data = sheet.data.frames[Object.keys(sheet.data.frames)[0]!] as { anchor?: { x: number; y: number } };
  const foot = data.anchor ?? { x: 0.5, y: 1 };
  const top = ref.trim?.y ?? 0;
  return {
    clips, counts, scale, foot,
    h: ((foot.y * ref.orig.height - top) / HD) * scale,
    w: (ref.frame.width / HD) * scale,
  };
}

interface Effect extends FxEntry {
  obj: Container | null;
}

class Pool<T extends Container> {
  private readonly free: T[] = [];
  constructor(private readonly parent: Container, private readonly make: () => T) {}
  take(): T {
    const o = this.free.pop() ?? this.make();
    if (o.parent !== this.parent) this.parent.addChild(o);
    o.visible = true;
    o.alpha = 1;
    o.rotation = 0;
    o.scale.set(1);
    return o;
  }
  give(o: T): void {
    o.visible = false;
    this.free.push(o);
  }
}

type HeroClips = Record<HeroClip, Record<HeroFacing, Texture[]>>;

/** Multiplica uma cor 0xRRGGBB por um brilho 0..1 (tinta de luz). */
/** Produto de duas cores (cada canal multiplicado). */
function mixTint(a: number, b: number): number {
  const ch = (sh: number) => Math.round((((a >> sh) & 255) * ((b >> sh) & 255)) / 255);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

function mulTint(color: number, m: number): number {
  const k = Math.max(0, Math.min(1, m));
  const r = Math.round(((color >> 16) & 255) * k), g = Math.round(((color >> 8) & 255) * k), b = Math.round((color & 255) * k);
  return (r << 16) | (g << 8) | b;
}

/** Clipes da heroína a partir do atlas (o teste do atlas garante que todos existem). */
function heroClipsOf(sheet: Spritesheet): HeroClips {
  const out = {} as HeroClips;
  for (const clip of HERO_CLIPS) {
    out[clip] = {} as Record<HeroFacing, Texture[]>;
    for (const dir of HERO_FACINGS) {
      const frames = sheet.animations[`${clip}/${dir}`];
      if (!frames?.length) throw new Error(`atlas da heroína sem ${clip}/${dir}`);
      out[clip][dir] = frames;
    }
  }
  return out;
}

/** Buscas de lugar sem sucesso por quadro antes de o golpe comum desistir sem procurar. */
const NO_ROOM_MAX = 3;

/** Ruído fixo 0–1 a partir de uma posição e de um índice (desenho estável de quadro a quadro, sem sorteio). */
function stableNoise(x: number, y: number, k: number): number {
  const h = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453;
  return h - Math.floor(h);
}

export class Arena {
  private readonly app: Application;
  private readonly atlas: Atlas;
  private readonly fx: FxTextures;
  private readonly world = new Container();
  private readonly floor = new Sprite();
  private readonly decor = new Container();
  private readonly ground = new Container();
  private readonly shadows = new Container();
  /** Poeira, névoa e manchas no chão com mistura normal (a poeira somada como luz sumia no chão claro do gelo). */
  private readonly dust = new Container();
  private readonly entities = new Container();
  private readonly shots = new Container();
  private readonly dark = new Sprite();
  private readonly lightAdd = new Container();
  /** Avisos no chão: acima da escuridão da sala (perigo lê com ou sem luz), abaixo dos personagens. */
  private readonly warnings = new Container();
  private readonly roomGlow = new Sprite();
  private readonly fxAdd = new Container();
  private readonly numbers = new Container();
  /** Sinais com cor própria, acima da luz somada. */
  private readonly signs = new Container();
  /** Posição desenhada da heroína (interpolada): os efeitos presos nela seguem o que se vê, não o destino. */
  private heroPx = 0; private heroPy = 0;
  /** Relógio das brasas e gotas da Marca e da Febre em volta da heroína. */
  private modeSparkT = 0;
  /** Relógio das partículas das doenças nela. */
  private ailSparkT = 0;
  /** Números de golpe vivos (onde nasceram, última soma, grupo, valor, elo e cor): somas por alvo e por aglomerado. */
  private recentNumbers: { x: number; y: number; t: number; kind: NumberKind; c: Container; v: number; depth: number; color: string; suffix: string }[] = [];
  private liveNumbers = 0;
  /** Trajetória de cada número na tela (subida, escala), para o número novo nascer fora do caminho dos outros. */
  private readonly tracks = new Map<Container, NumberTrack>();
  /** Golpes comuns que não acharam lugar neste quadro. */
  private noRoom = 0;
  private recentInfo: { x: number; y: number; t: number }[] = [];
  private readonly fade = new Sprite(Texture.WHITE);
  /** Clarão branco somado na tela inteira (morte de chefe; desligado em "reduzir tremidas e flashes"). */
  private readonly screenFlash = new Sprite(Texture.WHITE);
  /** Fundo em volta da sala: o próprio chão, escurecido e desfocado (a masmorra continua na penumbra). */
  private readonly backdrop = new TilingSprite({ texture: Texture.EMPTY, width: 1, height: 1 });
  /** Onde a sala começa dentro do canvas (pixels lógicos) e o tamanho lógico do canvas. */
  private ox = 0; private oy = 0; private lw: number = ARENA_W; private lh: number = ARENA_H;
  /** Resolução do canvas (escala × devicePixelRatio) e px de arte por px lógico da sala atual (1 ou 4). */
  private res = 1; private roomHd = 1;
  /** Pixels de tela (CSS) por pixel lógico da sala: 1× ou 2× no celular em pé (ver fitViewport). */
  private viewScale = 1;
  /** Celular em pé: a sala é mais larga que a tela e a câmera segue a heroína. */
  private pan = false;
  /** Chefe vivo na sala (px da sala, interpolado), para a câmera do celular em pé enquadrar os dois; null sem chefe. */
  private bossPx: number | null = null;
  private readonly monsters = new Map<number, MonsterView>();
  private corpses: Corpse[] = [];
  /** Arte por zona carregada sob demanda (render/zoneArt.ts): kits por paleta, atlas e arte por monstro. */
  private readonly kits: Record<string, RoomKit> = {};
  private readonly monsterSheets: Record<string, Spritesheet> = {};
  private readonly monsterArt: Record<string, MonsterArt> = {};
  private readonly loads = new Map<string, Promise<void>>();
  private lastRoom: { view: RoomView; key: string } | null = null;
  private zoneNow = '';
  private readonly effects: Effect[] = [];
  private readonly sparkPool: Pool<Sprite>;
  private readonly addPool: Pool<Sprite>;
  private readonly signPool: Pool<Sprite>;
  /** Efeitos escuros (sangue, estrela da Brutalidade) em mistura normal por cima dos personagens: somar cor escura não aparece. */
  private readonly darkPool: Pool<Sprite>;
  private readonly groundPool: Pool<Sprite>;
  private readonly warnPool: Pool<Sprite>;
  /** Luz no chão, embaixo dos personagens (chão rachado do Passo Sísmico e da Réplica). */
  private readonly groundAdd = new Container();
  private readonly groundAddPool: Pool<Sprite>;
  private readonly numberPool: Pool<Container>;
  /** Sprites de algarismo livres (reaproveitados entre números). */
  private readonly glyphPool: Sprite[] = [];
  /** Efeitos pequenos deste frame (estrela de golpe, estouro de morte comum): teto por frame numa horda. */
  private readonly minorFx = new FrameBudget(MINOR_FX_PER_FRAME);
  /** Efeitos de gatilho e rótulos de cadeia desenhados neste frame (tetos por frame). */
  private readonly trigFx = new FrameBudget(TRIG_PER_FRAME);
  private readonly sparkFx = new FrameBudget(SPARKS_PER_FRAME);
  private readonly chainLabels = new FrameBudget(CHAIN_LABELS_PER_FRAME);
  private readonly shotPool: Pool<Sprite>;
  private readonly dustPool: Pool<Sprite>;
  /** Rastro da heroína no Salto (cópias que somem), na camada dos projéteis. */
  private readonly trailPool: Pool<Sprite>;
  private trailT = 0;
  /** Névoa da Febre de Sangue em volta dos pés enquanto o buff dura. */
  private readonly feverMist = new Sprite();
  /** Marca do ponto de queda do Salto (a mira no chão encolhe até a heroína cair). */
  private readonly leapMark = new Sprite();
  private leapTarget: { x: number; y: number; at: number } | null = null;
  /** Cor da Marca Desperta em curso (fogo ou, no marco do raio, amarelo). */
  private awakenColor = 0xff7a2a;
  private shotsInUse: Sprite[] = [];
  private groundInUse: Sprite[] = [];
  private warnInUse: Sprite[] = [];
  /** Barreira da Emboscada: por cima da escuridão da sala (camada de luz), para ser lida de longe. */
  private readonly barrierPool: Pool<Sprite>;
  private barrierInUse: Sprite[] = [];
  private readonly hero = new Container();
  private readonly heroBody = new Sprite();
  private readonly heroClips: HeroClips;
  private readonly heroCounts: Record<HeroClip, number>;
  /** Início do golpe recebido e da morte, no relógio da arena (para tocar os clipes uma vez). */
  private heroHurtAt: number | null = null;
  private heroDeadAt: number | null = null;
  /** Skill do golpe atual e quando ele começou (o giro do Redemoinho roda em laço a partir daí). */
  private heroCastSkill: string | null = null;
  private heroCastAt: number | null = null;
  /** Clipe que a heroína tocou no último quadro (o teste de navegador confere o golpe de cada skill). */
  private heroClipNow: HeroClip = 'parada';
  private readonly heroShadow: Sprite;
  /** Mercador Errante (atlas do lote B da F8): parado e aceno, só ao sul. Até o atlas chegar, a pilha de moedas. */
  private merchantArt: { sheet: Spritesheet; idle: Texture[]; greet: Texture[] } | null = null;
  private readonly merchant = new Sprite();
  private readonly merchantShadow: Sprite;
  /** Tempo da arena em que a heroína chegou ao Mercador (o aceno toca uma vez a partir daí). */
  private merchantGreetAt: number | null = null;
  /** Aro da aura ligada (Pele de Ferro): gira devagar nos pés da heroína enquanto a aura estiver equipada. */
  private readonly heroAura: Sprite;
  /** Contorno escuro do aro (o aro claro some no chão de gelo sem ele). */
  private readonly heroAuraShade: Sprite;
  private auraOn: string | null = null;
  private readonly heroLight: Sprite;
  /** Luz quente que a heroína carrega: brilho em volta dela e tinta dos personagens perto (rooms.json → heroLight). */
  private readonly heroLamp: Light = { x: 0, y: 0, r: 52, i: 0.3, color: '#ffb46a', kind: 'torch', fall: 2 };
  /** Ar da Era: cinza caindo, brasas subindo e fumaça em volta da sala (render/atmosphere.ts). */
  private readonly air: EraAir;
  /** A heroína por cima dos próprios efeitos, contorno no pico e brilhos no corpo (render/heroOverlay.ts). */
  private readonly overlay: HeroOverlay;
  /** Pira Adormecida: brasas guardadas no chão (estado do quadro) e o que detonou neste quadro (pares x, y). */
  private readonly pyre: PyreField;
  private readonly framePyre: number[] = [];
  /** Gatilhos do quadro, desenhados juntos no fim (agrupados) e quantos chegaram desde o início (vitrine e banco). */
  private readonly frameTrigs: Extract<FrameFx, { t: 'trig' }>[] = [];
  /** Insígnias: efeitos no quadro, último golpe principal (de onde sai a linha da Corrente) e até quando a heroína tem o
   * Carrasco e o Impacto em alguma skill (marcas nos monstros). */
  private readonly insFx = new FrameBudget(INS_PER_FRAME);
  private insMain: { x: number; y: number } | null = null;
  private execUntil = 0;
  private stunInsUntil = 0;
  private stunRings = 0;
  /** O estouro em massa deste quadro cala os estouros pequenos das mortes comuns. */
  private quietDeaths = false;
  /** Corpos que entraram neste quadro (com estouro médio ou completo, somem logo: um estouro, não uma pilha). */
  private frameCorpses: Corpse[] = [];
  /** Até quando (relógio da arena) o chefe está morrendo: a coluna de luz e o drop esperam o clipe acabar. */
  private bossDyingUntil = 0;
  /** Onde o chefe caiu (px da sala): a câmera do celular em pé segue enquadrando a morte dele até ela acabar. */
  private bossDeathPx = 0;
  /** Sala de enxame: conjuração com crias neste quadro, crias mortas desde o início da sala e se ela está ativa. */
  private broodNow = false;
  private swarmKills = 0;
  private swarmOn = false;
  private trigMerged = 0;
  private pyreCount = 0;
  private pyreSparkT = 0;
  /** Votos da heroína (marcas no corpo, bloqueio do Bastião, golpe da Mão Firme). */
  private readonly vowMarks: VowMarks;
  private vowSet: ReadonlySet<string> = new Set();
  private vowKey = '';
  /** Nível da heroína no quadro anterior (0 antes do primeiro): quantos níveis o "+N" mostra. */
  private heroLevel = 0;
  /** Bloqueios desenhados (o arco do escudo vive 0,3 s, no máximo um a cada 0,1 s) e o último. */
  private blockCount = 0;
  private blockAt = -Infinity;
  private hx = 0; private hy = 0; private hpx = 0; private hpy = 0;
  private cur: FrameSnapshot | null = null;
  private frameAt = 0;
  private frameStamp = 0;
  private kinds: string[] = [];
  private roomKey = '';
  private roomTextures: Texture[] = [];
  private lights: { light: Light; glow: Sprite; flame: Sprite | null; seed: number; base: number }[] = [];
  private roomLights: Light[] = [];
  private ambient = 1;
  /** Cor de ambiente da sala: a do bioma, puxada para brasa pelo calor do Fervor (que muda aos poucos). */
  private biomeTint = 0xffffff;
  private emberTint = 0xffffff;
  private heatSeconds = 1;
  private heatTarget = 0;
  private heat: number | null = null;
  private heatMax = 1;
  private edgeAlphaMax = 0;
  /** Brasa nas bordas e paredes, somada: cresce com o Fervor. */
  private readonly emberEdge = new Sprite(Texture.EMPTY);
  /** Tremida por trauma (soma por evento, decai) e pausa de impacto (render/feel.ts). */
  private readonly trauma = new Trauma();
  private readonly stop = new HitStop();
  /** Câmera lenta curta depois da morte de chefe (segundos reais que faltam). */
  private slowmo = 0;
  /** Golpes da heroína neste frame: crítico só pausa a tela quando acerta poucos (numa horda, não trava). */
  private frameHeroHits = 0;
  /** Trauma somado desde o começo (só para os testes conferirem quanto cada evento tremeu). */
  private kicked = 0;
  /** Recarga da tremida por fonte (Estouro, Revide, morte de elite e raro). */
  private readonly kickReady = new Map<string, number>();
  /** Mortes neste frame: elite e raro só pausam a tela quando morrem poucos de uma vez. */
  private frameDeaths = 0;
  /** Estouro em massa relativo à build (render/burst.ts) e ícones das skills para o crédito no centro do estouro. */
  private readonly bursts = new BurstTracker();
  private readonly icons = new Map<string, Texture | null>();
  /** Última skill que a heroína lançou (crédito do estouro). */
  private lastSkill: string | null = null;
  /** Estouros por tratamento desde o começo (a vitrine e o banco contam a frequência de cada um). */
  private readonly burstCount = { none: 0, light: 0, medium: 0, full: 0 };
  /** Mortes guardadas enquanto a aba está escondida (o estouro da volta) e onde foi a última leva. */
  private hiddenDeaths = 0;
  private hiddenAt: { x: number; y: number } | null = null;
  /** Último contragolpe com clarão (o bloqueio que revida pode disparar muitos seguidos). */
  private counterFxAt = -Infinity;
  /** Reforço da luz da heroína (subida de nível), decai. */
  private lightBoost = 0;
  /** Objetos dos eventos em HD (carregados no create; sem eles, os desenhados em código). */
  eventArt: Readonly<EventArt> | null = null;
  /** Marca em brasa nas portas e no altar do chefe (brandMark.ts); entra depois de carregar a arte. */
  private marks: BrandMarks | null = null;
  /** Abates em sequência (janela curta) para o contador "x12" sobre o herói. */
  private streak = 0;
  private streakT = 0;
  private streakShown = 0;
  /** Segundos em que o contador de combo fica escondido (o estouro completo mostra o seu "×N"). */
  private streakHideT = 0;
  private readonly streakLabel = new Container();
  /** Selo do estouro completo (ícone da skill + "×N" na moldura do kit), preso acima da heroína enquanto dura. */
  private badge: Container | null = null;
  /** "×N" soltos vivos (estouro médio, fim de cadeia, fim de enxame), para o selo e o próximo estouro saberem deles. */
  private readonly comboLabels = new Map<Container, 'burst' | 'chain' | 'swarm'>();
  private badgeRise = 0;
  private badgeFrame: Texture | null = null;
  /** Manchas no chão até a sala acabar (a horda deixa o registro da luta; ver stains.ts). */
  private readonly stains: StainField;
  private readonly stainTex: Texture;
  private stainsBig = 0;
  private time = 0;
  private readonly rng: Rng;
  private readonly observer: ResizeObserver;
  /** Correção da conta de tamanho da aura (escrita para o disco de 64 px por código) para o desenho do FLUX. */
  private readonly auraK: number;

  private constructor(app: Application, private readonly host: HTMLElement, private readonly opts: ArenaOptions, private readonly heroSheet: Spritesheet,
    /** Efeitos desenhados (FLUX local + pixelate, fundo preto: somam luz no fxAdd). Ver docs/arte.md → Efeitos. */
    private readonly fxArt: Readonly<FxArt>, airArt: AirTextures) {
    this.app = app;
    this.heroClips = heroClipsOf(heroSheet);
    this.heroCounts = Object.fromEntries(HERO_CLIPS.map((c) => [c, this.heroClips[c].south.length])) as Record<HeroClip, number>;
    this.rng = new Rng(opts.testMode ? 7 : (Date.now() & 0xffffffff));
    this.atlas = buildAtlas();
    this.fx = buildFxTextures();
    this.auraK = castArtScale(fxArt.aura.width, CAST_ART_SPAN.aura);
    for (const blendAdd of [this.lightAdd, this.fxAdd]) blendAdd.blendMode = 'add';
    this.air = new EraAir(airArt, this.rng);
    this.overlay = new HeroOverlay(heroSheet.textureSource);
    this.pyre = new PyreField({ ember: fxArt.brasa, glow: this.atlas.glow }, TILE);
    this.stainTex = stainTexture(fxArt.sangue);
    this.stains = new StainField(this.stainTex, () => this.opts.reduceFx());
    // Moldura do selo do estouro (a célula da bolsa, a mesma do kit), em pixel duro.
    void Assets.load<Texture>(celulaUrl).then((t) => { t.source.scaleMode = 'nearest'; this.badgeFrame = t; }).catch(() => undefined);
    this.vowMarks = new VowMarks(heroSheet.textureSource, fxArt.racha, fxArt.brasa, (t) => this.overlay.silhouette(t));
    // Personagens acima da escuridão e do brilho da sala: a luz chega a eles por tinta (shadeAt).
    // Fumaça embaixo da sala (só aparece fora dela); cinza e brasas por cima dos personagens.
    this.world.addChild(this.air.smoke, this.floor, this.decor, this.ground, this.shadows, this.dust, this.dark, this.lightAdd, this.pyre.layer, this.groundAdd, this.warnings, this.entities, this.shots,
      this.air.ash, this.air.embers, this.fxAdd, this.signs, this.overlay.top, this.numbers, this.streakLabel);
    this.lightAdd.addChild(this.roomGlow, this.emberEdge);
    this.emberEdge.texture = emberEdgeTexture(ARENA_W, ARENA_H);
    this.emberEdge.position.set(-EDGE_MARGIN, -EDGE_MARGIN);
    this.emberEdge.scale.set(EDGE_PX);
    this.emberEdge.visible = false;
    // Manchas logo depois da luz da sala, multiplicando: escurecem o chão já iluminado sem mudar o matiz. Embaixo da luz
    // somada, o chão escurecido ficava só com o laranja dela e o acúmulo lia como aura (revisão da coordenação).
    this.world.addChildAt(this.stains.layer, this.world.getChildIndex(this.lightAdd) + 1);
    this.fade.tint = 0x050208;
    this.fade.alpha = 0;
    // Rocha fora da sala bem apagada (a fumaça do ar da Era cobre a grade dos blocos); a vinheta do CSS escurece
    // rumo à beira da tela.
    this.backdrop.tint = 0x44404c;
    this.screenFlash.blendMode = 'add';
    this.screenFlash.alpha = 0;
    app.stage.addChild(this.backdrop, this.world, this.screenFlash, this.fade);

    // Partículas: estrela de luz pequena (arte), não mais o quadradinho desenhado em código.
    this.sparkPool = new Pool(this.fxAdd, () => {
      const sp = new Sprite(this.fxArt.hit);
      sp.anchor.set(0.5);
      sp.scale.set(5 / this.fxArt.hit.width);
      return sp;
    });
    this.addPool = new Pool(this.fxAdd, () => new Sprite());
    this.signPool = new Pool(this.signs, () => new Sprite());
    this.groundPool = new Pool(this.ground, () => new Sprite());
    this.warnPool = new Pool(this.warnings, () => new Sprite());
    this.barrierPool = new Pool(this.lightAdd, () => new Sprite());
    this.groundAdd.blendMode = 'add';
    this.groundAddPool = new Pool(this.groundAdd, () => new Sprite());
    this.shotPool = new Pool(this.shots, () => new Sprite());
    this.dustPool = new Pool(this.dust, () => new Sprite());
    this.trailPool = new Pool(this.shots, () => new Sprite());
    this.darkPool = new Pool(this.shots, () => new Sprite());
    this.feverMist.anchor.set(0.5);
    this.feverMist.visible = false;
    this.leapMark.anchor.set(0.5);
    this.leapMark.visible = false;
    this.dust.addChild(this.feverMist, this.leapMark);
    this.numberPool = new Pool(this.numbers, () => new Container());

    this.heroShadow = new Sprite(this.atlas.shadow);
    this.heroShadow.anchor.set(0.5);
    this.shadows.addChild(this.heroShadow);
    this.merchantShadow = new Sprite(this.atlas.shadow);
    this.merchantShadow.anchor.set(0.5);
    this.merchantShadow.scale.set(1.3);
    this.merchantShadow.visible = false;
    this.shadows.addChild(this.merchantShadow);
    this.merchant.visible = false;
    this.entities.addChild(this.merchant);
    this.heroAuraShade = new Sprite(this.fx.ring);
    this.heroAuraShade.anchor.set(0.5);
    this.heroAuraShade.tint = 0x1a2234;
    this.heroAuraShade.visible = false;
    this.heroAura = new Sprite(this.fx.ring);
    this.heroAura.anchor.set(0.5);
    this.heroAura.tint = 0xd8e8ff;
    this.heroAura.visible = false;
    this.shadows.addChild(this.heroAuraShade, this.heroAura);
    this.heroBody.texture = this.heroClips.parada.south[0] ?? Texture.EMPTY;
    this.heroBody.anchor.set(HERO_FOOT.x, HERO_FOOT.y);
    this.heroBody.scale.set(1 / HD);
    this.hero.addChild(this.overlay.aura, this.vowMarks.back, this.heroBody, this.vowMarks.front);
    this.entities.addChild(this.hero);
    this.heroLight = new Sprite(this.atlas.glow);
    this.heroLight.anchor.set(0.5);
    // Luz que a heroína carrega: quente e discreta, como tocha (o azul forte de antes parecia uma aura mágica).
    this.heroLight.tint = 0xffb46a;
    this.heroLight.alpha = 0.14;
    this.heroLight.scale.set(2.6);
    this.lightAdd.addChild(this.heroLight);

    host.appendChild(app.canvas);
    app.canvas.classList.add('arena-canvas');
    app.canvas.setAttribute('aria-hidden', 'true');
    this.observer = new ResizeObserver(() => this.fit());
    this.observer.observe(host);
    this.fit();
    app.ticker.add(this.update, this);
  }

  static async create(host: HTMLElement, opts: ArenaOptions): Promise<Arena> {
    TextureStyle.defaultOptions.scaleMode = 'nearest';
    const app = new Application();
    await app.init({
      width: ARENA_W, height: ARENA_H, background: '#07040b', antialias: false, resolution: 1, roundPixels: true,
      preference: 'webgl',
    });
    // Tudo o que a abertura usa é pedido de uma vez: em série, cada imagem pagava a latência da rede (40 idas e voltas).
    const marks = loadAll({ door: markDoorColdUrl, doorLit: markDoorSheetUrl, altar: markAltarColdUrl, altarLit: markAltarSheetUrl });
    const [heroTexture, fxArt, airArt, ev, mark] = await Promise.all([
      Assets.load<Texture>(heroiUrl),
      loadAll({
        slash: fxSlashUrl, hit: fxHitUrl, beam: fxBeamUrl, dust: fxDustUrl, claw: fxClawUrl, coins: fxCoinsUrl,
        fireball: fxFireballUrl, iceshard: fxIceshardUrl, icespikes: fxIcespikesUrl, warn: fxWarnUrl, blade: fxBladeUrl,
        boom: fxBoomUrl, brasa: fxBrasaUrl, pira: fxPiraUrl, bloqueio: fxBloqueioUrl, racha: fxRachaUrl, sangue: fxSangueUrl,
        better: setaMelhorUrl, onda: fxOndaUrl, clarao: fxClaraoUrl, grito: fxGritoUrl, libertar: fxLibertarUrl,
        aura: fxAuraUrl, stunStar: stunStarUrl,
      }),
      loadAll({ ash: fxAshUrl, ember: fxEmberUrl, smoke: fxSmokeUrl }),
      loadAll({ chestClosed: evChestUrl, chestOpen: evChestOpenUrl, shrine: evShrineUrl, rift: evRiftUrl }),
      marks,
    ]);
    const heroSheet = new Spritesheet({ texture: heroTexture, data: heroiData as SpritesheetData });
    await heroSheet.parse();
    // Luz somada fica melhor suavizada (o pixel da arte já vem reduzido). A estrela do atordoado (pixel art em densidade
    // HD) segue a regra dos sprites no redimensionamento: nítida na escala múltipla de 4, suavizada fora dela.
    for (const t of Object.values(fxArt)) t.source.scaleMode = 'linear';
    for (const t of Object.values(airArt)) t.source.scaleMode = 'linear';
    const arena = new Arena(app, host, opts, heroSheet, fxArt, airArt);
    for (const t of Object.values(ev)) t.source.scaleMode = 'nearest';
    arena.eventArt = ev;
    for (const t of Object.values(mark)) t.source.scaleMode = 'nearest';
    arena.attachMarks({
      door: { cold: mark.door, frames: sliceSheet(mark.doorLit) },
      altar: { cold: mark.altar, frames: sliceSheet(mark.altarLit) },
    });
    // Antes da primeira tela, só o que a primeira sala usa. O resto da zona 1, os monstros de evento e o Mercador vêm em
    // segundo plano; as outras zonas, quando a sala delas aparece (ou pré-carregadas).
    await Promise.all([arena.loadKit(ZONE_ART.z1!.palette), ...BOOT_MONSTERS.map((k) => arena.loadMonsterArt(k))]);
    const rest = Promise.all([arena.loadZone('z1'), ...EVENT_MONSTERS.map((k) => arena.loadMonsterArt(k)), arena.loadMerchantArt()]);
    // No modo de teste espera tudo: capturas e testes não dependem da corrida com a rede.
    if (opts.testMode) await rest;
    return arena;
  }

  /** Busca a arte de uma zona (kit da sala e monstros). Pode ser chamada várias vezes: carrega uma vez só. */
  loadZone(zone: string): Promise<void> {
    const art = ZONE_ART[zone];
    if (!art) return Promise.resolve();
    return Promise.all([this.loadKit(art.palette), ...art.monsters.map((k) => this.loadMonster(k))]).then(() => undefined);
  }

  private gone = false;

  private once(key: string, job: () => Promise<void>): Promise<void> {
    let p = this.loads.get(key);
    if (!p) {
      // Arte em segundo plano pode chegar depois de a arena sair: aí não há o que avisar.
      p = job().catch((e: unknown) => { if (!this.gone) console.error(`arte ${key}:`, e); });
      this.loads.set(key, p);
    }
    return p;
  }

  private loadKit(palette: string): Promise<void> {
    const src = KIT_ART[palette];
    if (!src) return Promise.resolve();
    return this.once(`kit:${palette}`, async () => {
      const image = new Image();
      image.src = src.url;
      await image.decode();
      this.kits[palette] = { data: src.data, image };
      // A sala atual era desta paleta e foi montada sem o kit: troca só a arte dela por HD, sem refazer a sala viva
      // (os monstros, os corpos e as manchas ficam; refazer apagava tudo isso no meio da luta).
      const last = this.lastRoom;
      if (last && last.view.palette === palette) this.setRoom(last.view, true);
    });
  }

  /** Carrega o atlas do Mercador Errante (evento de qualquer zona: entra com a zona 1). */
  loadMerchantArt(): Promise<void> {
    return this.once('npc:merchant', async () => {
      const src = NPC_ART.merchant;
      const sheet = new Spritesheet({ texture: await Assets.load<Texture>(src.url), data: src.data as SpritesheetData });
      await sheet.parse();
      sheet.textureSource.scaleMode = this.res % HD === 0 ? 'nearest' : 'linear';
      const idle = sheet.animations['parado/south'];
      const greet = sheet.animations['aceno/south'];
      if (!idle?.length || !greet?.length) throw new Error('atlas do Mercador sem parado/south ou aceno/south');
      const foot = (sheet.data.frames[Object.keys(sheet.data.frames)[0]!] as { anchor?: { x: number; y: number } }).anchor ?? { x: 0.5, y: 1 };
      this.merchant.anchor.set(foot.x, foot.y);
      this.merchant.scale.set(1 / HD);
      this.merchantArt = { sheet, idle, greet };
    });
  }

  /** Carrega o atlas de um monstro (os de evento entram com a zona 1). */
  loadMonsterArt(kind: string): Promise<void> { return this.loadMonster(kind); }

  private loadMonster(kind: string): Promise<void> {
    const alias = MONSTER_ALIAS[kind];
    if (alias) {
      return this.loadMonster(alias.of).then(() => {
        const sheet = this.monsterSheets[alias.of];
        if (sheet) {
          this.monsterSheets[kind] = sheet;
          this.monsterArt[kind] = monsterArtOf(sheet, alias.scale);
        }
      });
    }
    const src = MONSTER_ART[kind];
    if (!src) return Promise.resolve();
    return this.once(`mon:${kind}`, async () => {
      // O JSON de quem não está na abertura vem junto com a imagem (zoneArt).
      const lazy = typeof src.data === 'function' ? (src.data as () => Promise<{ default: unknown }>) : null;
      const [texture, data] = await Promise.all([Assets.load<Texture>(src.url), lazy ? lazy().then((m) => m.default) : src.data]);
      const sheet = new Spritesheet({ texture, data: data as SpritesheetData });
      await sheet.parse();
      sheet.textureSource.scaleMode = this.res % HD === 0 ? 'nearest' : 'linear';
      this.monsterSheets[kind] = sheet;
      this.monsterArt[kind] = monsterArtOf(sheet, src.scale);
    });
  }

  /**
   * A sala fica inteira, centrada e em escala inteira (pixel nítido); o canvas cobre a janela toda e renderiza
   * nessa escala (× devicePixelRatio), para os personagens HD mostrarem o detalhe. A sobra recebe o fundo.
   */
  private fit(): void {
    const w = this.host.clientWidth || ARENA_W;
    const h = this.host.clientHeight || ARENA_H;
    const dpr = window.devicePixelRatio || 1;
    this.pan = isPortrait(window.innerWidth, window.innerHeight);
    const v = fitViewport(w, h, ARENA_W, ARENA_H, this.roomHd / dpr, this.pan ? 'pan' : 'contain');
    const res = v.scale * dpr;
    this.viewScale = v.scale;
    this.app.renderer.resize(v.logicalW, v.logicalH, res);
    // Pixel do sprite cai em pixel inteiro só quando a resolução é múltipla de HD; fora disso, suaviza.
    this.res = res;
    this.heroSheet.textureSource.scaleMode = res % HD === 0 ? 'nearest' : 'linear';
    this.overlay.setScaleMode(res % HD === 0 ? 'nearest' : 'linear');
    this.vowMarks.setScaleMode(res % HD === 0 ? 'nearest' : 'linear');
    for (const sh of Object.values(this.monsterSheets)) sh.textureSource.scaleMode = res % HD === 0 ? 'nearest' : 'linear';
    if (this.merchantArt) this.merchantArt.sheet.textureSource.scaleMode = res % HD === 0 ? 'nearest' : 'linear';
    // A estrela do atordoado é pixel art em densidade HD como os sprites: em nearest fora da escala inteira, virava pontinhos.
    this.fxArt.stunStar.source.scaleMode = res % HD === 0 ? 'nearest' : 'linear';
    // A seta é pixel art em densidade HD como os sprites: em nearest fora da escala inteira, perde linhas.
    this.fxArt.better.source.scaleMode = res % HD === 0 ? 'nearest' : 'linear';
    this.applyRoomFilter();
    this.app.canvas.style.width = `${w}px`;
    this.app.canvas.style.height = `${h}px`;
    this.ox = this.pan ? panOffset(panFocus(this.hx * TILE, this.bossPx, v.logicalW), v.logicalW, ARENA_W) : v.offsetX;
    this.oy = v.offsetY; this.lw = v.logicalW; this.lh = v.logicalH;
    this.world.position.set(this.ox, this.oy);
    this.fade.width = this.lw;
    this.fade.height = this.lh;
    this.screenFlash.width = this.lw;
    this.screenFlash.height = this.lh;
    this.layoutBackdrop();
    this.air.setView({ x: -this.ox, y: -this.oy, w: this.lw, h: this.lh });
    // A vinheta (CSS, .arena-host::after) parte das quinas da sala (com a câmera, a sala cobre a tela: sem vinheta).
    const r = this.pan ? { x: 0, y: 0, w: w * 2, h: h * 2 } : roomRect(v, ARENA_W, ARENA_H);
    this.host.style.setProperty('--sala-cx', `${r.x + r.w / 2}px`);
    this.host.style.setProperty('--sala-cy', `${r.y + r.h / 2}px`);
    this.host.style.setProperty('--sala-w', `${r.w}px`);
    this.host.style.setProperty('--sala-h', `${r.h}px`);
  }

  /** Rocha cobrindo o canvas inteiro, alinhada à sala (continua sem emenda pela borda e pelo miolo da muralha). */
  private layoutBackdrop(): void {
    this.backdrop.setSize(Math.ceil(this.lw), Math.ceil(this.lh));
    this.backdrop.tilePosition.set(this.ox, this.oy);
  }

  /**
   * Só o chão (com paredes e adereços) e a borda de fora mudam de cor; a brasa do Fervor é somada nas bordas, abaixo dos
   * personagens. Heroína, monstros, números e efeitos não mudam.
   */
  private applyAmbient(): void {
    const tint = mixColor(this.biomeTint, this.emberTint, this.heat ?? 0);
    this.floor.tint = tint;
    this.backdrop.tint = tint;
    this.emberEdge.alpha = this.edgeAlphaMax * Math.min(1, (this.heat ?? 0) / this.heatMax);
    this.emberEdge.visible = this.emberEdge.alpha > 0;
  }

  /** Arte HD da sala em pixel inteiro quando a resolução é múltipla dela; fora disso, suaviza (como a heroína). */
  private applyRoomFilter(): void {
    if (this.roomHd <= 1) return;
    const mode = this.res % this.roomHd === 0 ? 'nearest' : 'linear';
    for (const t of [this.floor.texture, this.backdrop.texture]) if (t && t !== Texture.EMPTY) t.source.scaleMode = mode;
    // Escuridão e brilho lisos (1 px lógico por amostra) ficam melhores suavizados.
    for (const t of [this.dark.texture, this.roomGlow.texture]) if (t && t !== Texture.EMPTY) t.source.scaleMode = 'linear';
  }

  /** Números internos para o modo de teste (window.__TEST__.arena). */
  /** Marca em brasa: apagada logo acima do chão (a escuridão da sala cai sobre ela), acesa na luz somada. */
  private attachMarks(tex: BrandTextures): void {
    this.marks = new BrandMarks(tex, this.atlas.glow, HD, () => this.opts.reduceFx());
    this.world.addChildAt(this.marks.floorLayer, this.world.getChildIndex(this.floor) + 1);
    this.lightAdd.addChild(this.marks.lightLayer);
  }

  /** Estado das marcas da sala (testes da vitrine). */
  markStates(): ReturnType<BrandMarks['states']> {
    return this.marks?.states() ?? [];
  }

  debugInfo(): Record<string, number> {
    const combos = this.combosShown();
    return {
      bossDying: Math.max(0, this.bossDyingUntil - this.time),
      beams: this.effects.filter((e) => (e.obj as Sprite | null)?.texture === this.fxArt.beam).length,
      floorTint: Number(this.floor.tint), heroTint: Number(this.heroBody.tint), heat: this.heat ?? 0, emberEdge: this.emberEdge.visible ? this.emberEdge.alpha : 0,
      time: this.time, fade: this.fade.alpha, effects: this.effects.length,
      fadeEffects: this.effects.filter((e) => e.obj === this.fade).length,
      stains: this.stains.count, stainsBig: this.stainsBig,
      badgeOn: this.badge?.visible ? 1 : 0, comboLabels: combos.labels, comboBurst: combos.burst, comboStreak: combos.streak, badgeDx: this.badge ? this.badge.x - this.heroPx : 0, badgeDy: this.badge ? this.badge.y - this.heroPy : 0,
      badgeFramed: this.badge?.children[0] instanceof NineSliceSprite ? 1 : 0,
      monsters: this.monsters.size, monstersHd: [...this.monsters.values()].filter((v) => v.art).length, corpses: this.corpses.length, roomHd: this.roomHd, hitStop: this.stop.remaining, trauma: this.trauma.value, kicked: this.kicked,
      trigDrawn: this.trigFx.spent, trigSeen: this.trigMerged, chainLabels: this.chainLabels.spent, sparks: this.sparkFx.spent,
      burstLight: this.burstCount.light, burstMedium: this.burstCount.medium, burstFull: this.burstCount.full,
      bank: this.pyre.count, pyre: this.pyreCount, vowMarks: this.vowMarks.count, blocks: this.blockCount,
      heroClip: HERO_CLIPS.indexOf(this.heroClipNow), view: this.viewScale,
      viewW: this.lw, heroSx: this.heroPx + this.ox, bossOn: this.bossPx === null ? 0 : 1, bossSx: (this.bossPx ?? 0) + this.ox,
    };
  }

  destroy(): void {
    this.gone = true;
    this.observer.disconnect();
    this.app.ticker.remove(this.update, this);
    for (const t of this.roomTextures) t.destroy(true);
    this.emberEdge.texture.destroy(true);
    this.overlay.destroy();
    this.vowMarks.destroy();
    this.pyre.destroy();
    this.stains.destroy();
    if (this.stainTex !== this.fxArt.sangue) this.stainTex.destroy(true);
    this.app.destroy({ removeView: true, releaseGlobalResources: true }, { children: true });
    // Atlas carregado pelo Assets: destruir só os quadros e descarregar a imagem (permite recriar a arena).
    this.heroSheet.destroy();
    void Assets.unload(heroiUrl);
    for (const sh of Object.values(this.monsterSheets)) sh.destroy();
    for (const a of Object.values(MONSTER_ART)) void Assets.unload(a.url);
    this.merchantArt?.sheet.destroy();
    void Assets.unload(NPC_ART.merchant.url);
  }

  /** Brilho de um personagem na posição (pixels lógicos) pela luz da sala e pela luz que a heroína carrega. */
  private shadeAt(x: number, y: number, floor: number): number {
    const lamp = this.heroLamp;
    const own = lightAt(lamp, Math.hypot(x - lamp.x, (y - lamp.y) * 1.15));
    return shadeFor(Math.min(1, lightLevel(x, y, this.ambient, this.roomLights) + own), floor);
  }

  // ─────────────────────────────── entrada ───────────────────────────────

  onFrame(f: FrameSnapshot): void {
    // Sala repetida (a mesma já montada) não é reconstruída: isso escurecia a tela e recriava os monstros.
    if (f.room && f.roomKey !== this.roomKey) {
      this.lastRoom = { view: f.room, key: f.roomKey };
      this.setRoom(f.room);
      this.roomKey = f.roomKey;
    } else if (f.roomKey !== this.roomKey) return; // espera o frame com a sala
    // Arte por zona: a atual (se ainda não veio) e a próxima em segundo plano.
    if (f.map.zone !== this.zoneNow) {
      this.zoneNow = f.map.zone;
      const next = nextZone(f.map.zone);
      void this.loadZone(f.map.zone).then(() => (next ? this.loadZone(next) : undefined));
    }
    this.frameStamp++;
    this.heatTarget = f.map.heat;
    if (this.heat === null) { this.heat = f.map.heat; this.applyAmbient(); }
    this.marks?.setPhase(f.phase);
    this.auraOn = f.hero.aura;
    const vows = f.hero.vows ?? [];
    const vowKey = vows.join(',');
    if (vowKey !== this.vowKey) { this.vowKey = vowKey; this.vowSet = new Set(vows); }
    this.pyre.set(f.bank, f.hero.bankMax, this.time);
    // Herói
    this.hpx = this.cur ? this.hx : f.hero.x;
    this.hpy = this.cur ? this.hy : f.hero.y;
    if (f.room) { this.hpx = f.hero.x; this.hpy = f.hero.y; }
    this.hx = f.hero.x;
    this.hy = f.hero.y;
    // Monstros. Crias do enxame que surgem neste quadro (a F6 manda um `brood` junto) ganham um surgimento curto.
    this.broodNow = f.fx.some((e) => e.t === 'brood');
    let broodPops = 0;
    const m = f.mons;
    for (let i = 0; i + 8 < m.length + 1; i += 9) {
      const id = m[i]!;
      const kind = this.kinds[m[i + 1]!] ?? 'skeleton';
      let v = this.monsters.get(id);
      if (!v) {
        v = this.makeMonster(kind, m[i + 2]!, m[i + 7]!);
        v.px = m[i + 3]!; v.py = m[i + 4]!;
        // Posição já na criação: quem morre antes do 1º quadro desenhado (crias do Conjurador) viraria um corpo no
        // canto (0,0) da arena.
        v.root.position.set(Math.round(v.px * TILE), Math.round(v.py * TILE + 3));
        v.shadow.position.set(v.root.x, v.root.y);
        this.monsters.set(id, v);
        if (kind === 'brood' && this.broodNow && broodPops < BROOD_POPS_PER_FRAME) { broodPops++; this.broodPop(v.px * TILE, v.py * TILE); }
      } else {
        v.px = v.x; v.py = v.y;
      }
      v.x = m[i + 3]!; v.y = m[i + 4]!;
      v.seen = this.frameStamp;
      const flags = m[i + 6]!;
      // Com a sala escura do ar da Era o monstro longe da luz fica mais escuro, mas continua legível (piso maior na arte HD).
      const shade = this.shadeAt(v.x * TILE, v.y * TILE, v.art ? HD_SHADE_FLOOR : SPRITE_SHADE_FLOOR);
      // Doenças: congelado (gelo forte e parado), lento (azulado), queimando e chocado (piscam), com partículas.
      v.iced = (flags & 128) !== 0;
      const blink = (this.frameStamp & 1) === 0;
      // Afixos de raro (bits 9+, na ordem de monsters.json → rareMods, travada em tests/data.test.ts): veloz 1,
      // em chamas 2, blindado 4, frenético 8. Blindado puxa para o aço, frenético pulsa em vermelho.
      const mods = flags >> 9;
      const modTint = mods & 4 ? 0xc8d0e0 : mods & 8 && blink ? 0xffb0a0 : 0xffffff;
      const frozen = v.iced ? 0x8fd0ff : flags & 8 ? 0xb8dcff : flags & 32 && blink ? 0xffc49a : flags & 64 && blink ? 0xfff2b0 : modTint;
      if (!this.opts.reduceFx()) {
        const px = v.x * TILE;
        const py = v.y * TILE - 10;
        if (flags & 32 && this.rng.next() < 0.6) this.burst(px, py, 0xff8a3a, 1, 18);
        if (flags & 64 && this.rng.next() < 0.5) this.burst(px, py - 4, 0xffe866, 1, 42);
        if (flags & 256 && this.rng.next() < 0.35) this.burst(px, py + 6, 0xb3312c, 1, 10);
        if (v.iced && this.rng.next() < 0.3) this.burst(px, py, 0xd8f4ff, 1, 12);
        // Raro em chamas solta brasas; veloz deixa poeira para trás.
        if (mods & 2 && this.rng.next() < 0.7) this.burst(px, py - 2, 0xff7a2a, 1, 22);
        if (mods & 1 && this.rng.next() < 0.5) this.burst(px, py + 8, 0xb8c8e0, 1, 8);
      }
      if (v.art) {
        // Olha para onde anda; na preparação do golpe, para a heroína. O golpe começa quando a preparação começa.
        const windup = (flags & 2) !== 0;
        const dx = v.x - v.px;
        const dy = v.y - v.py;
        if (windup) v.face = Math.atan2(f.hero.y - v.y, f.hero.x - v.x);
        else if (Math.abs(dx) + Math.abs(dy) > 0.01) v.face = Math.atan2(dy, dx);
        if (windup && !v.windup) v.attackAt = this.time;
        v.windup = windup;
        setFlash(v, flags & 4 ? 0.55 : 0);
        v.body.tint = mulTint(mixTint(v.baseTint, frozen), shade);
      } else {
        setFlash(v, flags & 4 ? 0.85 : 0);
        v.body.tint = mulTint(frozen, shade);
        v.body.scale.set(flags & 2 ? 1.08 : 1, flags & 2 ? 0.94 : 1);
      }
      if (flags & 1) (v.stun ?? this.addStun(v)).visible = true;
      else if (v.stun) v.stun.visible = false;
      const frac = m[i + 5]!;
      this.insMarks(v, frac, (flags & 1) !== 0);
      if (v.tier >= 1 && v.tier < 3) {
        const hp = v.hp ?? this.addHpBar(v);
        hp.bg.visible = true;
        hp.fill.visible = true;
        hp.fill.width = Math.max(0, 12 * frac);
      }
    }
    // Quem saiu da simulação com um "die" no mesmo lugar vira corpo e toca a morte (só os de arte HD).
    const deaths = f.fx.filter((e) => e.t === 'die');
    for (const [id, v] of this.monsters) {
      if (v.seen === this.frameStamp) continue;
      const died = v.art?.counts.morte.south && deaths.some((e) => e.t === 'die' && Math.abs(e.x - v.x) + Math.abs(e.y - v.y) < 0.8);
      if (died) {
        this.monsters.delete(id);
        if (v.hp) v.hp.bg.visible = v.hp.fill.visible = false;
        if (v.stun) v.stun.visible = false;
        setFlash(v, 0);
        v.aura?.destroy(); v.aura = null;
        v.rune?.destroy({ children: true }); v.rune = null;
        if (v.skull) v.skull.visible = false;
        const c: Corpse = { v, at: this.time, fast: false };
        this.corpses.push(c);
        this.frameCorpses.push(c);
        if (this.corpses.length > MAX_CORPSES) {
          const old = this.corpses.shift()!;
          old.v.root.destroy({ children: true });
          old.v.shadow.destroy();
        }
      } else this.removeMonster(id, v);
    }
    this.syncShots(f);
    this.syncGround(f);
    this.minorFx.reset();
    this.trigFx.reset();
    this.chainLabels.reset();
    this.sparkFx.reset();
    this.insFx.reset();
    this.insMain = null;
    this.stunRings = 0;
    this.frameHeroHits = 0;
    this.frameDeaths = 0;
    let broodDeaths = 0;
    let bx = 0; let by = 0; let bn = 0; let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
    for (const e of f.fx) {
      if (e.t === 'hit' && e.who === 'm') this.frameHeroHits++;
      else if (e.t === 'die') {
        this.frameDeaths++;
        if (e.kind === 'brood') broodDeaths++;
        if (e.tier >= 0) {
          bn++; bx += e.x; by += e.y;
          minX = Math.min(minX, e.x); maxX = Math.max(maxX, e.x); minY = Math.min(minY, e.y); maxY = Math.max(maxY, e.y);
        }
      } else if (e.t === 'cast' && e.skill !== 'fever_burst') { this.lastSkill = e.skill; this.iconFor(e.skill); }
    }
    // O estouro em massa é decidido antes de desenhar as mortes: com ele à vista, as comuns não soltam o estouro pequeno
    // (um grande, não trinta). As crias do enxame morrendo juntas garantem um estouro médio ou completo.
    const hidden = typeof document !== 'undefined' && document.hidden;
    const call = !hidden && bn > 0 ? swarmCall(this.bursts.call(bn, this.time), broodDeaths) : null;
    this.quietDeaths = call !== null && quietCommonDeaths(call.tier);
    if (this.quietDeaths) for (const c of this.frameCorpses) c.fast = c.v.tier < 1;
    // Antes de desenhar os eventos: o drop do chefe pode vir no mesmo quadro, antes ou depois do "die".
    for (const c of this.frameCorpses) {
      if (c.v.tier !== 3) continue;
      this.bossDyingUntil = Math.max(this.bossDyingUntil, this.time + deathSeconds(c.v.art!.counts));
      this.bossDeathPx = c.v.x * TILE;
    }
    this.frameCorpses.length = 0;
    this.framePyre.length = 0;
    this.frameTrigs.length = 0;
    for (const e of f.fx) this.spawnFx(e, f);
    this.heroLevel = f.hero.level ?? 0;
    // Gatilhos do quadro agrupados: os colados viram um, e o teto (TRIG_PER_FRAME) corta pelos elos mais fundos.
    if (this.frameTrigs.length > 0) {
      const groups = groupTrigs(this.frameTrigs, TRIG_PER_FRAME);
      this.trigMerged += this.frameTrigs.length;
      for (const g of groups) if (this.trigFx.take()) this.trigEffect(g.e, g.n);
    }
    const pyreNow = this.framePyre.length > 0;
    if (pyreNow) this.pyreDetonate(this.framePyre);
    // Estouro em massa: muitas mortes no mesmo frame viram um evento só, no centro delas, medido contra a própria build.
    // Com a aba escondida, cada frame traz ~10 ticks de mortes: elas somam num estouro da volta, que toca uma vez,
    // completo, quando a aba volta, e fica fora do histórico (senão os "recordes" da aba escondida apagavam os ao vivo).
    if (hidden) {
      if (bn > 0) { this.hiddenDeaths += bn; this.hiddenAt = { x: (bx / bn) * TILE, y: (by / bn) * TILE }; }
    } else {
      if (this.hiddenDeaths >= BURST_MIN) {
        const at = this.hiddenAt ?? { x: this.hx * TILE, y: this.hy * TILE };
        this.massBurst(this.hiddenDeaths, at.x, at.y, TILE * 8, { tier: 'full', record: true, firstBig: false });
      }
      this.hiddenDeaths = 0;
      this.hiddenAt = null;
      // A Pira detonando já é o estouro do quadro (com o "×N" das brasas): as mortes dela entram no histórico só.
      if (call && call.tier !== 'none' && !pyreNow) this.massBurst(bn, (bx / bn) * TILE, (by / bn) * TILE, Math.max(maxX - minX, maxY - minY) * TILE, call);
    }
    this.cur = f;
    this.frameAt = performance.now();
  }

  private makeMonster(kind: string, tier: number, size: number): MonsterView {
    const skin = this.atlas.monsters[kind] ?? this.atlas.monsters.skeleton!;
    const art = this.monsterArt[kind] ?? null;
    const root = new Container();
    const body = new Sprite(art ? art.clips.andar.south![0]! : tier === 1 ? skin.elite : tier === 2 ? skin.rare : skin.normal);
    // HD: o clarão é o mesmo quadro somado (aditivo); por código, a silhueta branca pronta.
    const flash = new Sprite(art ? body.texture : skin.flash);
    if (art) {
      body.anchor.set(art.foot.x, art.foot.y);
      flash.anchor.set(art.foot.x, art.foot.y);
      flash.blendMode = 'add';
      // Elite e raro: um toque de cor no corpo (a aura no chão já marca o tipo); o Conjurador, violeta.
      body.tint = monsterTint(kind, tier, kind in MONSTER_ALIAS);
    } else {
      body.anchor.set(0.5, 1);
      flash.anchor.set(0.5, 1);
    }
    flash.alpha = 0;
    flash.visible = false;
    const h = art ? art.h : skin.h;
    const w = art ? art.w : skin.w;
    const barY = barTop(h, tier, size);
    root.addChild(body, flash);
    const v: MonsterView = {
      root, body, flash, hp: null, barY, shadow: new Sprite(this.atlas.shadow), aura: null, rune: null,
      baseTint: monsterTint(kind, tier, kind in MONSTER_ALIAS), brutalUntil: 0, skull: null, stunPrev: false, stun: null, skin, art,
      face: Math.PI / 2, attackAt: null, windup: false, px: 0, py: 0, x: 0, y: 0, tier, size, seen: 0, iced: false,
    };
    this.setMonsterScale(v, false);
    this.entities.addChild(root);
    v.shadow.anchor.set(0.5);
    v.shadow.scale.set(Math.max(0.8, w / 14));
    this.shadows.addChild(v.shadow);
    const auraColor = AURA[tier];
    if (auraColor !== undefined) {
      // Aura de fiapos de energia (FLUX, lote26-casts) tingida pelo tipo; a conta de tamanho é a do antigo disco de 64 px.
      const aura = new Sprite(this.fxArt.aura);
      aura.anchor.set(0.5);
      aura.tint = auraColor;
      aura.alpha = 0.35;
      aura.scale.set((w / 40) * this.auraK, (w / 80) * this.auraK);
      // Luz somada acima da escuridão da sala: em camada normal, o fiapo fino sumia longe das tochas (o disco cheio não).
      this.groundAdd.addChild(aura);
      v.aura = aura;
    }
    if (kind === 'conjurer') {
      // Conjurador: aura violeta maior e um círculo de seis runas girando nos pés (reconhecível no meio das crias).
      if (v.aura) { v.aura.tint = CONJURER_AURA; v.aura.scale.set((w / 26) * this.auraK, (w / 52) * this.auraK); }
      const rune = new Container();
      const ring = new Sprite(this.fx.ring);
      ring.anchor.set(0.5);
      ring.tint = CONJURER_RUNE;
      ring.blendMode = 'add';
      rune.addChild(ring);
      for (let k = 0; k < 6; k++) {
        const g = new Sprite(this.fx.star);
        g.anchor.set(0.5);
        g.tint = CONJURER_RUNE;
        g.blendMode = 'add';
        rune.addChild(g);
      }
      this.groundAdd.addChild(rune); // acima da escuridão da sala: longe da heroína as runas sumiam
      v.rune = rune;
    }
    return v;
  }

  private addHpBar(v: MonsterView): { bg: Sprite; fill: Sprite } {
    const bg = new Sprite(Texture.WHITE);
    bg.tint = 0x1a0a12;
    bg.width = 14; bg.height = 3;
    bg.anchor.set(0.5, 0);
    bg.y = v.barY;
    const fill = new Sprite(Texture.WHITE);
    fill.tint = v.tier === 2 ? 0xffd84a : 0x5a8cff;
    fill.height = 1;
    fill.x = -6; fill.y = v.barY + 1;
    v.root.addChild(bg, fill);
    return (v.hp = { bg, fill });
  }

  private addStun(v: MonsterView): Container {
    const stun = new Container();
    for (let i = 0; i < STUN_STARS; i++) {
      const star = new Sprite(this.fxArt.stunStar);
      star.anchor.set(0.5);
      star.scale.set(1 / HD);
      stun.addChild(star);
    }
    stun.y = v.barY - 3;
    v.root.addChild(stun);
    return (v.stun = stun);
  }

  /** Raro e elite ficam 1,2–1,3x maiores (a escala vem do sim); chefes já vêm no tamanho da arte. HD: 1/4 e espelho. */
  private setMonsterScale(v: MonsterView, mirror: boolean): void {
    const grown = tierScale(v.tier, v.size);
    const s = v.art ? (v.art.scale * grown) / HD : grown;
    for (const sp of [v.body, v.flash]) sp.scale.set(mirror ? -s : s, s);
  }

  private clearCorpses(): void {
    for (const c of this.corpses) { c.v.root.destroy({ children: true }); c.v.shadow.destroy(); }
    this.corpses = [];
  }

  private removeMonster(id: number, v: MonsterView): void {
    v.root.destroy({ children: true });
    v.shadow.destroy();
    v.aura?.destroy();
    v.rune?.destroy({ children: true });
    this.monsters.delete(id);
  }

  /** Monta a sala. Com `artOnly`, a sala viva continua (a arte HD chegou depois da sala): troca só chão, luz e muralha. */
  private setRoom(view: RoomView, artOnly = false): void {
    if (!artOnly) {
      this.roomKey = '';
      this.stains.clear();
      this.kinds = view.kinds;
      for (const [id, v] of this.monsters) this.removeMonster(id, v);
      this.clearCorpses();
    }
    for (const t of this.roomTextures) t.destroy(true);
    for (const l of this.lights) { l.glow.destroy(); l.flame?.destroy(); }
    this.lights = [];
    const kit = this.kits[view.palette];
    const built = kit ? buildRoomHD(view, kit) : buildRoom(view);
    const hdChanged = this.roomHd !== built.hd;
    this.roomHd = built.hd;
    this.roomLights = built.lights;
    this.ambient = view.ambient;
    this.biomeTint = hexNum(view.ambientColor);
    this.emberTint = hexNum(view.heat.color);
    this.heatSeconds = view.heat.seconds;
    this.heatMax = view.heat.max;
    this.edgeAlphaMax = view.heat.edge.alpha;
    this.emberEdge.tint = hexNum(view.heat.edge.color);
    const floor = Texture.from(built.floor);
    const dark = Texture.from(built.dark);
    const glow = Texture.from(built.glow);
    const surround = Texture.from(kit ? buildSurroundHD(kit, view.seed) : buildSurround(view));
    this.roomTextures = [floor, dark, glow, surround];
    this.floor.texture = floor;
    this.floor.scale.set(1 / built.hd);
    this.backdrop.texture = surround;
    this.backdrop.tileScale.set(1 / built.hd);
    this.layoutBackdrop();
    this.dark.texture = dark;
    this.roomGlow.texture = glow;
    this.applyAmbient();
    this.applyRoomFilter();
    if (hdChanged) this.fit();
    for (const light of built.lights) {
      const g = new Sprite(this.atlas.glow);
      g.anchor.set(0.5);
      g.tint = hexNum(light.color);
      // Brasa no chão: disco pequeno e fraco (a cor já vem na camada de brilho); tochas e runas tremeluzem forte.
      const ember = light.kind === 'ember';
      g.scale.set((light.r * (ember ? 0.7 : 1.1)) / 24);
      g.alpha = glowAlpha(light);
      this.lightAdd.addChild(g);
      g.position.set(light.x, light.y);
      let flame: Sprite | null = null;
      // Chama animada por código só nas salas por código (no kit HD a tocha e as velas já vêm pintadas).
      if (built.hd === 1 && (light.kind === 'torch' || light.kind === 'candle')) {
        flame = new Sprite(this.fx.flame[0]);
        flame.anchor.set(0.5, 1);
        flame.position.set(light.x, light.kind === 'torch' ? light.y - 9 : light.y + 2);
        if (light.kind === 'candle') flame.scale.set(0.5);
        this.decor.addChild(flame);
      }
      this.lights.push({ light, glow: g, flame, seed: this.rng.next() * 10, base: glowAlpha(light) });
    }
    // Ar da Era: fumaça na faixa visível em volta da sala, brasas saindo do fogo da sala.
    const atm = view.atmosphere;
    this.heroLamp.i = atm.heroLight;
    const fire = built.lights.filter((l) => l.kind === 'ember' || l.kind === 'lava' || l.kind === 'torch').map((l) => ({ x: l.x, y: l.y }));
    if (artOnly) return;
    this.air.setRoom(atm, { x: 0, y: 0, w: ARENA_W, h: ARENA_H }, { x: -this.ox, y: -this.oy, w: this.lw, h: this.lh }, fire, this.opts.reduceFx());
    this.marks?.setRoom(view);
    this.leapTarget = null;
    this.bossDyingUntil = 0;
    this.fade.alpha = 1;
    this.addEffect(this.fade, 0.35, (k) => { this.fade.alpha = 1 - k; });
    this.cur = null;
  }

  // ─────────────────────────────── efeitos ───────────────────────────────

  /**
   * Soma trauma à câmera (nada em "reduzir tremidas e flashes"). `cap` é o teto do evento; com `key`, a mesma fonte só
   * treme de novo depois de `cooldown` segundos (eventos de horda não saturam a câmera).
   */
  private kick(amount: number, cap = 1, key?: string, cooldown = 0): void {
    if (this.opts.reduceFx()) return;
    if (key !== undefined) {
      if (this.time < (this.kickReady.get(key) ?? -Infinity)) return;
      this.kickReady.set(key, this.time + cooldown);
    }
    const before = this.trauma.value;
    this.trauma.add(amount, cap);
    this.kicked += this.trauma.value - before;
  }

  private addEffect(obj: Container | null, life: number, step: (k: number, dt: number) => void, done?: () => void): void {
    if (this.effects.length >= MAX_EFFECTS) this.retireOldest(Math.ceil(MAX_EFFECTS / 10));
    this.effects.push({ obj, t: 0, life, step, done });
  }

  /** Termina na hora os `n` efeitos mais antigos (aba escondida: o desenho parou e os eventos continuam chegando). */
  private retireOldest(n: number): void {
    const gone = this.effects.splice(0, n);
    for (const e of gone) {
      e.step(1, 0);
      e.done?.();
    }
  }

  private spark(x: number, y: number, color: number, vx: number, vy: number, life: number, gravity = 30): void {
    if (!this.sparkFx.take()) return;
    const s = this.sparkPool.take();
    // O pool volta a escala para 1: a estrela tem ~50 px de arte e a faísca deve ter ~4 px lógicos.
    const size = (2 + this.rng.next() * 1.5) / this.fxArt.hit.width;
    s.scale.set(size);
    s.rotation = this.rng.next() * Math.PI;
    s.tint = color;
    s.position.set(x, y);
    let px = x; let py = y; let pvy = vy;
    this.addEffect(s, life, (k, dt) => {
      px += vx * dt; pvy += gravity * dt; py += pvy * dt;
      s.position.set(Math.round(px), Math.round(py));
      s.alpha = 0.85 * (1 - k * k);
    }, () => this.sparkPool.give(s));
  }

  /** Gota escura (sangue): como a faísca, mas em mistura normal, para a cor escura aparecer sobre o chão e os corpos. */
  private darkDrop(x: number, y: number, color: number, vx: number, vy: number, life: number, gravity = 30): void {
    if (!this.sparkFx.take()) return;
    const s = this.darkPool.take();
    s.texture = this.fxArt.hit;
    s.anchor.set(0.5);
    s.scale.set((2.5 + this.rng.next()) / this.fxArt.hit.width);
    s.rotation = this.rng.next() * Math.PI;
    s.tint = color;
    s.position.set(x, y);
    let px = x; let py = y; let pvy = vy;
    this.addEffect(s, life, (k, dt) => {
      px += vx * dt; pvy += gravity * dt; py += pvy * dt;
      s.position.set(Math.round(px), Math.round(py));
      s.alpha = 0.95 * (1 - k * k);
    }, () => this.darkPool.give(s));
  }

  private darkSprite(tex: Texture, x: number, y: number, tint: number, life: number, step: (s: Sprite, k: number) => void): void {
    const s = this.darkPool.take();
    s.texture = tex;
    s.anchor.set(0.5);
    s.tint = tint;
    s.position.set(x, y);
    step(s, 0);
    this.addEffect(s, life, (k) => step(s, k), () => this.darkPool.give(s));
  }

  private burst(x: number, y: number, color: number, n: number, speed: number): void {
    if (this.opts.reduceFx()) n = Math.ceil(n / 2);
    n = Math.round(n * this.intensity());
    for (let i = 0; i < n; i++) {
      const a = this.rng.next() * Math.PI * 2;
      const sp = speed * (0.4 + this.rng.next() * 0.8);
      this.spark(x, y, color, Math.cos(a) * sp, Math.sin(a) * sp - speed * 0.4, 0.35 + this.rng.next() * 0.3);
    }
  }

  /** Nuvem de poeira no chão (arte do FLUX), achatada pela câmera, que cresce e some. */
  private dustPuff(x: number, y: number, size: number, life: number, tint = 0xb8a890, alpha = 0.6): void {
    const sc = size / this.fxArt.dust.width;
    const spin = this.rng.next() * Math.PI;
    // Mistura normal, no chão: poeira cobre (antes somava luz e sumia no gelo claro do Salão).
    this.groundSprite(this.fxArt.dust, x, y, tint, life, (s, k) => {
      s.rotation = spin + k * 0.8;
      s.scale.set(sc * (0.5 + k * 0.5), sc * 0.55 * (0.5 + k * 0.5));
      s.alpha = alpha * (k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8);
    });
  }

  /** Sprite de chão com mistura normal (poeira, névoa, mancha), embaixo dos personagens. */
  private groundSprite(tex: Texture, x: number, y: number, tint: number, life: number, step: (s: Sprite, k: number) => void): void {
    const s = this.dustPool.take();
    s.texture = tex;
    s.anchor.set(0.5);
    s.tint = tint;
    s.position.set(x, y);
    step(s, 0);
    this.addEffect(s, life, (k) => step(s, k), () => this.dustPool.give(s));
  }

  /** Pedrinhas que saltam do chão e caem (golpes no chão: pancada, salto, fenda). */
  private debris(x: number, y: number, n: number, speed: number): void {
    if (this.opts.reduceFx()) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const a = this.rng.next() * Math.PI * 2;
      const sp = speed * (0.4 + this.rng.next() * 0.7);
      this.spark(x, y, i % 3 === 0 ? 0xffa060 : 0x9a8470, Math.cos(a) * sp, -speed * (0.6 + this.rng.next() * 0.6), 0.55, 160);
    }
  }

  private addSprite(tex: Texture, x: number, y: number, tint: number, life: number, step: (s: Sprite, k: number) => void): void {
    const s = this.addPool.take();
    s.texture = tex;
    s.anchor.set(0.5);
    s.tint = tint;
    s.position.set(x, y);
    step(s, 0);
    this.addEffect(s, life, (k) => step(s, k), () => this.addPool.give(s));
  }

  /** Troca o texto de um número (soma de golpes): glifos 5×7, centrado. */
  private setNumberText(c: Container, text: string, color: string): void {
    // Reaproveita os sprites dos algarismos (no pico, cada golpe somado destruía e recriava todos: coleta de lixo).
    let ox = 0;
    let i = 0;
    for (const ch of text) {
      let g = c.children[i] as Sprite | undefined;
      if (!g) {
        g = this.glyphPool.pop() ?? new Sprite();
        c.addChild(g);
      }
      g.texture = glyph7(ch, color);
      g.x = ox;
      i++;
      ox += GLYPH7_ADVANCE;
    }
    this.releaseGlyphs(c, i);
    c.pivot.set(Math.round(ox / 2), GLYPH7_HEIGHT);
    const track = this.tracks.get(c);
    if (track) track.w = (ox + 1) * track.px;
  }

  /** Devolve ao pool os algarismos de um número a partir do índice `from`. */
  private releaseGlyphs(c: Container, from: number): void {
    while (c.children.length > from) this.glyphPool.push(c.removeChildAt(c.children.length - 1) as Sprite);
  }

  /** Número que sobe e some. Escala em pixel inteiro de tela (render/numbers.ts glyphScale). */
  /**
   * `dim`: número de golpe nos monstros, que fica translúcido enquanto passa por cima do corpo da heroína (no pico, a pilha
   * de críticos escondia ela de novo, agora atrás dos números).
   */
  private number(text: string, x: number, y: number, color: string, big: boolean, dim = false, jitter = 6): Container {
    const c = this.numberPool.take();
    this.setNumberText(c, text, color);
    const base = glyphScale(this.res, big);
    c.scale.set(base);
    const sx = x + (this.rng.next() - 0.5) * jitter;
    c.position.set(Math.round(sx), Math.round(y));
    this.liveNumbers++;
    const track = this.trackFor(text, c.x, c.y, base, big);
    this.tracks.set(c, track);
    this.addEffect(c, track.life, (k) => {
      c.y = Math.round(y - numberRise(k));
      c.alpha = (k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1) * (dim && numberOverHero(c.x - this.heroPx, c.y - this.heroPy) ? NUMBER_OVER_HERO_ALPHA : 1);
      if (big) c.scale.set(base * numberScale(big, k));
    }, () => {
      this.releaseGlyphs(c, 0);
      this.numberPool.give(c);
      this.liveNumbers--;
      this.tracks.delete(c);
      this.comboLabels.delete(c);
      const r = this.recentNumbers.findIndex((n) => n.c === c);
      if (r >= 0) this.recentNumbers.splice(r, 1);
    });
    return c;
  }

  /**
   * Um "×N" solto (estouro médio, fim de cadeia, fim de enxame). Um "×N" por vez: com o selo do estouro completo à vista,
   * o selo manda e o solto nem nasce (a contagem do enxame já fica no trilho das salas); e o estouro novo tira o "×N" do
   * anterior, que ainda subia no mesmo lugar (no pico, levas a cada 0,3 s deixavam dois "x40" colados).
   */
  private comboNumber(kind: 'burst' | 'chain' | 'swarm', text: string, x: number, y: number, color: string, big: boolean): void {
    if (this.badge?.visible) return;
    if (kind === 'burst') this.hideCombos('burst');
    this.comboLabels.set(this.number(text, x, y, color, big), kind);
  }

  /** Esconde os "×N" soltos vivos (todos, ou só os de um tipo); o efeito de cada um segue e devolve ao pool no fim. */
  private hideCombos(kind?: 'burst' | 'chain' | 'swarm'): void {
    for (const [c, k] of this.comboLabels) if (!kind || k === kind) c.visible = false;
  }

  /** Quantos "×N" estão à vista agora: soltos, o selo e o contador de abates (o teste pede um só por vez). */
  private combosShown(): { labels: number; burst: number; streak: number } {
    let labels = 0; let burst = 0;
    for (const [c, kind] of this.comboLabels) {
      if (!c.visible || c.alpha <= 0) continue;
      labels++;
      if (kind === 'burst') burst++;
    }
    const streak = this.streakLabel.children.length > 0 && this.streakLabel.visible && this.streakLabel.alpha > 0 ? 1 : 0;
    return { labels, burst, streak };
  }

  /** Número de golpe: respeita a opção, soma golpes seguidos no mesmo alvo e limita a quantidade na tela. */
  private damageNumber(v: number, x: number, y: number, st: NumberStyle): void {
    const mode = this.opts.damageNumbers?.() ?? 'all';
    if (mode === 'off' || (mode === 'crit' && !st.big && st.kind !== 'taken')) return;
    // Número que nasceria no corpo da heroína vai para o lado dela (dano recebido fica nela).
    const halfW = ((shortNumber(v) + st.suffix).length * GLYPH7_ADVANCE * glyphScale(this.res, st.big)) / 2;
    const nx = st.kind === 'taken' ? x : awayFromHero(x, y, this.heroPx, this.heroPy, halfW);
    // Soma no mesmo alvo (janela curta) ou, com o lugar já cheio de números do mesmo grupo, no mais perto.
    let i = findMerge(this.recentNumbers, nx, y, this.time, st.kind);
    if (i < 0 && st.kind !== 'taken') i = crowdMerge(this.recentNumbers, nx, y, st.kind);
    if (this.addToNumber(i, v, st)) return;
    if (!numberAllowed(st.kind, st.big, this.liveNumbers)) return;
    // Lugar livre no caminho todo: o anterior ainda subindo, o crítico vizinho e o crítico maior ao surgir.
    const text = shortNumber(v) + st.suffix;
    const track = this.trackFor(text, nx + (this.rng.next() - 0.5) * 6, y, glyphScale(this.res, st.big), st.big);
    // Depois de poucas buscas sem lugar no quadro, o golpe comum nem procura (um tick do pico traz centenas).
    const common = !st.big && st.kind !== 'taken';
    let at = common && this.noRoom >= NO_ROOM_MAX ? null : placeNumber(track, this.liveTracks(), this.fixedBoxes());
    if (!at) {
      if (common) this.noRoom++;
      // Sem lugar: soma no número do mesmo grupo mais perto que ainda é novo.
      if (this.addToNumber(roomMerge(this.recentNumbers.map((r) => this.tracks.get(r.c)?.born ?? -1), this.recentNumbers, nx, y, this.time, st.kind), v, st)) return;
      // Golpe comum fica sem número (encavalado não se lia mesmo); crítico e dano nela aparecem sempre, acima.
      if (common) return;
      at = { x: track.x, y: y - 3 * (GLYPH7_HEIGHT * track.px + NUMBER_GAP) };
    }
    const c = this.number(text, at.x, at.y, st.color, st.big, st.kind !== 'taken', 0);
    // Na lista vale o alvo (nx, y), não o lugar achado: é pelo alvo que os próximos golpes somam.
    this.recentNumbers.push({ x: nx, y, t: this.time, kind: st.kind, c, v, depth: st.depth, color: st.color, suffix: st.suffix });
  }

  /** Soma `v` no número `i` da lista, se ele ainda está na tela. */
  private addToNumber(i: number, v: number, st: NumberStyle): boolean {
    const hit = i >= 0 ? this.recentNumbers[i] : undefined;
    if (!hit || !hit.c.parent) return false;
    hit.v += v;
    hit.t = this.time;
    if (st.depth > hit.depth) { hit.depth = st.depth; hit.color = st.color; }
    this.setNumberText(hit.c, shortNumber(hit.v) + hit.suffix, hit.color);
    return true;
  }

  private trackFor(text: string, x: number, y: number, px: number, big: boolean): NumberTrack {
    return { x: Math.round(x), y: Math.round(y), w: (text.length * GLYPH7_ADVANCE + 1) * px, px, born: this.time, life: big ? 0.9 : 0.7, big };
  }

  private liveTracks(): NumberTrack[] {
    const out: NumberTrack[] = [];
    for (const [c, t] of this.tracks) if (c.visible) out.push(t);
    return out;
  }

  /** O que não se mexe em volta dela: o contador de abates e o selo "×N". */
  private fixedBoxes(): NumberBox[] {
    const out: NumberBox[] = [];
    const sc = glyphScale(this.res, false);
    if (this.streak >= 10 && this.streakHideT <= 0) out.push(sweptBox(this.heroPx, this.heroPy - 40, `x${this.streak}`.length * GLYPH7_ADVANCE * sc + 2, sc));
    if (this.badge?.visible) {
      const b = this.badge.getLocalBounds();
      out.push({ x: this.badge.x, y: this.badge.y, w: b.width * this.badge.scale.x, h: b.height * this.badge.scale.y });
    }
    return out;
  }

  /**
   * Cura e palavras ("BLQ", "ESQ") ao lado da heroína, no primeiro lugar livre: fora dos números vivos, da coluna do dano
   * dela, do contador de abates e do selo "×N". `hx`, `hy` = pés dela.
   */
  private besideHero(kind: 'heal' | 'info', text: string, x: number, hx: number, hy: number, v: number, color: string): void {
    const sc = glyphScale(this.res, false);
    // Uma letra de folga na largura: a cura somada cresce.
    const track = this.trackFor(`${text} `, x, hy - 18, sc, false);
    const at = placeNumber(track, this.liveTracks(), [heroColumn(hx, hy - 14, sc), ...this.fixedBoxes()])
      ?? { x, y: track.y - 3 * (GLYPH7_HEIGHT * sc + NUMBER_GAP) };
    const c = this.number(text, at.x, at.y, color, false, false, 0);
    // Na lista dos vivos, para os números dos monstros desviarem dela.
    this.recentNumbers.push({ x: at.x, y: at.y, t: this.time, kind, c, v, depth: 0, color, suffix: '' });
  }

  private spawnFx(e: FrameFx, f: FrameSnapshot): void {
    const reduce = this.opts.reduceFx();
    switch (e.t) {
      case 'hit': {
        const px = e.x * TILE;
        const py = e.y * TILE - 14;
        // Elo da cadeia (campo `d`, 1–4, que a frente de combate manda nos golpes disparados por gatilho; sem ele, direto).
        const depth = 'd' in e && typeof e.d === 'number' ? e.d : 0;
        this.damageNumber(e.v, px, py, numberStyle(e.dt, e.crit, e.who, depth));
        if (e.crit && e.who === 'm' && !reduce && this.frameHeroHits <= FEEL.crit.maxHits) {
          // Crítico com peso: tremida curta e pausa de 45 ms, com recarga (numa horda os críticos não travam a tela).
          if (this.stop.request(FEEL.crit.stop, this.time, 'crit', FEEL.crit.stopCooldown)) this.kick(FEEL.crit.trauma, FEEL.crit.cap);
        }
        // Numa horda (200 golpes num frame) a estrela de cada golpe some na sopa: teto por frame; crítico sempre tem a sua.
        if (e.who === 'm' && (e.crit || this.minorFx.take(1))) {
          // Estrela de luz na cor do elemento (antes: três quadradinhos brancos).
          // Mão Firme (Voto: nunca critica, 40% mais dano): a estrela do golpe sai maior, reta e fria, sempre no mesmo
          // ângulo (a firmeza contra o giro solto do golpe comum); nada de faísca ou pausa de crítico.
          const steady = !e.crit && this.vowSet.has(VOW.steady);
          const col = steady ? mixTint(ELEMENT_COLOR[e.dt] ?? 0xffffff, 0xe0ecff) : ELEMENT_COLOR[e.dt] ?? 0xffffff;
          const size = (e.crit ? 28 : steady ? 18 : 14) / this.fxArt.hit.width;
          const rot = steady ? Math.PI / 4 : this.rng.next() * Math.PI;
          this.addSprite(this.fxArt.hit, px, py + 8, col, e.crit ? 0.26 : 0.16, (s, k) => {
            s.rotation = rot;
            s.scale.set(size * (0.7 + k * 0.6));
            s.alpha = 1 - k * k;
          });
          if (e.crit) {
            // Crítico: miolo branco girando ao contrário (a estrela "estala" maior que a do golpe comum).
            const core = 12 / this.fxArt.hit.width;
            this.addSprite(this.fxArt.hit, px, py + 8, 0xffffff, 0.14, (s, k) => {
              s.rotation = rot + Math.PI / 4 - k;
              s.scale.set(core * (1.2 - k * 0.5));
              s.alpha = 1 - k;
            });
          }
        }
        if (e.who === 'm' && depth === 0 && (e.ins || e.exec || e.extra)) this.insHit(e, px, py + 8);
        break;
      }
      case 'miss': {
        if (e.kind === 'block') this.blockFx(e.x * TILE, e.y * TILE, f);
        // Esquiva/bloqueio: no máximo um texto por meio segundo no mesmo lugar (empilhava "BLQ" sobre a heroína).
        const mx = e.x * TILE; const my = e.y * TILE - 18;
        if ((this.opts.damageNumbers?.() ?? 'all') !== 'all' || !numberAllowed('info', false, this.liveNumbers)) break;
        if (this.recentInfo.some((r) => this.time - r.t < 0.5 && Math.abs(r.x - mx) < 12 && Math.abs(r.y - my) < 12)) break;
        this.recentInfo = [...this.recentInfo.filter((r) => this.time - r.t < 0.5), { x: mx, y: my, t: this.time }];
        const word = e.kind === 'evade' ? 'ESQ' : 'BLQ';
        this.besideHero('info', word, wordBesideX(mx, (word.length * GLYPH7_ADVANCE * glyphScale(this.res, false)) / 2), e.x * TILE, e.y * TILE, 0, INFO_COLORS.info);
        break;
      }
      case 'heal': {
        // Cura logo depois de outra soma no número que já sobe.
        const last = this.recentNumbers.findLast((r) => r.kind === 'heal' && this.time - r.t <= HEAL_MERGE && r.c.parent);
        if (last) {
          last.v += e.v;
          last.t = this.time;
          this.setNumberText(last.c, `+${shortNumber(last.v)}`, INFO_COLORS.heal);
          break;
        }
        const text = `+${shortNumber(e.v)}`;
        const halfW = (text.length * GLYPH7_ADVANCE * glyphScale(this.res, false)) / 2;
        this.besideHero('heal', text, healBesideX(e.x * TILE, halfW), e.x * TILE, e.y * TILE, e.v, INFO_COLORS.heal);
        break;
      }
      case 'cast':
        this.castFx(e, f);
        if (e.ins || e.fresh) this.insCast(e);
        break;
      case 'die': {
        const color = e.tier < 0 ? 0xc07af0 : KIND_PARTICLE[e.kind] ?? 0xffffff;
        this.deathFx(e.x * TILE, e.y * TILE, e.tier, color);
        if (e.kind === 'conjurer') this.conjurerDeath(e.x * TILE, e.y * TILE);
        if (e.tier >= 0) {
          const big = e.tier === 3 ? 2.5 : e.tier === 2 ? 1.75 : e.tier === 1 ? 1.5 : 1;
          this.stains.add(e.x * TILE, e.y * TILE + 2, STAIN_COLOR[e.kind] ?? STAIN_DEFAULT, big, this.rng.next());
        }
        if (e.kind === 'brood' && this.swarmOn) this.swarmKills++;
        if (e.tier >= 0) {
          this.streak++;
          this.streakT = 1.6;
        }
        break;
      }
      case 'drop':
        this.afterBossDeath(() => this.dropFx(e.x * TILE, e.y * TILE, e.r, e.label, e.better));
        break;
      case 'matk': {
        // Golpe de monstro: garra (Aparição, Cria da Ruptura) ou corte curto; perto do monstro, na direção da heroína.
        const claw = e.kind === 'wraith' || e.kind === 'rupture_spawn' || e.kind === 'brood';
        const mx = e.x * TILE + Math.cos(e.a) * TILE * 0.6;
        const my = e.y * TILE - 8 + Math.sin(e.a) * TILE * 0.4;
        const tex = claw ? this.fxArt.claw : this.fxArt.slash;
        const sc = (claw ? 14 : 18) / tex.width;
        this.addSprite(tex, mx, my, claw ? 0xc8ecff : 0xd8d0c4, 0.18, (s, k) => {
          s.rotation = e.a + (claw ? 0.6 : -0.6 + k * 1.1);
          s.scale.set(sc * (0.9 + k * 0.2));
          s.alpha = (1 - k) * 0.85;
        });
        break;
      }
      case 'slam': {
        const col = ELEMENT_COLOR[e.dt] ?? 0xffffff;
        if (e.dt === 'cold') {
          // Golpe de frio: espinhos de gelo brotando do chão.
          const sc = (e.r * TILE * 2.2) / this.fxArt.icespikes.width;
          this.addSprite(this.fxArt.icespikes, e.x * TILE, e.y * TILE - 4, 0xffffff, 0.45, (s, k) => {
            s.scale.set(sc * (0.5 + Math.min(1, k * 3) * 0.5), sc * 0.75 * (0.5 + Math.min(1, k * 3) * 0.5));
            s.alpha = k < 0.6 ? 1 : (1 - k) / 0.4;
          });
        }
        this.addSprite(this.fx.ring, e.x * TILE, e.y * TILE, col, 0.35, (s, k) => {
          s.scale.set(((e.r * TILE * 2) / 64) * (0.6 + k * 0.5), ((e.r * TILE * 2) / 64) * (0.6 + k * 0.5) * 0.75);
          s.alpha = 1 - k;
        });
        if (e.dt !== 'cold') this.dustPuff(e.x * TILE, e.y * TILE, e.r * TILE * 1.8, 0.5);
        this.burst(e.x * TILE, e.y * TILE, col, 12, 60);
        this.debris(e.x * TILE, e.y * TILE, 8, 55);
        this.kick(FEEL.slam.trauma);
        break;
      }
      case 'spawn':
        this.burst(e.x * TILE, e.y * TILE - 4, 0xc07af0, 6, 30);
        break;
      case 'conjure':
        this.conjureWarn(e.x * TILE, e.y * TILE, e.wind);
        break;
      case 'brood':
        break; // o surgimento sai por cria, quando ela aparece no quadro (broodPop)
      case 'event': {
        if (e.id === 'swarm') { this.swarmEvent(e.state, e.x * TILE, e.y * TILE); break; }
        const chestLike = e.id === 'coffer' || e.id === 'treasure' || e.id === 'ambush';
        const col = e.id === 'rupture' ? 0xc07af0 : e.id === 'ambush' && e.state === 'sealed' ? 0xff3a2a : chestLike ? 0xffd84a : e.id === 'wave' ? 0xff6a3a : e.id === 'merchant' ? 0xffc04a : 0x9ff3ff;
        if (e.id === 'merchant' && e.state === 'met') this.merchantGreetAt = this.time;
        if (e.id === 'merchant' && e.state === 'appear') {
          // Mercador Errante chegou à sala: coluna de luz dourada e moedas subindo (o som próprio sai de src/audio/layers.ts),
          // para quem não estava olhando perceber; sem tremida (não é perigo).
          const mx = e.x * TILE;
          const my = e.y * TILE;
          const lh = 120 / this.fxArt.beam.height;
          this.addSprite(this.fxArt.beam, mx, my, 0xffc04a, 1.6, (s, k) => {
            s.anchor.set(0.5, 1);
            s.scale.set(lh * 1.4, lh * (0.3 + k * 0.9));
            s.alpha = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8;
          });
          const cs = 32 / this.fxArt.coins.width;
          this.addSprite(this.fxArt.coins, mx, my - 6, 0xffffff, 1.2, (s, k) => {
            s.scale.set(cs * (0.5 + k * 0.6));
            s.position.set(mx, my - 6 - k * 22);
            s.alpha = k < 0.4 ? 1 : 1 - (k - 0.4) / 0.6;
          });
          this.burst(mx, my - 8, 0xffe08a, 18, 50);
          break;
        }
        if (e.id === 'wave') {
          // Reforço entrando pela porta: nuvem de poeira e brasas na entrada (antes, um anel que passava por cima da parede).
          this.dustPuff(e.x * TILE, e.y * TILE, 60, 0.7);
          this.burst(e.x * TILE, e.y * TILE - 4, col, 10, 40);
          break;
        }
        this.addSprite(this.fx.ring, e.x * TILE, e.y * TILE, col, 0.6, (s, k) => {
          s.scale.set(0.3 + k * 1.6, (0.3 + k * 1.6) * 0.75);
          s.alpha = 1 - k;
        });
        this.burst(e.x * TILE, e.y * TILE, col, 16, 55);
        if (chestLike && e.state === 'open') {
          // Baú aberto (cofre, emboscada vencida, tesouro do chefe): coluna de luz dourada (a arte do drop), estouro grande e um tremor curto.
          const bx = e.x * TILE;
          const by = e.y * TILE;
          const lh = 90 / this.fxArt.beam.height;
          this.addSprite(this.fxArt.beam, bx, by, 0xffd84a, 1.1, (s, k) => {
            s.anchor.set(0.5, 1);
            s.scale.set(lh * 1.9, lh * (0.4 + k * 0.8));
            s.alpha = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
          });
          this.burst(bx, by - 8, 0xffe08a, 26, 75);
          const cs = 40 / this.fxArt.coins.width;
          this.addSprite(this.fxArt.coins, bx, by - 10, 0xffffff, 0.8, (s, k) => {
            s.scale.set(cs * (0.4 + k * 0.9));
            s.position.set(bx, by - 10 - k * 8);
            s.alpha = k < 0.3 ? 1 : 1 - (k - 0.3) / 0.7;
          });
          this.kick(FEEL.coffer.trauma);
        }
        break;
      }
      case 'level': {
        const hx = this.hx * TILE;
        const hy = this.hy * TILE;
        // Coluna de luz dourada que sobe na heroína (mesma arte do drop) + faíscas + "+1".
        const lh = 70 / this.fxArt.beam.height;
        this.addSprite(this.fxArt.beam, hx, hy + 3, 0xffd84a, 1.1, (sp, k) => {
          sp.position.set(this.heroPx, this.heroPy + 3);
          sp.anchor.set(0.5, 1);
          sp.scale.set(lh * 1.2, lh * (0.4 + Math.min(1, k * 4) * 0.6));
          sp.alpha = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
        });
        for (let i = 0; i < 18; i++) this.spark(hx + (this.rng.next() - 0.5) * 16, hy, 0xffd84a, 0, -40 - this.rng.next() * 60, 0.9, -10);
        // A heroína acende inteira (silhueta dourada somada), um anel de luz abre nos pés e a luz dela cresce um instante.
        this.overlay.flash(0xffe6a0, 0.9, 0.55);
        this.addSprite(this.fx.ring, hx, hy + 3, 0xffe08a, 0.6, (s, k) => {
          s.position.set(this.heroPx, this.heroPy + 3);
          const d = ((TILE * 4.4) / 64) * (0.2 + k * 0.8);
          s.scale.set(d, d * 0.55);
          s.alpha = 0.95 * (1 - k);
        });
        this.lightBoost = 1;
        // Quantos subiram (dois de uma vez vêm num evento só); o nível em si já está no HUD e na crônica.
        const gain = this.heroLevel > 0 ? Math.max(1, e.level - this.heroLevel) : 1;
        this.heroLevel = e.level;
        this.number(`+${gain}`, hx, hy - 26, INFO_COLORS.level, true);
        break;
      }
      case 'trig':
        // Pira Adormecida: a brasa guardada é estado (PyreField) e a detonação é um estouro só, fora do teto por quadro.
        if (e.e === 'bank') break;
        if (e.e === 'pyre') { this.framePyre.push(e.x, e.y); break; }
        // Os demais esperam o fim do quadro para serem agrupados (groupTrigs).
        this.frameTrigs.push(e);
        break;
      case 'chain':
        this.chainEnd(e);
        break;
      case 'pickup':
        break;
    }
  }

  /**
   * Efeito de gatilho (frente de combate, `src/sim/triggers.ts`): raio que salta, onda, estouro, estilhaços, brasas no
   * chão, invocação e ganho no bloqueio. Cor pelo elemento (físico esquenta pelo elo da cadeia) e um pouco maior a cada
   * elo. Chega já agrupado (`groupTrigs`): `merged` é quantos eventos colados este desenho representa.
   */
  private trigEffect(e: Extract<FrameFx, { t: 'trig' }>, merged = 1): void {
    const x = e.x * TILE;
    const y = e.y * TILE;
    const warm = chainColor(e.d);
    // Gatilho de Insígnia (src "ins_..."): no físico, a cor da família (brasa) no lugar do branco do golpe direto.
    const fam = e.el === 'phys' && !warm ? insFamilyTint((e as { src?: string }).src) : null;
    const col = fam ?? (e.el !== 'phys' ? ELEMENT_COLOR[e.el] ?? 0xffffff : warm ? hexNum(warm) : 0xffffff);
    // Cresce 10% por elo até o 4º e 6% por elo do 5º ao 8º (Ruína em Cadeia): o 8º é 1,64× o direto, sem tomar a tela.
    const dd = Math.max(0, Math.min(8, e.d));
    // Estouros colados juntados num só (groupTrigs) saem um pouco maiores, até 1,5×.
    const grow = (1 + Math.min(4, dd) * 0.1 + Math.max(0, dd - 4) * 0.06) * groupGrow(merged);
    // Notável da árvore que disparou (`src`, id do gatilho; a F11 manda): efeito próprio por cima do genérico.
    const src = (e as { src?: string }).src;
    if (src && this.notableFx(src, e, x, y, col, grow)) return;
    switch (e.e) {
      case 'arc': {
        // Raio em zigue-zague de alvo em alvo (pares x, y em `pts`), com brilho largo por baixo e estalo em cada alvo.
        const pts = e.pts ?? [];
        for (let i = 0; i + 3 < pts.length; i += 2) {
          const ax = pts[i]! * TILE; const ay = pts[i + 1]! * TILE - 8;
          const bx = pts[i + 2]! * TILE; const by = pts[i + 3]! * TILE - 8;
          this.bolt(ax, ay, bx, by, col);
          this.addSprite(this.fxArt.hit, bx, by, col, 0.14, (s, k) => {
            s.scale.set((12 / this.fxArt.hit.width) * (0.6 + k * 0.6));
            s.alpha = 1 - k;
          });
        }
        break;
      }
      case 'shockwave':
      case 'explode': {
        // Explosão de brasa em pixel art (antes, um anel dourado chapado igual para tudo): cresce e esquenta com o elo;
        // a onda sai achatada pela câmera, com poeira; o estouro, redondo, com clarão no miolo e faíscas.
        const blast = e.e !== 'shockwave';
        this.explosion(x, blast ? y - 6 : y, Math.max(0.6, e.r) * TILE * 2 * grow, col, blast ? 0.8 : 0.6, 0.4 + Math.min(3, dd) * 0.05 + Math.max(0, dd - 3) * 0.02);
        if (blast) {
          const core = 16 / this.fxArt.hit.width;
          this.addSprite(this.fxArt.hit, x, y - 6, 0xffffff, 0.12, (s, k) => {
            s.scale.set(core * grow * (0.6 + k * 0.8));
            s.alpha = 1 - k;
          });
          this.burst(x, y - 6, col, 6, 55);
        } else this.dustPuff(x, y, e.r * TILE * 1.6, 0.45, 0xb0a088, 0.5);
        break;
      }
      case 'shards': {
        // Estilhaços: os cortes voam como projéteis; aqui, o estalo de cristal no ponto de saída.
        const sz = (14 / this.fxArt.hit.width) * grow;
        this.addSprite(this.fxArt.hit, x, y - 8, 0xdff4ff, 0.16, (s, k) => {
          s.rotation = Math.PI / 4;
          s.scale.set(sz * (0.6 + k * 0.6));
          s.alpha = 1 - k;
        });
        this.burst(x, y - 8, 0xbfe8ff, 5, 70);
        break;
      }
      case 'embers': {
        // Brasas: chama curta onde caem (o círculo em brasa fica no chão enquanto dura; ver syncGround).
        this.addSprite(this.fx.disc, x, y, 0xff7a2a, 0.3, (s, k) => {
          const d = ((e.r * TILE * 2) / 64) * (0.5 + k * 0.5);
          s.scale.set(d, d * 0.55);
          s.alpha = 0.6 * (1 - k);
        });
        this.burst(x, y - 2, 0xff9a3a, 6, 35);
        break;
      }
      case 'summon': {
        // Invocação: coluna fria curta e anel onde a lâmina surge.
        const lh = 34 / this.fxArt.beam.height;
        this.addSprite(this.fxArt.beam, x, y + 3, 0x9ff3ff, 0.5, (s, k) => {
          s.anchor.set(0.5, 1);
          s.scale.set(lh * 0.8, lh * (0.4 + Math.min(1, k * 5) * 0.6));
          s.alpha = 0.9 * (1 - k);
        });
        this.addSprite(this.fx.ring, x, y, 0x9ff3ff, 0.35, (s, k) => {
          const d = ((TILE * 2.2) / 64) * (0.3 + k * 0.7);
          s.scale.set(d, d * 0.55);
          s.alpha = 0.9 * (1 - k);
        });
        this.burst(x, y - 6, 0x9ff3ff, 6, 45);
        break;
      }
      case 'grant': {
        // Ganho no bloqueio (Fúria, carga de poção): faíscas douradas subindo e um brilho leve no corpo dela.
        for (let i = 0; i < 6; i++) this.spark(this.heroPx + (this.rng.next() - 0.5) * 12, this.heroPy - 4, 0xffc04a, 0, -40 - this.rng.next() * 30, 0.6, -10);
        this.overlay.flash(0xffd890, 0.35, 0.25);
        break;
      }
      default:
        this.burst(x, y - 6, col, 4, 40);
    }
  }

  /**
   * Efeito próprio do notável da árvore que disparou o gatilho (`src` = id do gatilho em classes.json, F11). Devolve
   * true quando desenhou tudo; false para o efeito genérico do tipo vir por baixo (o notável só soma uma camada).
   */
  private notableFx(src: string, e: Extract<FrameFx, { t: 'trig' }>, x: number, y: number, col: number, grow: number): boolean {
    const r = Math.max(0.6, e.r) * TILE;
    switch (src) {
      case 'node_hemorrhage':
      case 'node_keen_bleed': {
        // Sangue em vez de brasa: quem morre sangrando espalha o sangramento (Hemorragia, com o anel do alcance); o
        // crítico que faz sangrar (Gume Afiado) é um respingo pequeno no alvo.
        const big = src === 'node_hemorrhage';
        // O respingo do Gume Afiado nunca menor que 1,6 tile (o alcance dele é pequeno; menor que isso, some no golpe).
        const sc = Math.max(r * 2 * (big ? 0.9 : 0.7), big ? 0 : TILE * 1.6) * grow / this.fxArt.sangue.width;
        const rot = this.rng.next() * Math.PI * 2;
        this.groundSprite(this.fxArt.sangue, x, y - 2, 0xffffff, big ? 0.6 : 0.5, (s, k) => {
          const g = k < 0.25 ? 0.4 + 0.6 * (k / 0.25) : 1 + (k - 0.25) * 0.1;
          s.rotation = rot;
          s.scale.set(sc * g, sc * g * 0.7);
          s.alpha = k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5;
        });
        this.burst(x, y - 8, 0xc01828, big ? 6 : 3, big ? 55 : 40);
        if (big) {
          const d = (r * 2 * grow) / 64;
          this.addSprite(this.fx.ring, x, y, 0xd02040, 0.4, (s, k) => {
            s.scale.set(d * (0.3 + k * 0.7), d * 0.55 * (0.3 + k * 0.7));
            s.alpha = 0.6 * (1 - k);
          });
        }
        return true;
      }
      case 'node_corpse_burst':
        // Corpos que Estouram (o gatilho cedo da árvore, 20% ao matar): estouro menor que o menor fim de cadeia, para a
        // escala ler certo (comum < cadeia < Voto), com ossos e carne voando (o corpo é que estoura) e sem clarão.
        this.explosion(x, y - 6, corpseBurstDiameter(e.r, grow) * TILE, col, 0.8, 0.35);
        this.burst(x, y - 6, 0xeadfc4, 4, 75);
        this.burst(x, y - 6, 0x8a2a20, 3, 50);
        return true;
      case 'node_bone_shards':
        this.shardsFx(x, y, grow, 0xf2e6c8, 0xe0d2b0);
        return true;
      case 'node_killer_shards':
        this.shardsFx(x, y, grow, 0xfff0b0, 0xffd870);
        return true;
      case 'node_vengeance_barbs':
        this.shardsFx(x, y, grow, 0xd8e4f4, 0xa8b8d0);
        return true;
      case 'node_chain_reaction': {
        // Reação em Cadeia: a onda corre como um anel na cor do elo (é ela que leva a cadeia adiante).
        const d = (r * 2.2 * grow) / 64;
        this.addSprite(this.fx.ring, x, y, col === 0xffffff ? 0xffc04a : col, 0.4, (s, k) => {
          s.scale.set(d * (0.25 + k * 0.75), d * 0.55 * (0.25 + k * 0.75));
          s.alpha = 0.55 * (1 - k);
        });
        return false;
      }
      case 'node_concussion': {
        // Concussão: pancada seca, sem brasa: anel branco curto e rápido e poeira (o atordoado aparece no monstro).
        const d = (r * 2 * grow) / 64;
        this.addSprite(this.fx.ring, x, y, 0xf0f0ff, 0.22, (s, k) => {
          s.scale.set(d * (0.2 + k * 0.8), d * 0.55 * (0.2 + k * 0.8));
          s.alpha = 0.9 * (1 - k);
        });
        this.addSprite(this.fxArt.hit, x, y - 8, 0xffffff, 0.14, (s, k) => {
          s.scale.set((18 / this.fxArt.hit.width) * (0.6 + k * 0.6));
          s.alpha = 1 - k;
        });
        this.dustPuff(x, y, r * 1.4, 0.4, 0xc8c0b0, 0.45);
        return true;
      }
      case 'node_quake_step':
      case 'node_aftershock': {
        // Passo Sísmico e Réplica: o chão racha e brilha onde o tremor nasce, com poeira e pedras; a Réplica (elite ou
        // maior morto) é maior, treme a tela e abre um anel de poeira.
        const big = src === 'node_aftershock';
        this.crackFx(x, y, r * 2 * grow * (big ? 1.2 : 1), big ? 0.9 : 0.65);
        this.dustPuff(x, y, r * (big ? 2.4 : 1.6), big ? 0.7 : 0.5, 0xb0a088, 0.55);
        this.debris(x, y, big ? 10 : 5, big ? 80 : 55);
        if (big) {
          const d = (r * 2.4 * grow) / 64;
          this.groundSprite(this.fx.ring, x, y, 0x8a7a64, 0.5, (s, k) => {
            s.scale.set(d * (0.3 + k * 0.7), d * 0.55 * (0.3 + k * 0.7));
            s.alpha = 0.7 * (1 - k);
          });
          this.kick(FEEL.chain.trauma, FEEL.chain.cap, 'aftershock', FEEL.chain.cooldown);
        }
        return true;
      }
      case 'node_retaliate': {
        // Retaliação: o bloqueio devolve uma onda de aço a partir dela (não de brasa).
        const d = (r * 2 * grow) / 64;
        this.addSprite(this.fx.ring, x, y, 0xb8d4ff, 0.32, (s, k) => {
          s.scale.set(d * (0.2 + k * 0.8), d * 0.55 * (0.2 + k * 0.8));
          s.alpha = 0.9 * (1 - k);
        });
        this.dustPuff(x, y, r * 1.5, 0.4, 0xb8b0a8, 0.4);
        this.burst(x, y - 8, 0xd8e8ff, 5, 70);
        return true;
      }
      default:
        return false;
    }
  }

  /** Estilhaços na cor da fonte (osso, lâmina, farpa): estalo no ponto de saída e lascas voando. */
  private shardsFx(x: number, y: number, grow: number, tint: number, chip: number): void {
    // Maior e mais longo que o estalo genérico (os estilhaços em si voam como projéteis): estrela, anel curto na cor do
    // notável e lascas, para o "de onde saiu" ler mesmo de longe.
    const sz = (20 / this.fxArt.hit.width) * grow;
    this.addSprite(this.fxArt.hit, x, y - 8, tint, 0.22, (s, k) => {
      s.rotation = Math.PI / 4;
      s.scale.set(sz * (0.6 + k * 0.6));
      s.alpha = 1 - k;
    });
    const d = (TILE * 1.6 * grow) / 64;
    this.addSprite(this.fx.ring, x, y - 4, tint, 0.26, (s, k) => {
      s.scale.set(d * (0.3 + k * 0.7), d * 0.6 * (0.3 + k * 0.7));
      s.alpha = 0.7 * (1 - k);
    });
    this.burst(x, y - 8, chip, 7, 90);
  }

  /** Chão rachado (arte do FLUX `fx/racha.png`): abre rápido, brilha e apaga, embaixo dos personagens. */
  private crackFx(x: number, y: number, diameter: number, life: number): void {
    const sc = diameter / this.fxArt.racha.width;
    const rot = this.rng.next() * Math.PI * 2;
    const s = this.groundAddPool.take();
    s.texture = this.fxArt.racha;
    s.anchor.set(0.5);
    s.tint = 0xffa060;
    s.position.set(x, y);
    const step = (k: number) => {
      const g = k < 0.15 ? 0.5 + 0.5 * (k / 0.15) : 1;
      s.rotation = rot;
      s.scale.set(sc * g, sc * g * 0.55);
      s.alpha = k < 0.3 ? 1 : 1 - (k - 0.3) / 0.7;
    };
    step(0);
    this.addEffect(s, life, step, () => this.groundAddPool.give(s));
  }

  /**
   * Bloqueio da heroína (o Bastião bloqueia até 75%): arco de escudo do lado de quem bateu, faíscas de metal e um brilho
   * curto no corpo. Com o Bastião, o arco é de bronze e maior. No máximo um a cada 0,1 s (três de cada quatro golpes
   * numa horda são bloqueados: o arco é curto e não empilha).
   */
  private blockFx(hx: number, hy: number, f: FrameSnapshot): void {
    if (this.time - this.blockAt < 0.1) return;
    this.blockAt = this.time;
    this.blockCount++;
    // Quem bateu: o golpe de monstro do quadro mais perto dela; sem ele, o monstro vivo mais perto.
    let best = Infinity; let ax = hx; let ay = hy;
    for (const e of f.fx) {
      if (e.t !== 'matk') continue;
      const d = (e.x * TILE - hx) ** 2 + (e.y * TILE - hy) ** 2;
      if (d < best) { best = d; ax = e.x * TILE; ay = e.y * TILE; }
    }
    if (best === Infinity) {
      for (const v of this.monsters.values()) {
        const d = (v.x * TILE - hx) ** 2 + (v.y * TILE - hy) ** 2;
        if (d < best) { best = d; ax = v.x * TILE; ay = v.y * TILE; }
      }
    }
    const a = best === Infinity ? 0 : Math.atan2(ay - hy, ax - hx);
    const bastion = this.vowSet.has(VOW.bastion);
    const tint = bastion ? 0xffe2b0 : 0xcfe0ff;
    // Na borda do corpo, do lado de quem bateu (mais perto, a cópia dela por cima dos efeitos escondia o arco).
    const cx = hx + Math.cos(a) * 13;
    const cy = hy - 10 + Math.sin(a) * 8;
    const sc = (bastion ? 24 : 18) / this.fxArt.bloqueio.height;
    this.addSprite(this.fxArt.bloqueio, cx, cy, tint, 0.3, (s, k) => {
      s.rotation = a + BLOCK_ART_ANGLE;
      s.scale.set(sc * (0.85 + k * 0.3));
      s.alpha = 1 - k * k;
    });
    for (let i = 0; i < 3; i++) {
      const sa = a + (this.rng.next() - 0.5) * 1.6;
      this.spark(cx, cy, bastion ? 0xffd890 : 0xe8f0ff, Math.cos(sa) * 70, Math.sin(sa) * 50 - 20, 0.3, 120);
    }
    this.overlay.flash(tint, 0.3, 0.15);
  }

  /**
   * Pira Adormecida detonando (a suprema, Voto da Fúria): as brasas acendem brancas todas juntas (`PYRE_INHALE`, o mesmo
   * tempo da inspiração do som), e então cada uma vira uma coluna de fogo com explosão, numa onda do centro da pira para
   * fora; no centro, o estouro em massa completo com o "×N" das brasas (onda, clarão, pausa, tremida, ícone da suprema).
   * Tudo agendado agora, sem callback por brasa (com 100 brasas, a fila de efeitos não pode encher no meio do laço).
   */
  private pyreDetonate(pts: readonly number[]): void {
    const n = Math.floor(pts.length / 2);
    if (n === 0) return;
    this.pyreCount++;
    const delays = rippleDelays(pts);
    // Com "Reduzir tremidas e flashes", metade das colunas (as explosões no chão ficam todas).
    const picks = pillarPicks(n, this.opts.reduceFx() ? PYRE_MAX_PILLARS / 2 : PYRE_MAX_PILLARS);
    // Lugar para tudo de uma vez (inspiração, coluna e explosão por brasa, mais o estouro do centro).
    const need = n * 3 + 40;
    if (this.effects.length + need > MAX_EFFECTS) this.retireOldest(this.effects.length + need - MAX_EFFECTS);
    let cx = 0; let cy = 0; let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
    const emberSc = 8 / this.fxArt.brasa.width;
    const pillarSc = 46 / this.fxArt.pira.height;
    const boomSc = (TILE * 2.4) / this.fxArt.boom.width;
    for (let i = 0; i < n; i++) {
      const x = Math.round(pts[i * 2]! * TILE);
      const y = Math.round(pts[i * 2 + 1]! * TILE + 2);
      cx += x; cy += y;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      const at = PYRE_INHALE + delays[i]!;
      // Inspiração: a brasa cresce e fica branca até estourar.
      this.addSprite(this.fxArt.brasa, x, y, 0xffe8b0, at, (s, k) => {
        const t = k * at;
        const kk = Math.min(1, t / PYRE_INHALE);
        s.scale.set(emberSc * (1 + kk * 1.4), emberSc * 0.8 * (1 + kk * 1.4));
        s.alpha = 0.7 + 0.3 * kk;
      });
      // Explosão no chão (mais baixa que a da cadeia, para a coluna ler por cima).
      const rot = this.rng.next() * Math.PI * 2;
      const boomLife = at + 0.45;
      this.addSprite(this.fxArt.boom, x, y - 2, 0xffa040, boomLife, (s, k) => {
        const t = k * boomLife - at;
        if (t < 0) { s.alpha = 0; return; }
        const q = t / 0.45;
        const g = q < 0.3 ? 0.35 + 0.65 * (1 - (1 - q / 0.3) ** 2) : 1 + (q - 0.3) * 0.15;
        s.rotation = rot;
        s.scale.set(boomSc * g, boomSc * g * 0.6);
        s.alpha = q < 0.45 ? 1 : 1 - (q - 0.45) / 0.55;
      });
      if (!picks[i]) continue;
      // Coluna de fogo subindo do lugar da brasa (altura variando ±15% para a fileira não sair igual): sobe em 0,13 s,
      // fica acesa até a metade e apaga encolhendo um pouco.
      const pillarLife = at + PILLAR_LIFE;
      const tall = pillarSc * (0.85 + this.rng.next() * 0.3);
      this.addSprite(this.fxArt.pira, x, y + 2, 0xffe0a0, pillarLife, (s, k) => {
        const t = k * pillarLife - at;
        s.anchor.set(0.5, 1);
        if (t < 0) { s.alpha = 0; return; }
        const q = t / PILLAR_LIFE;
        const rise = q < 0.16 ? 0.3 + 0.7 * (q / 0.16) : 1 + (q - 0.16) * 0.08;
        s.scale.set(pillarSc * (1 - q * 0.2), tall * rise);
        s.alpha = q < 0.55 ? 0.85 : 0.85 * (1 - (q - 0.55) / 0.45);
      });
    }
    cx /= n; cy /= n;
    this.overlay.flash(0xffc070, 0.6, PYRE_INHALE + 0.3);
    this.lightBoost = 1;
    const spread = Math.max(maxX - minX, maxY - minY);
    this.addEffect(null, PYRE_INHALE, () => undefined, () => {
      this.massBurst(n, cx, cy, spread, { tier: 'full', record: false, firstBig: false });
    });
  }

  /**
   * Sala de enxame (F6). `active`: a leitura antes da luta (o chão acende violeta em volta do Conjurador, uma onda corre
   * para fora e faíscas sobem; o zumbido sai de layers.ts); `done` (o Conjurador morreu): o "×N" das crias que caíram na
   * sala, grande e violeta, onde ele morreu.
   */
  private swarmEvent(state: string, x: number, y: number): void {
    if (state === 'active') {
      this.swarmOn = true;
      this.swarmKills = 0;
      const d = (TILE * 9) / this.fx.discSoft.width;
      this.groundSprite(this.fx.discSoft, x, y, CONJURER_AURA, 1.6, (s, k) => {
        s.scale.set(d * (0.6 + k * 0.4), d * 0.5 * (0.6 + k * 0.4));
        s.alpha = 0.5 * (k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8);
      });
      const r = (TILE * 10) / this.fx.ringSoft.width;
      this.addSprite(this.fx.ringSoft, x, y, CONJURER_RUNE, 0.9, (s, k) => {
        s.scale.set(r * (0.15 + k * 0.85), r * 0.5 * (0.15 + k * 0.85));
        s.alpha = 0.7 * (1 - k);
      });
      for (let i = 0; i < 10; i++) this.spark(x + (this.rng.next() - 0.5) * TILE * 5, y, CONJURER_RUNE, 0, -25 - this.rng.next() * 25, 0.9, -8);
      return;
    }
    if (state !== 'done') return;
    this.swarmOn = false;
    if (this.swarmKills > 0) this.comboNumber('swarm', `x${this.swarmKills}`, x, y - 34, '#d8a8ff', true);
  }

  /**
   * Aviso de conjuração (o Conjurador prepara uma onda por `wind` s): o chão onde as crias vão surgir escurece em
   * violeta e oito runas acendem uma a uma no círculo, girando devagar; luz subindo no Conjurador.
   */
  private conjureWarn(x: number, y: number, wind: number, radius = SWARM_WARN_TILES): void {
    const life = Math.max(0.3, wind) + 0.2;
    const until = Math.max(0.3, wind) / life;
    const R = radius * TILE;
    const d = (R * 2) / this.fxArt.warn.width;
    this.groundSprite(this.fxArt.warn, x, y, CONJURER_AURA, life, (s, k) => {
      s.scale.set(d * (0.85 + Math.min(1, k / until) * 0.15), d * 0.5 * (0.85 + Math.min(1, k / until) * 0.15));
      s.alpha = k < until ? 0.15 + 0.4 * (k / until) : 0.55 * (1 - (k - until) / (1 - until));
    });
    const calm = this.opts.reduceFx() || this.opts.testMode;
    // Borda clara que se fecha até o círculo das crias: separa o aviso do brilho violeta da sala (mesma cor).
    const rd = (R * 2) / this.fx.ringSoft.width;
    this.addSprite(this.fx.ringSoft, x, y, CONJURER_RUNE, life, (s, k) => {
      const g = Math.min(1, k / until);
      const sc = rd * (1.2 - 0.2 * g);
      s.scale.set(sc, sc * 0.5);
      const pulse = calm ? 1 : 0.8 + 0.2 * Math.sin(k * life * 14);
      s.alpha = (k < until ? 0.25 + 0.3 * g : 0.55 * (1 - (k - until) / (1 - until))) * pulse;
    });
    const sz = 1; // a runa na densidade da textura: ampliada virava uma cruz grossa
    for (let i = 0; i < 8; i++) {
      const on = (i / 8) * until;
      this.addSprite(this.fx.star, x, y, CONJURER_RUNE, life, (s, k) => {
        const p = runePoints(8, R, calm ? 0 : k * life * 0.6)[i]!;
        s.position.set(Math.round(x + p.x), Math.round(y + p.y * 0.5));
        s.scale.set(sz * (k < on ? 0 : 1));
        s.alpha = k < on ? 0 : k < until ? 0.95 : 0.95 * (1 - (k - until) / (1 - until));
      });
    }
    const lh = 34 / this.fxArt.beam.height;
    this.addSprite(this.fxArt.beam, x, y + 2, CONJURER_RUNE, life, (s, k) => {
      s.anchor.set(0.5, 1);
      s.scale.set(lh * 0.6, lh * (0.4 + Math.min(1, k / until) * 0.6));
      s.alpha = 0.6 * (k < until ? k / until : 1 - (k - until) / (1 - until));
    });
  }

  /** Cria surgindo: fumaça violeta subindo do chão, um anel curto e duas faíscas. */
  private broodPop(x: number, y: number): void {
    this.dustPuff(x, y, TILE * 1.4, 0.4, 0x7a3ab0, 0.7);
    const d = (TILE * 1.3) / 64;
    this.addSprite(this.fx.ring, x, y, CONJURER_RUNE, 0.25, (s, k) => {
      s.scale.set(d * (0.3 + k * 0.7), d * 0.5 * (0.3 + k * 0.7));
      s.alpha = 0.8 * (1 - k);
    });
    this.spark(x - 2, y - 4, CONJURER_RUNE, -6, -30, 0.4, -5);
    this.spark(x + 2, y - 4, CONJURER_RUNE, 6, -30, 0.4, -5);
  }

  /**
   * Morte do Elite Conjurador (encerra a sala de enxame): por cima da morte de elite, as runas implodem e estouram em
   * violeta, duas ondas largas, coluna de luz e a pausa e a tremida de um raro (maior que a de um elite comum).
   */
  private conjurerDeath(x: number, y: number): void {
    const d = (TILE * 5) / 64;
    for (const [delay, a0] of [[0, 1], [0.15, 0.6]] as const) {
      this.addSprite(this.fx.ring, x, y, CONJURER_AURA, 0.7, (s, k) => {
        const kk = Math.max(0, (k - delay) / (1 - delay));
        s.scale.set(d * (0.2 + kk * 0.8), d * 0.55 * (0.2 + kk * 0.8));
        s.alpha = k < delay ? 0 : a0 * (1 - kk);
      });
    }
    this.explosion(x, y - 6, TILE * 3.4, CONJURER_RUNE, 0.8, 0.6);
    const lh = 60 / this.fxArt.beam.height;
    this.addSprite(this.fxArt.beam, x, y + 3, CONJURER_RUNE, 0.9, (s, k) => {
      s.anchor.set(0.5, 1);
      s.scale.set(lh * 1.2, lh * (0.4 + Math.min(1, k * 5) * 0.6));
      s.alpha = 0.9 * (k < 0.1 ? k / 0.1 : 1 - (k - 0.1) / 0.9);
    });
    this.burst(x, y - 10, CONJURER_RUNE, 18, 85);
    this.stop.request(FEEL.rare.stop, this.time, 'rare', FEEL.rare.cooldown);
    this.kick(FEEL.rare.trauma, FEEL.rare.cap, 'rare', FEEL.rare.cooldown);
  }

  /** Runas do Conjurador: anel e seis runas girando nos pés dele (parado com "Reduzir tremidas e flashes"). */
  private stepRune(rune: Container, x: number, y: number, bodyW: number): void {
    rune.position.set(Math.round(x), Math.round(y));
    const ring = rune.children[0] as Sprite;
    const R = Math.max(14, bodyW * 0.9);
    const d = (R * 2) / 64;
    ring.scale.set(d, d * 0.5);
    const pulse = this.opts.reduceFx() ? 0.5 : 0.5 + 0.5 * Math.sin(this.time * 3);
    ring.alpha = 0.35 + 0.2 * pulse;
    const phase = this.opts.reduceFx() || this.opts.testMode ? 0 : this.time * 0.7;
    const pts = runePoints(6, R, phase);
    const sz = 6 / this.fx.star.width;
    for (let k = 0; k < 6; k++) {
      const g = rune.children[k + 1] as Sprite;
      g.position.set(Math.round(pts[k]!.x), Math.round(pts[k]!.y * 0.5));
      g.scale.set(sz);
      g.alpha = 0.6 + 0.3 * pulse;
    }
  }

  /**
   * Insígnias no golpe direto (F13): Brutalidade (estrela maior e escura, faíscas de sangue seco, recuo dobrado),
   * Sangramento (gotas caindo), Vampiro (gotas indo do alvo até a heroína), Carrasco (corte vermelho no golpe que executa)
   * e Corrente (linha de luz do golpe principal até o alvo extra). Teto de INS_PER_FRAME por quadro.
   */
  private insHit(e: Extract<FrameFx, { t: 'hit' }>, x: number, y: number): void {
    const ins = e.ins ?? [];
    if (!e.extra && ins.includes('chain')) this.insMain = { x, y };
    if (!this.insFx.take()) return;
    if (ins.includes('brutality')) {
      const st = brutalStar(14);
      const sz = st.size / this.fxArt.hit.width;
      const rot = this.rng.next() * Math.PI;
      // Estrela escura em mistura normal (a cor escura somada some) com o miolo quente aceso por cima.
      this.darkSprite(this.fxArt.hit, x, y, st.tint, 0.22, (s, k) => {
        s.rotation = rot;
        s.scale.set(sz * (0.7 + k * 0.6));
        s.alpha = 0.9 * (1 - k * k);
      });
      this.addSprite(this.fxArt.hit, x, y, 0xff5a30, 0.16, (s, k) => {
        s.rotation = rot + 0.4;
        s.scale.set(sz * 0.45 * (0.8 + k * 0.4));
        s.alpha = 0.8 * (1 - k);
      });
      for (let i = 0; i < 3; i++) this.darkDrop(x, y, 0x5a0808, (this.rng.next() - 0.5) * 50, -20 - this.rng.next() * 25, 0.35, 80);
      for (const v of this.monsters.values()) {
        if (Math.abs(v.x * TILE - x) + Math.abs(v.y * TILE - (y + 6)) < TILE * 0.7) { v.brutalUntil = this.time + 0.15; break; }
      }
    }
    if (ins.includes('bleed')) {
      for (let i = 0; i < 3; i++) this.darkDrop(x + (this.rng.next() - 0.5) * 6, y - 2, 0xa01020, (this.rng.next() - 0.5) * 14, -8, 0.5, 120);
    }
    if (ins.includes('vamp')) {
      const sz = 4 / this.fxArt.hit.width;
      for (let i = 0; i < 2; i++) {
        const off = i * 0.12;
        this.addSprite(this.fxArt.hit, x, y, 0xe02030, 0.45 + off, (s, k) => {
          const kk = Math.max(0, (k * (0.45 + off) - off) / 0.45);
          const p = leechPath(kk, x, y, this.heroPx, this.heroPy - 12);
          s.position.set(Math.round(p.x), Math.round(p.y));
          s.scale.set(sz * (1.2 - kk * 0.5));
          // Chegando na heroína some antes de cobrir o corpo (alfa sobre ela ≤ 0,55).
          s.alpha = kk <= 0 ? 0 : kk < 0.8 ? 0.95 : 0.55 * (1 - (kk - 0.8) / 0.2);
        });
      }
    }
    if (e.exec) {
      // Carrasco: corte vermelho em diagonal no alvo executado.
      const sc = 22 / this.fxArt.slash.width;
      this.addSprite(this.fxArt.slash, x, y, 0xff2a2a, 0.22, (s, k) => {
        s.rotation = -Math.PI / 4;
        s.scale.set(sc * (0.8 + k * 0.4), sc * 0.5);
        s.alpha = 1 - k;
      });
    }
    if (e.extra) {
      // Corrente: linha curta de luz do golpe principal (ou da heroína) até o alvo que só ela alcançou.
      const from = this.insMain ?? { x: this.heroPx, y: this.heroPy - 10 };
      const dx = x - from.x;
      const dy = y - from.y;
      const len = Math.hypot(dx, dy);
      if (len > 2) {
        this.addSprite(Texture.WHITE, (from.x + x) / 2, (from.y + y) / 2, 0xffe6a0, 0.2, (s, k) => {
          s.rotation = Math.atan2(dy, dx);
          s.scale.set(len / Texture.WHITE.width, 1.5 / Texture.WHITE.height);
          s.alpha = 0.9 * (1 - k);
        });
      }
    }
  }

  /**
   * Insígnias no lançamento: Vastidão (runas violeta na borda da área), Pressa (cópias da heroína atrás do golpe), o
   * brilho de runas do 1º golpe depois do encaixe (`fresh`), e liga as marcas do Carrasco e do Impacto por alguns segundos.
   */
  private insCast(e: Extract<FrameFx, { t: 'cast' }>): void {
    const ins = e.ins ?? [];
    const x = e.x * TILE;
    const y = e.y * TILE;
    if (ins.includes('execute')) this.execUntil = this.time + 4;
    if (ins.includes('stun')) this.stunInsUntil = this.time + 4;
    const calm = this.opts.reduceFx() || this.opts.testMode;
    if (ins.includes('wide') && e.r > 0) {
      const R = e.r * TILE;
      const d = (R * 2) / 64;
      this.addSprite(this.fx.ring, x, y, 0xb070ff, 0.35, (s, k) => {
        s.scale.set(d, d * 0.55);
        s.alpha = 0.55 * (1 - k);
      });
      const sz = 6 / this.fx.star.width;
      for (const [i, p] of runePoints(10, R, calm ? 0 : this.time).entries()) {
        this.addSprite(this.fx.star, x + p.x, y + p.y * 0.55, 0xd0a8ff, 0.35, (s, k) => {
          s.scale.set(sz * (1 - k * 0.4));
          s.alpha = (i % 2 === 0 ? 0.95 : 0.7) * (1 - k);
        });
      }
    }
    if (ins.includes('haste')) {
      // Pressa: duas cópias da heroína atrás do golpe, que somem rápido (o mesmo rastro do salto).
      for (let i = 1; i <= 2; i++) {
        const ghost = this.trailPool.take();
        ghost.texture = this.heroBody.texture;
        ghost.anchor.copyFrom(this.heroBody.anchor);
        ghost.scale.copyFrom(this.heroBody.scale);
        ghost.position.set(Math.round(this.hero.x - Math.cos(e.a) * 5 * i), Math.round(this.hero.y - Math.sin(e.a) * 3 * i));
        ghost.tint = 0xa8d8ff;
        const a0 = i === 1 ? 0.45 : 0.28;
        this.addEffect(ghost, 0.2, (k) => { ghost.alpha = a0 * (1 - k); }, () => this.trailPool.give(ghost));
      }
    }
    if (e.fresh) {
      // 1º golpe depois do encaixe: anel de runas douradas sobe em volta da heroína uma vez ("a skill mudou").
      const R = TILE * 1.4;
      const sz = 7 / this.fx.star.width;
      for (const [i, p] of runePoints(8, R, 0).entries()) {
        this.addSprite(this.fx.star, x + p.x, y + p.y * 0.55, 0xffd890, 0.7, (s, k) => {
          s.position.set(Math.round(this.heroPx + p.x), Math.round(this.heroPy + p.y * 0.55 - k * 14));
          s.scale.set(sz * (k < 0.15 ? k / 0.15 : 1));
          s.alpha = (i % 2 === 0 ? 0.95 : 0.75) * (k < 0.6 ? 1 : (1 - k) / 0.4);
        });
      }
      const d = (R * 2) / 64;
      this.addSprite(this.fx.ring, x, y, 0xffd890, 0.5, (s, k) => {
        s.position.set(Math.round(this.heroPx), Math.round(this.heroPy));
        s.scale.set(d * (0.6 + k * 0.4), d * 0.55 * (0.6 + k * 0.4));
        s.alpha = 0.6 * (1 - k);
      });
    }
  }

  /**
   * Marcas das Insígnias nos monstros: caveira do Carrasco sobre quem está abaixo do limite de execução (enquanto a
   * heroína usa uma skill com ele) e anel de choque no chão quando o Impacto atordoa.
   */
  private insMarks(v: MonsterView, frac: number, stunned: boolean): void {
    const execOn = this.execUntil > this.time && v.tier < 3 && frac > 0 && frac < EXECUTE_BELOW;
    if (execOn && !v.skull) {
      // Marca provisória (estrela vermelho-escura) até a caveira em pixel art (lote do FLUX).
      const sk = new Sprite(this.fx.star);
      sk.anchor.set(0.5);
      sk.tint = 0xd01828;
      sk.scale.set(7 / this.fx.star.width);
      sk.y = v.barY - 5;
      v.root.addChild(sk);
      v.skull = sk;
    }
    if (v.skull) v.skull.visible = execOn;
    if (stunned && !v.stunPrev && this.stunInsUntil > this.time && this.stunRings < 8) {
      this.stunRings++;
      const d = (TILE * 1.8) / 64;
      this.groundSprite(this.fx.ring, v.x * TILE, v.y * TILE + 2, 0xfff0c0, 0.3, (s, k) => {
        s.scale.set(d * (0.3 + k * 0.7), d * 0.5 * (0.3 + k * 0.7));
        s.alpha = 0.8 * (1 - k);
      });
    }
    v.stunPrev = stunned;
  }

  /** Pira quase cheia: faíscas subindo das brasas (o "está quase"), mais frequentes quanto mais cheia. */
  private stepPyre(dt: number): void {
    const calm = this.opts.reduceFx();
    this.pyre.step(this.time, calm, this.intensity());
    const fill = this.pyre.fraction;
    if (calm || this.opts.testMode || fill < PYRE_RESTLESS || this.pyre.count === 0) return;
    this.pyreSparkT -= dt;
    if (this.pyreSparkT > 0) return;
    this.pyreSparkT = 0.2 - (fill - PYRE_RESTLESS) * 0.5;
    const at = this.pyre.at(Math.floor(this.rng.next() * this.pyre.count));
    if (at) this.spark(at.x + (this.rng.next() - 0.5) * 3, at.y - 2, fill >= 1 ? 0xffd070 : 0xff8a3a, (this.rng.next() - 0.5) * 8, -28 - this.rng.next() * 18, 0.7, -6);
  }

  /**
   * Explosão de brasa (arte do FLUX, `fx/boom.png`): abre rápido de 35% a 100% do diâmetro, segue crescendo um pouco e
   * some na segunda metade. `squash` achata na vertical (chão visto de cima); `tint` esquenta pelo elo da cadeia.
   */
  private explosion(x: number, y: number, diameter: number, tint: number, squash: number, life: number): void {
    const sc = diameter / this.fxArt.boom.width;
    const rot = this.rng.next() * Math.PI * 2;
    this.addSprite(this.fxArt.boom, x, y, tint, life, (s, k) => {
      const grow = k < 0.3 ? 0.35 + 0.65 * (1 - (1 - k / 0.3) ** 2) : 1 + (k - 0.3) * 0.15;
      s.rotation = rot;
      s.scale.set(sc * grow, sc * grow * squash);
      s.alpha = k < 0.45 ? 1 : 1 - (k - 0.45) / 0.55;
    });
  }

  /** Raio entre dois pontos: miolo fino em zigue-zague e brilho largo por baixo, que somem rápido. */
  private bolt(ax: number, ay: number, bx: number, by: number, col: number): void {
    const len = Math.hypot(bx - ax, by - ay);
    const nx = -(by - ay) / Math.max(1, len);
    const ny = (bx - ax) / Math.max(1, len);
    const segs = Math.max(2, Math.round(len / 10));
    let px = ax; let py = ay;
    for (let k = 1; k <= segs; k++) {
      const j = k === segs ? 0 : (this.rng.next() - 0.5) * 7;
      const qx = ax + ((bx - ax) * k) / segs + nx * j;
      const qy = ay + ((by - ay) * k) / segs + ny * j;
      this.fxLine(px, py, qx, qy, col, 5, 0.45, 0.26);
      this.fxLine(px, py, qx, qy, 0xffffff, 1.5, 1, 0.22);
      px = qx; py = qy;
    }
  }

  /** Traço de luz (somado) que some em `life` segundos. */
  private fxLine(x1: number, y1: number, x2: number, y2: number, tint: number, thick: number, alpha: number, life: number): void {
    const s = this.addPool.take();
    s.texture = Texture.WHITE;
    s.anchor.set(0, 0.5);
    s.tint = tint;
    s.position.set(x1, y1);
    s.rotation = Math.atan2(y2 - y1, x2 - x1);
    s.width = Math.hypot(x2 - x1, y2 - y1) + 1;
    s.height = thick;
    s.alpha = alpha;
    this.addEffect(s, life, (k) => { s.alpha = alpha * (1 - k); }, () => this.addPool.give(s));
  }

  /**
   * Fim de uma cadeia de 3+ elos (skill game-feel): contador "x5" no ponto onde ela acabou, mais quente quanto mais elos,
   * um anel e, com 4+ elos, pausa curta e tremida (desligadas em "reduzir tremidas e flashes").
   */
  private chainEnd(e: Extract<FrameFx, { t: 'chain' }>): void {
    if (!this.chainLabels.take()) return;
    const x = e.x * TILE;
    const y = e.y * TILE;
    // A cor do contador é a do elo mais fundo (a mesma dos números dele): "×8" sai azul, como o 8º elo.
    const color = chainColor(e.n) ?? '#ffc04a';
    this.comboNumber('chain', `x${e.n}`, x, y - 22, color, true);
    // Explosão de brasa maior no fim da cadeia, na cor do contador (mais elos, mais quente e maior).
    this.explosion(x, y - 4, TILE * chainEndDiameter(e.n), hexNum(color), 0.75, 0.55);
    if (e.n >= 6) {
      // Cadeia longa (só com a Ruína em Cadeia): um anel na cor do elo corre para fora, marcando o fim.
      const d = (TILE * (4 + (e.n - 6))) / 64;
      this.addSprite(this.fx.ring, x, y, hexNum(color), 0.45, (s, k) => {
        s.scale.set(d * (0.3 + k * 0.7), d * 0.55 * (0.3 + k * 0.7));
        s.alpha = 0.8 * (1 - k);
      });
    }
    if (e.n >= 4) {
      this.stop.request(FEEL.chain.stop, this.time, 'chain', FEEL.chain.cooldown);
      this.kick(FEEL.chain.trauma, FEEL.chain.cap, 'chain', FEEL.chain.cooldown);
    }
  }

  /**
   * Efeito desenhado dos casts (FLUX, lote26-casts) na camada de luz somada. O passo dá a escala como se a textura fosse a
   * antiga de 64 px por código (aro na borda); aqui ela vira a do desenho, que ocupa só `CAST_ART_SPAN` do lado. A escala
   * volta a 1 antes de cada passo: um passo que não a dê fica no tamanho do desenho, sem acumular a correção.
   */
  private castArt(kind: CastArt, x: number, y: number, tint: number, life: number, step: (s: Sprite, k: number) => void): void {
    const tex = this.fxArt[kind];
    const f = castArtScale(tex.width, CAST_ART_SPAN[kind]);
    this.addSprite(tex, x, y, tint, life, (s, k) => {
      s.scale.set(1);
      step(s, k);
      s.scale.set(s.scale.x * f, s.scale.y * f);
    });
  }

  private castFx(e: Extract<FrameFx, { t: 'cast' }>, f: FrameSnapshot): void {
    this.iconFor(e.skill);
    const x = e.x * TILE;
    const y = e.y * TILE - 8;
    const cyan = 0x7ff0ff;
    switch (e.skill) {
      case 'cleave':
      case 'heavy': {
        const big = e.skill === 'heavy';
        // Crescente de brasa varrendo na direção do golpe (arte desenhada; a lâmina da heroína tem runas em brasa).
        // Elemento do marco ou da Insígnia tinge o golpe; o golpe forte do Ritmo sai maior, com impacto.
        const rk = e.rk ?? 0;
        const reach = ((e.r + 0.4) * TILE * 2 * (big ? 1.2 : 1) * (e.big ? 1.35 : 1) * (1 + rk * 0.15)) / this.fxArt.slash.width;
        const tint = e.el && e.el !== 'phys' ? EL_TINT[e.el] : big ? 0xffd8a0 : 0xffffff;
        if (e.big) this.burst(x + Math.cos(e.a) * TILE, y + Math.sin(e.a) * TILE, e.el && e.el !== 'phys' ? ELEMENT_COLOR[e.el] ?? 0xffd8a0 : 0xffd8a0, 8, 50);
        this.addSprite(this.fxArt.slash, x + Math.cos(e.a) * TILE * 0.5, y + Math.sin(e.a) * TILE * 0.4, tint, big ? 0.24 : 0.18, (s, k) => {
          s.rotation = e.a - 0.9 + k * 1.4;
          s.scale.set(reach * (0.85 + k * 0.2), reach * 0.75 * (0.85 + k * 0.2));
          s.alpha = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8;
        });
        if (rk >= 2) {
          // Rank 10: um eco do crescente, um pouco atrás e mais fraco (o golpe "dobra" na tela).
          this.addSprite(this.fxArt.slash, x + Math.cos(e.a) * TILE * 0.3, y + Math.sin(e.a) * TILE * 0.25, tint, big ? 0.3 : 0.24, (s, k) => {
            s.rotation = e.a + 0.9 - k * 1.4;
            s.scale.set(reach * 0.8 * (0.85 + k * 0.2), reach * 0.6 * (0.85 + k * 0.2));
            s.alpha = (k < 0.25 ? k / 0.25 : 1 - (k - 0.25) / 0.75) * 0.5;
          });
        }
        if (e.w > 0) {
          this.castArt('onda', x + Math.cos(e.a) * TILE, y + Math.sin(e.a) * TILE, 0xffb060, 0.25, (s, k) => {
            s.scale.set(((e.w * TILE * 2) / 64) * (0.5 + k * 0.5));
            s.alpha = 1 - k;
          });
        }
        break;
      }
      case 'whirlwind': {
        const wtint = e.el && e.el !== 'phys' ? EL_TINT[e.el] : 0xffffff;
        // Dois crescentes de brasa girando em volta da heroína (achatados: a câmera olha de cima, em ângulo) e
        // um anel de poeira nos pés. Antes: anel branco grosso desenhado em código, que cobria a heroína.
        const life = Math.max(0.3, e.len);
        const d = (e.r * TILE * 2) / this.fxArt.slash.width;
        const turns = Math.max(2, life * 2.5);
        // Rank 10: três crescentes no giro (antes, dois).
        for (const phase of (e.rk ?? 0) >= 2 ? [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3] : [0, Math.PI]) {
          this.addSprite(this.fxArt.slash, x, y, wtint, life, (s, k) => {
            s.position.set(this.heroPx, this.heroPy - 6);
            s.rotation = phase + k * Math.PI * 2 * turns;
            s.scale.set(d, d * 0.62);
            // Teto de ~0,5 por cima da heroína: ela continua achável no meio do giro (skill game-feel).
            s.alpha = (k < 0.1 ? k / 0.1 : k > 0.8 ? (1 - k) / 0.2 : 1) * 0.5;
          });
        }
        const dust = (e.r * TILE * 2.2) / this.fxArt.dust.width;
        this.addSprite(this.fxArt.dust, x, y, 0xd8c8b0, life, (s, k) => {
          s.position.set(this.heroPx, this.heroPy + 2);
          s.rotation = -k * Math.PI * 2;
          s.scale.set(dust, dust * 0.55);
          s.alpha = 0.45 * (k < 0.15 ? k / 0.15 : 1 - k);
        });
        break;
      }
      case 'seismic': {
        // Fenda: o chão estoura em sequência ao longo da linha (brilho curto, poeira e pedras), da heroína para fora.
        // Antes: discos que se sobrepunham e viravam barras laranja chapadas.
        const n = Math.max(4, Math.round(e.len * 2.5));
        for (let i = 0; i < n; i++) {
          const d = ((i + 0.6) / n) * e.len * TILE;
          const side = (this.rng.next() - 0.5) * 6;
          const px = x + Math.cos(e.a) * d - Math.sin(e.a) * side;
          const py = y + 8 + Math.sin(e.a) * d + Math.cos(e.a) * side * 0.75;
          const at = (i / n) * 0.55; // fração da vida em que este ponto estoura
          const size = (e.w * TILE * 0.9) / 64;
          this.castArt('clarao', px, py, 0xffa040, 0.5, (s, k) => {
            const kk = k < at ? -1 : (k - at) / 0.35;
            s.scale.set(size * (0.5 + Math.min(1, kk) * 0.5), size * 0.6 * (0.5 + Math.min(1, kk) * 0.5));
            s.alpha = kk < 0 || kk > 1 ? 0 : 0.85 * (1 - kk);
          });
          const dust = (e.w * TILE * 1.4) / this.fxArt.dust.width;
          this.addSprite(this.fxArt.dust, px, py - 2, 0xb89878, 0.7, (s, k) => {
            const kk = k < at ? -1 : (k - at) / 0.45;
            s.rotation = i * 1.7 + k;
            s.scale.set(dust * (0.4 + Math.min(1, kk) * 0.6), dust * 0.6 * (0.4 + Math.min(1, kk) * 0.6));
            s.alpha = kk < 0 || kk > 1 ? 0 : 0.5 * (1 - kk);
          });
        }
        this.debris(x + Math.cos(e.a) * e.len * TILE * 0.5, y + 8 + Math.sin(e.a) * e.len * TILE * 0.5, 10, 50);
        this.kick(FEEL.seismic.trauma);
        break;
      }
      case 'unleash': {
        this.castArt('onda', x, y + 8, 0xff7a3a, 0.45, (s, k) => {
          s.scale.set(((e.r * TILE * 2) / 64) * (0.3 + k * 0.8));
          s.alpha = 1 - k;
        });
        this.castArt('clarao', x, y + 8, 0xffc04a, 0.3, (s, k) => {
          s.scale.set(((e.r * TILE * 2) / 64) * (0.5 + k * 0.5));
          s.alpha = 0.7 * (1 - k);
        });
        // A erupção de fúria (cor própria do fogo): abre rápido, segura e some. Espelho sorteado para não repetir igual
        // (girar inclinaria a elipse achatada do chão).
        const flip = this.rng.next() < 0.5 ? -1 : 1;
        this.castArt('libertar', x, y + 6, 0xffffff, 0.5, (s, k) => {
          const g = Math.min(1, k / 0.25);
          s.scale.set(flip * ((e.r * TILE * 2) / 64) * (0.45 + g * 0.6), ((e.r * TILE * 2) / 64) * 0.62 * (0.45 + g * 0.6));
          s.alpha = k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5;
        });
        this.burst(x, y + 8, 0xffc04a, 20, 80);
        this.kick(FEEL.unleash.trauma);
        break;
      }
      case 'blades':
        this.burst(x, y, cyan, 8, 40);
        break;
      case 'riposte': {
        // Escudada: crescente curto e frio (aço), com um clarão de escudo à frente; a guarda fica armada.
        const reach = ((e.r + 0.3) * TILE * 1.6 * (1 + (e.rk ?? 0) * 0.12)) / this.fxArt.slash.width;
        const tint = e.el && e.el !== 'phys' ? EL_TINT[e.el] : 0xc8d8f0;
        const fx = x + Math.cos(e.a) * TILE * 0.55;
        const fy = y + Math.sin(e.a) * TILE * 0.45;
        this.addSprite(this.fxArt.slash, fx, fy, tint, 0.16, (s, k) => {
          s.rotation = e.a - 0.5 + k * 0.8;
          s.scale.set(reach * (0.8 + k * 0.2), reach * 0.6);
          s.alpha = k < 0.25 ? k / 0.25 : 1 - (k - 0.25) / 0.75;
        });
        this.addSprite(this.fxArt.hit, fx, fy, 0xe8f0ff, 0.14, (s, k) => {
          s.scale.set((10 / this.fxArt.hit.width) * (0.6 + k * 0.6));
          s.alpha = 0.8 * (1 - k);
        });
        break;
      }
      case 'riposte_counter': {
        // Revide: corte de volta rápido e largo, com faíscas de aço; no rank 5 (em roda), um anel em volta.
        const tint = e.el && e.el !== 'phys' ? EL_TINT[e.el] : 0xf0f6ff;
        const reach = ((Math.max(1.2, e.r) + 0.3) * TILE * 2) / this.fxArt.slash.width;
        this.addSprite(this.fxArt.slash, x + Math.cos(e.a) * TILE * 0.4, y + Math.sin(e.a) * TILE * 0.3, tint, 0.2, (s, k) => {
          s.rotation = e.a + 1.1 - k * 2.2;
          s.scale.set(reach * (0.9 + k * 0.25), reach * 0.7);
          s.alpha = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
        });
        this.burst(x + Math.cos(e.a) * TILE * 0.6, y + Math.sin(e.a) * TILE * 0.5, 0xffe8b0, 7, 55);
        // Revide: estrela de aço grande no ponto do contragolpe; o clarão branco no corpo dela no máximo 2 vezes por
        // segundo (o bloqueio que revida, numa horda, dispara muitos seguidos).
        const gx = x + Math.cos(e.a) * TILE * 0.6;
        const gy = y + Math.sin(e.a) * TILE * 0.5;
        const glint = 20 / this.fxArt.hit.width;
        this.addSprite(this.fxArt.hit, gx, gy, 0xdce8ff, 0.2, (s, k) => {
          s.rotation = Math.PI / 4 + k * 0.6;
          s.scale.set(glint * (0.5 + k * 0.7));
          s.alpha = 1 - k;
        });
        if (this.time - this.counterFxAt >= FEEL.counter.cooldown) {
          this.counterFxAt = this.time;
          this.overlay.flash(0xf4f8ff, 0.85, 0.22);
        }
        this.kick(FEEL.counter.trauma, FEEL.counter.cap, 'counter', FEEL.counter.cooldown);
        if (e.w > 0) {
          this.castArt('onda', this.heroPx, this.heroPy + 2, 0xc8d8f0, 0.3, (s, k) => {
            s.scale.set(((e.w * TILE * 2) / 64) * (0.4 + k * 0.6), ((e.w * TILE * 2) / 64) * (0.4 + k * 0.6) * 0.6);
            s.alpha = 0.8 * (1 - k);
          });
        }
        break;
      }
      case 'leap':
        // Impulso: poeira nos pés de onde a heroína sai do chão e a mira no ponto de queda (o arco fica no rastro).
        this.dustPuff(x, y + 8, TILE * 1.8, 0.5);
        this.leapTarget = { x: x + Math.cos(e.a) * e.len * TILE, y: y + 8 + Math.sin(e.a) * e.len * TILE, at: this.time };
        break;
      case 'leap_land': {
        // Queda: onda de choque achatada, poeira larga, pedras, tremida e, com o marco do rank 5, o chão rachado.
        const ly = y + 8;
        const tint = e.el && e.el !== 'phys' ? EL_TINT[e.el] : 0xffd8a0;
        const d = (e.r * TILE * 2) / 64;
        this.castArt('onda', x, ly, tint, 0.4, (s, k) => {
          s.scale.set(d * (0.3 + k * 0.8), d * 0.55 * (0.3 + k * 0.8));
          s.alpha = 0.9 * (1 - k);
        });
        this.castArt('clarao', x, ly, tint, 0.22, (s, k) => {
          s.scale.set(d * 0.7 * (0.6 + k * 0.4), d * 0.35 * (0.6 + k * 0.4));
          s.alpha = 0.5 * (1 - k);
        });
        // Poeira que cobre o chão (duas nuvens, uma larga e lenta) e um anel de poeira que corre para fora.
        this.dustPuff(x, ly, e.r * TILE * 2.6, 0.8, 0xb0a088, 0.85);
        this.dustPuff(x, ly + 1, e.r * TILE * 1.4, 0.5, 0xd8ccb8, 0.7);
        const dr = (e.r * TILE * 2.4) / this.fxArt.dust.width;
        this.groundSprite(this.fxArt.dust, x, ly, 0xa89878, 0.6, (s, k) => {
          s.rotation = k * 1.2;
          s.scale.set(dr * (0.4 + k * 0.8), dr * 0.5 * (0.4 + k * 0.8));
          s.alpha = 0.5 * (1 - k);
        });
        this.debris(x, ly, 14, 65);
        this.leapTarget = null;
        if (e.w > 0) this.dustPuff(x, ly + 2, e.w * TILE * 1.6, 1.2);
        this.kick(FEEL.leapLand.trauma);
        break;
      }
      case 'bloodfever': {
        // Febre: névoa de sangue que se espalha no chão, duas ondas rubras, a heroína pulsando em vermelho e gotas.
        const wx = this.heroPx;
        const wy = this.heroPy - 4;
        const mist = (TILE * 4.2) / this.fxArt.dust.width;
        this.groundSprite(this.fxArt.dust, wx, wy + 8, 0x9a1428, 0.9, (s, k) => {
          s.rotation = -k * 1.4;
          s.scale.set(mist * (0.3 + k * 0.7), mist * 0.55 * (0.3 + k * 0.7));
          s.alpha = 0.7 * (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85);
        });
        this.overlay.flash(0xff3048, 0.6, 0.4);
        for (const [delay, a0] of [[0, 1], [0.2, 0.7]] as const) {
          this.castArt('onda', wx, wy, 0xff3048, 0.5, (s, k) => {
            const kk = Math.max(0, (k - delay) / (1 - delay));
            s.scale.set(((TILE * 3.4) / 64) * (0.4 + kk * 0.6), ((TILE * 3.4) / 64) * (0.4 + kk * 0.6) * 0.75);
            s.alpha = k < delay ? 0 : a0 * (1 - kk);
          });
        }
        for (let i = 0; i < 10; i++) this.spark(wx + (this.rng.next() - 0.5) * 16, wy + 4, 0xc01830, (this.rng.next() - 0.5) * 20, -35 - this.rng.next() * 35, 0.7, -6);
        break;
      }
      case 'fever_burst': {
        // Estouro de Sangue (a 1ª reação em cadeia do jogo): quem morre na Febre explode e espirra sangue nos vizinhos.
        // Clarão no miolo, onda rubra até o alcance, gotas em arco que caem e mancha no chão que fica um pouco.
        const d = (e.r * TILE * 2) / 64;
        const core = 18 / this.fxArt.hit.width;
        this.addSprite(this.fxArt.hit, x, y + 2, 0xffd0d0, 0.12, (s, k) => {
          s.scale.set(core * (0.6 + k * 0.9));
          s.alpha = 1 - k;
        });
        this.castArt('onda', x, y + 8, 0xff3040, 0.3, (s, k) => {
          s.scale.set(d * (0.2 + k * 0.8), d * 0.55 * (0.2 + k * 0.8));
          s.alpha = 0.95 * (1 - k * k);
        });
        this.castArt('clarao', x, y + 6, 0xe02038, 0.2, (s, k) => {
          s.scale.set(d * 0.6 * (0.5 + k * 0.5), d * 0.35 * (0.5 + k * 0.5));
          s.alpha = 0.6 * (1 - k);
        });
        const n = this.opts.reduceFx() ? 6 : 12;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + this.rng.next() * 0.4;
          const sp = 40 + this.rng.next() * 35;
          this.spark(x, y + 2, i % 3 ? 0xc01830 : 0xff5060, Math.cos(a) * sp, Math.sin(a) * sp * 0.6 - 45, 0.5, 170);
        }
        // Mancha no chão: uma poça e três respingos em volta, que ficam um pouco e somem. O estouro de sangue da Hemorragia
        // (FLUX, lote24) no lugar do disco por código; espelho sorteado para os quatro não saírem iguais.
        const pool = 64 / this.fxArt.sangue.width;
        for (let i = 0; i < 4; i++) {
          const a = this.rng.next() * Math.PI * 2;
          const off = i === 0 ? 0 : e.r * TILE * (0.35 + this.rng.next() * 0.3);
          const sz = ((i === 0 ? 1.3 : 0.45) * e.r * TILE) / 64;
          const sx = x + Math.cos(a) * off;
          const sy = y + 9 + Math.sin(a) * off * 0.55;
          const flip = this.rng.next() < 0.5 ? -pool : pool;
          this.groundSprite(this.fxArt.sangue, sx, sy, 0xb04050, 1.8, (s, k) => {
            const grow = k < 0.08 ? k / 0.08 : 1;
            s.scale.set(sz * grow * flip, sz * 0.55 * grow * pool);
            s.alpha = 0.65 * (k < 0.6 ? 1 : (1 - k) / 0.4);
          });
        }
        this.kick(FEEL.burst.trauma, FEEL.burst.cap, 'burst', FEEL.burst.cooldown);
        break;
      }
      case 'awaken': {
        // A marca desperta: coluna de brasa na heroína, anel de fogo e brasas subindo (a forma fica no corpo enquanto dura).
        const col = e.el === 'light' ? 0xfff29a : 0xff7a2a;
        this.awakenColor = col;
        const lh = 60 / this.fxArt.beam.height;
        this.addSprite(this.fxArt.beam, this.heroPx, this.heroPy + 3, col, 0.8, (sp, k) => {
          sp.position.set(this.heroPx, this.heroPy + 3);
          sp.anchor.set(0.5, 1);
          sp.scale.set(lh * 0.9, lh * (0.3 + Math.min(1, k * 5) * 0.7));
          sp.alpha = k < 0.1 ? k / 0.1 : 1 - (k - 0.1) / 0.9;
        });
        this.castArt('onda', this.heroPx, this.heroPy + 2, col, 0.5, (s, k) => {
          s.scale.set(((TILE * 4) / 64) * (0.2 + k * 0.8), ((TILE * 4) / 64) * 0.6 * (0.2 + k * 0.8));
          s.alpha = 0.9 * (1 - k);
        });
        this.burst(this.heroPx, this.heroPy - 6, col, 18, 70);
        this.overlay.flash(col, 0.9, 0.45);
        this.kick(FEEL.awaken.trauma);
        break;
      }
      case 'awaken_end': {
        // Fim da Marca: a brasa explode em volta (disco, dois anéis e pedras).
        const col = e.el === 'light' ? 0xfff29a : 0xff8a3a;
        const d = (e.r * TILE * 2) / 64;
        this.castArt('clarao', x, y + 8, col, 0.3, (s, k) => {
          s.scale.set(d * (0.5 + k * 0.5), d * 0.55 * (0.5 + k * 0.5));
          s.alpha = 0.7 * (1 - k);
        });
        for (const [delay, a0] of [[0, 1], [0.15, 0.6]] as const) {
          this.castArt('onda', x, y + 8, col, 0.5, (s, k) => {
            const kk = Math.max(0, (k - delay) / (1 - delay));
            s.scale.set(d * (0.3 + kk * 0.8), d * 0.55 * (0.3 + kk * 0.8));
            s.alpha = k < delay ? 0 : a0 * (1 - kk);
          });
        }
        this.burst(x, y, col, 22, 85);
        this.debris(x, y + 8, 10, 55);
        this.kick(FEEL.awakenEnd.trauma);
        break;
      }
      case 'warcry': {
        // Grito: duas ondas douradas saindo da heroína, poeira no chão e brasas subindo.
        const wx = this.heroPx;
        const wy = this.heroPy - 4;
        const reach = Math.max(2, e.r) * TILE * 2;
        for (const [delay, a0] of [[0, 1], [0.18, 0.6]] as const) {
          this.castArt('onda', wx, wy, 0xffd84a, 0.55, (s, k) => {
            const kk = Math.max(0, (k - delay) / (1 - delay));
            s.scale.set((reach / 64) * (0.15 + kk * 0.85), (reach / 64) * (0.15 + kk * 0.85) * 0.75);
            s.alpha = k < delay ? 0 : a0 * (1 - kk);
          });
        }
        this.castArt('grito', wx, wy, 0xffd84a, 0.4, (s, k) => {
          s.scale.set((reach / 64) * (0.3 + k * 0.75), (reach / 64) * (0.3 + k * 0.75) * 0.75);
          s.alpha = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
        });
        this.dustPuff(wx, wy + 6, reach * 0.8, 0.5);
        for (let i = 0; i < 12; i++) this.spark(wx + (this.rng.next() - 0.5) * 20, wy + 4, 0xffc04a, (this.rng.next() - 0.5) * 30, -45 - this.rng.next() * 40, 0.7, -8);
        break;
      }
      default:
        break;
    }
    void f;
  }

  /**
   * Morte por tipo (skill game-feel): o comum estoura e pisca; o elite abre um aro azul com pausa de 30 ms; o raro, dois
   * aros dourados, uma coluna curta e pausa de 60 ms; o chefe, três ondas, coluna alta, clarão na tela, pausa de 90 ms,
   * tremida forte e câmera lenta curta. `x`, `y` = pés do monstro.
   */
  private deathFx(x: number, y: number, tier: number, color: number): void {
    // Todos: estouro na cor da espécie e um "pop" de luz branca no peito. Morte comum entra no teto de efeitos pequenos
    // do frame (numa horda, dezenas morrem no mesmo tick); elite, raro e chefe sempre têm os seus.
    if (tier >= 1 || (!this.quietDeaths && this.minorFx.take(3))) {
      this.burst(x, y - 6, color, tier === 3 ? 28 : tier >= 1 ? 12 : 8, tier === 3 ? 70 : 45);
      const pop = 12 / this.fxArt.hit.width;
      this.addSprite(this.fxArt.hit, x, y - 8, 0xffffff, 0.12, (s, k) => {
        s.scale.set(pop * (0.6 + k * 0.8));
        s.alpha = 0.9 * (1 - k);
      });
    }
    if (tier === 1 || tier === 2) {
      const ring = DEATH_RING[tier] ?? 0xffffff;
      const d = ((tier === 2 ? 3.6 : 2.6) * TILE) / 64;
      for (const [delay, a0] of (tier === 2 ? [[0, 1], [0.14, 0.7]] : [[0, 0.95]]) as [number, number][]) {
        this.addSprite(this.fx.ring, x, y, ring, 0.45, (s, k) => {
          const kk = Math.max(0, (k - delay) / (1 - delay));
          s.scale.set(d * (0.25 + kk * 0.85), d * 0.55 * (0.25 + kk * 0.85));
          s.alpha = k < delay ? 0 : a0 * (1 - kk);
        });
      }
      this.addSprite(this.fx.disc, x, y - 2, ring, 0.25, (s, k) => {
        s.scale.set(d * 0.6 * (0.6 + k * 0.4), d * 0.35 * (0.6 + k * 0.4));
        s.alpha = 0.6 * (1 - k);
      });
      this.burst(x, y - 8, ring, tier === 2 ? 16 : 10, 65);
      if (tier === 2) {
        // Raro: coluna curta dourada (como o drop, mais baixa) e faíscas brancas.
        const lh = 40 / this.fxArt.beam.height;
        this.addSprite(this.fxArt.beam, x, y + 3, 0xffd84a, 0.7, (s, k) => {
          s.anchor.set(0.5, 1);
          s.scale.set(lh * 1.1, lh * (0.5 + Math.min(1, k * 5) * 0.5));
          s.alpha = 0.9 * (k < 0.1 ? k / 0.1 : 1 - (k - 0.1) / 0.9);
        });
        this.burst(x, y - 10, 0xffffff, 6, 80);
      }
      // Pausa só quando morrem poucos de uma vez (numa horda, elite morrendo a cada tick travaria a tela).
      const feel = tier === 2 ? FEEL.rare : FEEL.elite;
      const key = tier === 2 ? 'rare' : 'elite';
      if (this.frameDeaths <= feel.maxDeaths) this.stop.request(feel.stop, this.time, key, feel.cooldown);
      this.kick(feel.trauma, feel.cap, key, feel.cooldown);
      return;
    }
    if (tier !== 3) return;
    // Chefe: no golpe final, ondas e disco no chão (atrás do corpo), pedras, um clarão curto na tela, pausa e câmera
    // lenta. A coluna de luz (e o drop) só entram quando o clipe de morte acaba: antes cobriam o chefe caindo.
    const d = (TILE * 7) / 64;
    for (const [delay, a0] of [[0, 1], [0.1, 0.75], [0.22, 0.5]] as const) {
      this.behindSprite(this.fx.ring, x, y, 0xffe8c0, 0.8, (s, k) => {
        const kk = Math.max(0, (k - delay) / (1 - delay));
        s.scale.set(d * (0.15 + kk * 0.85), d * 0.55 * (0.15 + kk * 0.85));
        s.alpha = k < delay ? 0 : a0 * (1 - kk);
      });
    }
    this.behindSprite(this.fx.disc, x, y - 4, color, 0.4, (s, k) => {
      s.scale.set(d * 0.7 * (0.5 + k * 0.5), d * 0.4 * (0.5 + k * 0.5));
      s.alpha = 0.7 * (1 - k);
    });
    this.afterBossDeath(() => {
      this.burst(x, y - 10, 0xffffff, 12, 100);
      const lh = 110 / this.fxArt.beam.height;
      this.behindSprite(this.fxArt.beam, x, y + 3, 0xfff0d0, 1.2, (s, k) => {
        s.anchor.set(0.5, 1);
        s.scale.set(lh * 1.6, lh * (0.3 + Math.min(1, k * 4) * 0.7));
        s.alpha = k < 0.08 ? k / 0.08 : 1 - (k - 0.08) / 0.92;
      });
    });
    this.debris(x, y, 16, 70);
    this.stop.request(FEEL.boss.stop, this.time);
    this.kick(FEEL.boss.trauma);
    if (!this.opts.reduceFx()) {
      this.slowmo = 0.35;
      this.screenFlash.alpha = 0.18;
      this.addEffect(this.screenFlash, 0.12, (k) => { this.screenFlash.alpha = 0.18 * (1 - k); });
    }
  }

  /** Roda agora, ou quando o clipe de morte do chefe acabar (relógio da arena: a câmera lenta estica os dois juntos). */
  private afterBossDeath(run: () => void): void {
    const left = this.bossDyingUntil - this.time;
    if (left <= 0) run();
    else this.addEffect(null, left, () => undefined, run);
  }

  /** Luz somada acima da escuridão da sala e atrás dos personagens (não cobre quem está em cima dela). */
  private behindSprite(tex: Texture, x: number, y: number, tint: number, life: number, step: (s: Sprite, k: number) => void): void {
    const s = this.groundAddPool.take();
    s.texture = tex;
    s.anchor.set(0.5);
    s.rotation = 0;
    s.tint = tint;
    s.position.set(x, y);
    step(s, 0);
    this.addEffect(s, life, (k) => step(s, k), () => this.groundAddPool.give(s));
  }

  /** Intensidade dos efeitos das Opções (0,1 a 1; padrão 1). */
  private intensity(): number {
    const v = this.opts.fxIntensity?.() ?? 1;
    return Math.max(0.1, Math.min(1, Number.isFinite(v) ? v : 1));
  }

  /** Ícone da skill (o mesmo da barra), carregado uma vez; null enquanto carrega ou se não houver. */
  private iconFor(skill: string): Texture | null {
    const have = this.icons.get(skill);
    if (have !== undefined) return have;
    this.icons.set(skill, null);
    const url = skillIcon(skill);
    if (url) {
      void Assets.load<Texture>(url).then((t) => {
        t.source.scaleMode = 'nearest';
        this.icons.set(skill, t);
      }).catch(() => undefined);
    }
    return null;
  }

  /**
   * Estouro em massa (pilar "a build explode a tela"): leve, nada além das mortes; médio, uma onda de brasa no centro das
   * mortes e o "×N"; completo (os maiores ~5% recentes da build, o recorde e o primeiro 20+), onda grande em duas voltas,
   * clarão, pausa curta, tremida, "×N" grande e o ícone da skill que fez o estouro no centro. Recorde e primeiro grande
   * ganham "!" e dourado. Som em audio/layers.ts (a mesma regra, contada lá).
   */
  private massBurst(n: number, x: number, y: number, spread: number, call: BurstCall): void {
    this.burstCount[call.tier]++;
    if (call.tier === 'light') return;
    const full = call.tier === 'full';
    const special = call.record || call.firstBig;
    const size = Math.min(TILE * 12, Math.max(TILE * 3, spread + TILE * (full ? 4 : 2.5)));
    const ember = special ? 0xffd84a : full ? 0xffa040 : 0xff8a3a;
    this.explosion(x, y - 4, size * (full ? 1.1 : 0.8), ember, 0.6, full ? 0.7 : 0.5);
    if (full) {
      // Onda que corre para fora em duas voltas (a segunda mais fraca) e brasas voando.
      for (const [delay, a0] of [[0, 0.55], [0.15, 0.3]] as const) {
        const d = (size * 1.4) / 64;
        this.addSprite(this.fx.ring, x, y, ember, 0.6, (s, k) => {
          const kk = Math.max(0, (k - delay) / (1 - delay));
          s.scale.set(d * (0.2 + kk * 0.8), d * 0.55 * (0.2 + kk * 0.8));
          s.alpha = k < delay ? 0 : a0 * (1 - kk);
        });
      }
      this.burst(x, y - 6, 0xffc060, 18, 110);
      this.stop.request(FEEL.mass.stop, this.time, 'mass', FEEL.mass.cooldown);
      this.kick(FEEL.mass.trauma, FEEL.mass.cap, 'mass', FEEL.mass.cooldown);
      if (!this.opts.reduceFx()) {
        this.screenFlash.alpha = 0.16;
        this.addEffect(this.screenFlash, 0.22, (k) => { this.screenFlash.alpha = 0.16 * (1 - k); });
      }
    }
    // "×N" do estouro (o mesmo formato do fim de cadeia), acima do contador de abates (o centro das mortes costuma ser
    // ela); grande no completo, com "!" no recorde e no primeiro grande.
    const color = special ? '#ffe28a' : full ? '#ffb040' : '#ffc04a';
    const text = `x${n}${special ? '!' : ''}`;
    if (!full) { this.comboNumber('burst', text, x, y - 46, color, false); return; }
    // A marca do estouro fica no chão até a sala acabar.
    this.stains.add(x, y, STAIN_SCORCH, STAIN_BURST, this.rng.next(), true);
    this.stainsBig++;
    // Completo: o "×N" e o ícone da skill num selo só, preso acima da heroína (no alto do mapa, longe dela, o ícone
    // sozinho lia como erro: "um ícone de espada meio perdido na tela").
    this.comboBadge(text, color, this.lastSkill ? this.iconFor(this.lastSkill) : null);
  }

  /** Monta o selo (moldura, ícone e número) e o anima; a posição segue a heroína no passo dela. */
  private comboBadge(text: string, color: string, icon: Texture | null): void {
    // O selo anterior some na hora; o efeito dele é quem o destrói (destruir aqui deixava o passo dele num objeto morto).
    if (this.badge) this.badge.visible = false;
    // O selo é o único "×N" à vista: os soltos que ainda subiam (estouro médio, cadeia, enxame) saem com ele.
    this.hideCombos();
    const l = badgeLayout(this.res, text.length, icon !== null);
    const c = new Container();
    if (this.badgeFrame) {
      const fr = new NineSliceSprite({ texture: this.badgeFrame, leftWidth: BADGE_BORDER, topHeight: BADGE_BORDER, rightWidth: BADGE_BORDER, bottomHeight: BADGE_BORDER });
      fr.width = l.w / l.frame; fr.height = l.h / l.frame;
      fr.scale.set(l.frame);
      c.addChild(fr);
    }
    if (icon) {
      const ic = new Sprite(icon);
      ic.position.set(l.iconX, l.iconY);
      ic.scale.set(l.icon / Math.max(1, icon.width));
      c.addChild(ic);
    }
    let ox = l.textX;
    for (const ch of text) {
      const g = new Sprite(glyph7(ch, color));
      g.position.set(ox, l.textY);
      g.scale.set(l.px);
      c.addChild(g);
      ox += GLYPH7_ADVANCE * l.px;
    }
    c.pivot.set(Math.round(l.w / 2), l.h);
    // Já nasce sobre ela (o passo da heroína só corrige no próximo quadro do ticker).
    c.position.set(Math.round(this.heroPx), Math.round(this.heroPy - BADGE_LIFT));
    this.numbers.addChild(c);
    this.badge = c;
    this.badgeRise = 0;
    this.streakHideT = BADGE_LIFE;
    const base = 1 / this.res;
    this.addEffect(c, BADGE_LIFE, (k) => {
      // Entra com um pulo (1,5× → 1), sobe 6 px devagar e some inteiro no fim.
      c.scale.set(base * (k < 0.1 ? 1.5 - (0.5 * k) / 0.1 : 1));
      this.badgeRise = 6 * Math.sqrt(k);
      c.alpha = k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25;
      if (this.badge !== c) c.visible = false;
    }, () => {
      if (this.badge === c) this.badge = null;
      c.destroy({ children: true });
    });
  }

  private dropFx(x: number, y: number, rarity: number, label: string, better: boolean): void {
    if (rarity < 0) {
      const color = label.startsWith('ins:') ? 0xc07af0 : MATERIAL_COLOR[label] ?? 0xffffff;
      for (let i = 0; i < 6; i++) this.spark(x + (this.rng.next() - 0.5) * 8, y - 2, color, 0, -25 - this.rng.next() * 25, 0.6, 10);
      return;
    }
    if (rarity >= 2) {
      // Antecipação: a luz se junta por um instante antes de revelar o Primoroso (o Abrasado junta mais luz, por mais
      // tempo, na cor de brasa; versão provisória até o feixe e o escudete próprios da especificação, 2.2).
      const uq = rarity === 3;
      const gather = DROP_REVEAL[rarity]!;
      const color = RARITY_COLOR[rarity] ?? 0xffd84a;
      const n = uq ? 16 : 10;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sx = x + Math.cos(a) * (uq ? 26 : 18);
        const sy = y - 8 + Math.sin(a) * (uq ? 16 : 12);
        this.addSprite(this.fx.spark, sx, sy, color, gather, (s, k) => {
          s.position.set(Math.round(sx + (x - sx) * k), Math.round(sy + (y - 8 - sy) * k));
          s.alpha = 0.4 + k * 0.6;
        });
      }
      if (uq) this.abrasadoGather(x, y, gather);
      this.addEffect(null, gather, () => undefined, () => {
        this.stop.request(uq ? FEEL.abrasado.stop : FEEL.primoroso.stop, this.time);
        this.burst(x, y - 8, color, uq ? 24 : 14, 60);
        if (uq) {
          // Revelação do Abrasado: explosão de brasa, anel que corre e tremida curta (acima do Primoroso).
          this.explosion(x, y - 8, TILE * 4, 0xffb060, 0.8, 0.6);
          this.addSprite(this.fx.ring, x, y, 0xf07a24, 0.7, (s, k) => {
            const d = ((TILE * 6) / 64) * (0.2 + k * 0.8);
            s.scale.set(d, d * 0.55);
            s.alpha = 1 - k;
          });
          this.kick(FEEL.abrasado.trauma);
        }
        this.revealDrop(x, y, rarity, better);
      });
      return;
    }
    this.revealDrop(x, y, rarity, better);
  }

  /**
   * Antecipação do Abrasado: a luz desce em espiral de brasa até o ponto e um aro no chão aperta junto (0,9 s; o
   * Primoroso junta 10 faíscas em 0,32 s). Sem sorteio escondido: o item já caiu, a cena só demora a mostrar.
   */
  private abrasadoGather(x: number, y: number, gather: number): void {
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2;
      this.addSprite(this.fx.spark, x, y, i % 2 ? 0xffb040 : 0xff5a1a, gather, (s, k) => {
        const a = a0 + k * Math.PI * 2.5;
        const r = 34 * (1 - k);
        s.position.set(Math.round(x + Math.cos(a) * r), Math.round(y - 8 - k * 4 + Math.sin(a) * r * 0.55 - (1 - k) * 18));
        s.alpha = 0.3 + k * 0.7;
      });
    }
    this.groundSprite(this.fx.ring, x, y, 0xf07a24, gather, (s, k) => {
      const d = ((TILE * 5) / 64) * (1 - k * 0.8);
      s.scale.set(d, d * 0.55);
      s.alpha = 0.4 + k * 0.5;
    });
  }

  private revealDrop(x: number, y: number, rarity: number, better: boolean): void {
    const color = RARITY_COLOR[rarity] ?? 0xe8e8e8;
    // Feixe de luz por raridade + forma (acessibilidade: cor e forma).
    // Coluna de luz desenhada (forte embaixo, some para cima), tingida pela raridade; Primoroso mais alto e largo.
    const beamH = (rarity === 3 ? 76 : rarity === 2 ? 52 : rarity === 1 ? 38 : 24) / this.fxArt.beam.height;
    this.addSprite(this.fxArt.beam, x, y + 3, color, rarity === 3 ? 4 : rarity === 2 ? 2.2 : 1.6, (s, k) => {
      s.anchor.set(0.5, 1);
      s.scale.set(beamH * (rarity >= 2 ? 1.1 : 0.9), beamH);
      s.alpha = (k < 0.08 ? k / 0.08 : 1 - (k - 0.08) / 0.92) * (rarity === 0 ? 0.45 : 0.95);
    });
    const iconTex = rarity >= 2 ? this.fx.dropStar : this.fx.spark;
    this.addSprite(iconTex, x, y - 2, color, 1.6, (s, k) => {
      s.rotation = rarity === 1 ? Math.PI / 4 : 0;
      s.scale.set(rarity === 3 ? 1.5 : rarity === 2 ? 1.1 : 1.5);
      s.alpha = 1 - k * k;
    });
    if (better) {
      // Camada normal, não a de luz somada: ali o contorno some e a seta vira branca no gelo do Salão.
      const s = this.signPool.take();
      s.texture = this.fxArt.better;
      s.anchor.set(0.5);
      s.scale.set(1 / HD);
      s.position.set(x, y - 30);
      s.alpha = 1;
      this.addEffect(s, 1.6, (k) => {
        s.y = Math.round(y - 30 - Math.sin(k * Math.PI * 4) * 1.5);
        s.alpha = 1 - k * k;
      }, () => this.signPool.give(s));
    }
  }

  private syncShots(f: FrameSnapshot): void {
    for (const s of this.shotsInUse) this.shotPool.give(s);
    this.shotsInUse = [];
    // Projéteis da heroína (x, y, vx, vy, arte, elemento): lâmina espectral, redemoinho do Tornado ou corte voador.
    for (let i = 0; i + 5 < f.proj.length + 1; i += 6) {
      const s = this.shotPool.take();
      const look = f.proj[i + 4]!;
      const el = ELEMENTS[f.proj[i + 5]!] ?? 'phys';
      const ang = Math.atan2(f.proj[i + 3]!, f.proj[i + 2]!);
      s.anchor.set(0.5);
      s.alpha = 1;
      if (look === 1) {
        // Redemoinho que anda: um crescente girando rápido, achatado pela câmera, na cor da skill.
        const d = (TILE * 1.6) / this.fxArt.slash.width;
        s.texture = this.fxArt.slash;
        s.rotation = this.time * 16 + i;
        s.scale.set(d, d * 0.62);
        s.tint = el !== 'phys' ? EL_TINT[el] ?? 0xffffff : 0xffd8a0;
        s.alpha = 0.8;
      } else if (look === 2) {
        // Corte voador do Golpe Cortante: o crescente do golpe seguindo reto.
        const d = (TILE * 1.4) / this.fxArt.slash.width;
        s.texture = this.fxArt.slash;
        s.rotation = ang;
        s.scale.set(d, d * 0.7);
        s.tint = el !== 'phys' ? EL_TINT[el] ?? 0xffffff : 0xffffff;
      } else {
        // Lâmina espectral: arte do FLUX (ponta à direita), na densidade das outras artes de efeito (HD por pixel lógico).
        s.texture = this.fxArt.blade;
        s.rotation = ang;
        s.scale.set(1 / HD);
        s.tint = el === 'cold' ? 0x9fdcff : el === 'light' ? 0xfff29a : el === 'fire' ? 0xffa060 : 0x9ff3ff;
      }
      s.position.set(f.proj[i]! * TILE, f.proj[i + 1]! * TILE - 8);
      s.label = `p:${f.proj[i + 2]}:${f.proj[i + 3]}`;
      this.shotsInUse.push(s);
    }
    // Invocações de gatilho (x, y, tipo, fração do tempo que falta): a lâmina errante gira e some no fim.
    const sm = f.summons ?? [];
    for (let i = 0; i + 3 < sm.length; i += 4) {
      const s = this.shotPool.take();
      s.texture = this.fxArt.blade;
      s.anchor.set(0.5);
      s.rotation = this.time * 9 + i;
      s.scale.set(1 / HD);
      s.tint = 0x9ff3ff;
      s.alpha = 0.35 + 0.65 * Math.min(1, sm[i + 3]! * 3);
      s.position.set(sm[i]! * TILE, sm[i + 1]! * TILE - 10);
      s.label = '';
      this.shotsInUse.push(s);
    }
    for (let i = 0; i + 5 < f.mproj.length + 1; i += 6) {
      const s = this.shotPool.take();
      const el = ELEMENTS[f.mproj[i + 2]!] ?? 'phys';
      const ang = Math.atan2(f.mproj[i + 5]!, f.mproj[i + 4]!);
      // Fogo: bola de fogo; frio: lança de gelo (a arte aponta para cima e para a direita); o resto: a esfera tingida.
      if (el === 'fire') { s.texture = this.fxArt.fireball; s.rotation = ang; s.scale.set(1 / HD * 1.3); s.tint = 0xffffff; }
      else if (el === 'cold') { s.texture = this.fxArt.iceshard; s.rotation = ang + 0.59; s.scale.set(1 / HD * 1.3); s.tint = 0xffffff; }
      else { s.texture = this.fx.orb; s.rotation = 0; s.tint = ELEMENT_COLOR[el] ?? 0xffffff; }
      s.anchor.set(0.5);
      s.position.set(f.mproj[i]! * TILE, f.mproj[i + 1]! * TILE - 8);
      s.label = '';
      this.shotsInUse.push(s);
    }
  }

  /** Traço reto no chão (sprite do pool do chão), usado nas rachaduras. */
  private groundLine(x1: number, y1: number, x2: number, y2: number, tint: number, alpha: number, thick: number): Sprite {
    const s = this.groundPool.take();
    s.texture = Texture.WHITE;
    s.anchor.set(0, 0.5);
    s.tint = tint;
    s.alpha = alpha;
    s.position.set(x1, y1);
    s.rotation = Math.atan2(y2 - y1, x2 - x1);
    s.width = Math.hypot(x2 - x1, y2 - y1) + 1;
    s.height = thick;
    return s;
  }

  /** Uma camada do aviso no chão: sprite do pool dos avisos (acima da escuridão), achatada como o piso (×0,75 na altura). */
  private warnLayer(tex: Texture, x: number, y: number, r: number, l: WarnLayer): void {
    if (l.alpha <= 0) return;
    const sp = this.warnPool.take();
    sp.texture = tex;
    sp.anchor.set(0.5);
    sp.tint = l.tint;
    sp.alpha = l.alpha;
    sp.rotation = 0;
    const k = (r * 2 * l.scale) / tex.width;
    sp.scale.set(k, k * 0.75);
    sp.position.set(x, y);
    this.warnInUse.push(sp);
  }

  private syncGround(f: FrameSnapshot): void {
    for (const s of this.groundInUse) this.groundPool.give(s);
    this.groundInUse = [];
    for (const s of this.warnInUse) this.warnPool.give(s);
    this.warnInUse = [];
    for (const s of this.barrierInUse) this.barrierPool.give(s);
    this.barrierInUse = [];
    const t = f.tele;
    const reduce = this.opts.reduceFx();
    for (let i = 0; i + 5 < t.length + 1; i += 6) {
      const x = t[i]! * TILE;
      const y = t[i + 1]! * TILE;
      const r = t[i + 2]! * TILE;
      // Aviso no chão (regra em warnStyle.ts): sombra que escurece o piso, contorno escuro, runas, área na cor do golpe que
      // enche do centro até a borda, e a borda forte por cima. Lê em piso claro (gelo) e escuro (pedra).
      const st = warnStyle(ELEMENTS[t[i + 4]!] ?? 'phys', t[i + 5] === 1, t[i + 3]!, reduce, this.time);
      this.warnLayer(this.fx.solid, x, y, r, st.shade);
      this.warnLayer(this.fx.ringBold, x, y, r, st.outline);
      this.warnLayer(this.fxArt.warn, x, y, r, st.runes);
      this.warnLayer(this.fx.solid, x, y, r, st.fill);
      this.warnLayer(this.fx.ringBold, x, y, r, st.rim);
    }
    // Poças que machucam (fogo de chefe e de regra de Círculo): área firme no mesmo estilo, sem pulsar.
    const hz = f.haz;
    for (let i = 0; i + 3 < hz.length + 1; i += 4) {
      const st = hazardStyle(ELEMENTS[hz[i + 3]!] ?? 'fire', reduce, this.time);
      const x = hz[i]! * TILE;
      const y = hz[i + 1]! * TILE;
      const r = hz[i + 2]! * TILE;
      this.warnLayer(this.fx.solid, x, y, r, st.shade);
      this.warnLayer(this.fx.ringBold, x, y, r, st.outline);
      this.warnLayer(this.fx.solid, x, y, r, st.fill);
      this.warnLayer(this.fx.ringBold, x, y, r, st.rim);
    }
    // Chão em brasa (Fenda Sísmica): rachadura em zigue-zague com risco escuro, miolo de brasa e brilho que pulsa.
    // Antes era um retângulo branco tingido de laranja (efeito provisório que ficou).
    const g = f.ground;
    for (let i = 0; i + 4 < g.length + 1; i += 5) {
      const x1 = g[i]! * TILE; const y1 = g[i + 1]! * TILE;
      const x2 = g[i + 2]! * TILE; const y2 = g[i + 3]! * TILE;
      if (x1 === x2 && y1 === y2) {
        // Brasas de gatilho: círculo em brasa no chão (x2 = x, y2 = y, w = raio), pulsando.
        const r = g[i + 4]! * TILE;
        const glow = this.groundPool.take();
        glow.texture = this.fx.disc;
        glow.anchor.set(0.5);
        glow.rotation = 0;
        glow.tint = 0xff5a1a;
        glow.alpha = 0.32 + 0.1 * Math.sin(this.time * 7 + x1);
        glow.scale.set((r * 2) / 64, ((r * 2) / 64) * 0.55);
        glow.position.set(x1, y1);
        const core = this.groundPool.take();
        core.texture = this.fx.disc;
        core.anchor.set(0.5);
        core.rotation = 0;
        core.tint = 0xffb040;
        core.alpha = 0.35;
        core.scale.set(r / 64, (r / 64) * 0.55);
        core.position.set(x1, y1);
        this.groundInUse.push(glow, core);
        if (!this.opts.reduceFx() && this.rng.next() < 0.6) this.spark(x1 + (this.rng.next() - 0.5) * r, y1 - 2, 0xff8a2a, 0, -20 - this.rng.next() * 15, 0.5, -10);
        continue;
      }
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const nx = -Math.sin(ang); const ny = Math.cos(ang);
      const segs = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 9));
      const glowSize = Math.max(10, g[i + 4]! * TILE * 0.8) / 64;
      let px = x1; let py = y1;
      for (let k = 1; k <= segs; k++) {
        const along = k / segs;
        const j = k === segs ? 0 : (stableNoise(x1, y1, k) - 0.5) * 6; // desvio fixo por rachadura (não treme)
        const qx = x1 + (x2 - x1) * along + nx * j; const qy = y1 + (y2 - y1) * along + ny * j * 0.75;
        const glow = this.groundPool.take();
        glow.texture = this.fx.disc;
        glow.anchor.set(0.5);
        glow.rotation = 0;
        glow.tint = 0xff6a1a;
        glow.alpha = 0.16 + 0.08 * Math.sin(this.time * 6 + k * 1.3);
        glow.scale.set(glowSize, glowSize * 0.6);
        glow.position.set((px + qx) / 2, (py + qy) / 2);
        this.groundInUse.push(glow, this.groundLine(px, py, qx, qy, 0x1a0a06, 0.8, 4), this.groundLine(px, py, qx, qy, 0xffa040, 0.95, 1.5));
        px = qx; py = qy;
      }
    }
    let merchantSeen = false;
    for (const ev of f.events) {
      const x = ev.x * TILE;
      const y = ev.y * TILE;
      if (ev.id === 'rupture') {
        if (ev.state === 'open') {
          const disc = this.groundPool.take();
          disc.texture = this.fx.disc;
          disc.anchor.set(0.5);
          disc.tint = 0x8a34b8;
          disc.alpha = 0.18;
          disc.scale.set((ev.r * TILE * 2) / 64, (ev.r * TILE * 2) / 64 * 0.7);
          disc.position.set(x, y);
          const ring = this.groundPool.take();
          ring.texture = this.fx.ring;
          ring.anchor.set(0.5);
          ring.tint = 0xc07af0;
          ring.scale.set((ev.r * TILE * 2) / 64, (ev.r * TILE * 2) / 64 * 0.7);
          ring.position.set(x, y);
          this.groundInUse.push(disc, ring);
        }
        if (ev.state !== 'ignored') {
          // Fenda em HD (antes: a mão roxa desenhada em código).
          const hand = this.groundPool.take();
          const art = this.eventArt;
          hand.texture = art ? art.rift : this.fx.hand;
          hand.anchor.set(0.5, art ? 0.6 : 1);
          hand.tint = art ? 0xffffff : 0xc07af0;
          if (art) hand.scale.set(1.3 / HD);
          hand.position.set(x, y + 4);
          hand.alpha = ev.state === 'open' ? 1 : 0.85;
          this.groundInUse.push(hand);
        }
      } else if (ev.id === 'shrine' && this.eventArt) {
        // Santuário em HD; o cristal pega a cor do tipo (vermelho Fúria, amarelo Pressa, azul Baluarte; cinza usado).
        const sh = this.groundPool.take();
        sh.texture = this.eventArt.shrine;
        sh.anchor.set(0.5, 1);
        sh.scale.set(1 / HD);
        sh.tint = ev.state === 'used' ? 0x8a8690 : ev.state === 'fury' ? 0xffb8a8 : ev.state === 'haste' ? 0xfff0a8 : 0xb8e4ff;
        sh.position.set(x, y + 6);
        this.groundInUse.push(sh);
      } else if (ev.id === 'shrine') {
        const pillar = this.groundPool.take();
        pillar.texture = this.fx.pillar;
        pillar.anchor.set(0.5, 1);
        pillar.tint = 0xffffff;
        pillar.position.set(x, y + 4);
        const crystal = this.groundPool.take();
        crystal.texture = this.fx.crystal;
        crystal.anchor.set(0.5, 1);
        crystal.tint = ev.state === 'used' ? 0x5e5a70 : ev.state === 'fury' ? 0xff5a4a : ev.state === 'haste' ? 0xffe866 : 0x7ad8ff;
        crystal.position.set(x, y - 14);
        this.groundInUse.push(pillar, crystal);
      } else if (ev.id === 'ambush' && ev.state === 'sealed') {
        // Emboscada: as duas passagens fecham até a última onda morrer. Até a grade de ferro da F8 (proposta de salas),
        // a barreira é uma faixa de runas vermelhas (o círculo dos avisos de golpe) sobre um brilho, em cada porta.
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 5);
        for (const dx of [1.3, 18.7]) {
          const seal = this.groundPool.take();
          seal.texture = this.fx.disc;
          seal.anchor.set(0.5);
          seal.rotation = 0;
          seal.tint = 0xff2a1a;
          seal.alpha = 0.35 + 0.12 * pulse;
          seal.scale.set((TILE * 1.8) / 64, (TILE * 3.2) / 64);
          seal.position.set(dx * TILE, 6 * TILE);
          this.groundInUse.push(seal);
          for (const dy of [4.8, 6, 7.2]) {
            const rune = this.barrierPool.take();
            rune.texture = this.fxArt.warn;
            rune.anchor.set(0.5);
            rune.rotation = this.time * 0.6 * (dx < 10 ? 1 : -1);
            rune.tint = 0xff4a2a;
            rune.alpha = 1;
            rune.scale.set((TILE * 1.6) / this.fxArt.warn.width);
            rune.position.set(dx * TILE, dy * TILE);
            const ring = this.barrierPool.take();
            ring.texture = this.fx.ringThin;
            ring.anchor.set(0.5);
            ring.rotation = 0;
            ring.tint = 0xff6a3a;
            ring.alpha = 0.6 + 0.35 * pulse;
            ring.scale.set((TILE * 1.4) / 64);
            ring.position.set(dx * TILE, dy * TILE);
            this.barrierInUse.push(rune, ring);
          }
        }
      } else if ((ev.id === 'coffer' || ev.id === 'treasure' || (ev.id === 'ambush' && ev.state !== 'idle')) && this.eventArt) {
        // Baú em HD: fechado com o cadeado dourado; aberto (vazio) depois de vencer os guardas. A emboscada e o tesouro
        // do chefe usam o mesmo baú.
        const chest = this.groundPool.take();
        chest.texture = ev.state === 'open' ? this.eventArt.chestOpen : this.eventArt.chestClosed;
        chest.anchor.set(0.5, 1);
        chest.scale.set(1.15 / HD);
        chest.tint = 0xffffff;
        chest.position.set(x, y + 4);
        this.groundInUse.push(chest);
      } else if ((ev.id === 'coffer' || ev.id === 'treasure' || (ev.id === 'ambush' && ev.state === 'chest')) && ev.state !== 'open') {
        const chest = this.groundPool.take();
        chest.texture = this.atlas.chest;
        chest.anchor.set(0.5, 1);
        chest.tint = 0xffffff;
        chest.position.set(x, y + 4);
        this.groundInUse.push(chest);
      } else if (ev.id === 'merchant') {
        // Mercador Errante: a luz da lanterna no chão (respira devagar; mais fraca depois de o herói chegar) e a figura
        // dele de pé entre os personagens (anima em `animateMerchant`). Antes de o atlas chegar, a pilha de moedas.
        merchantSeen = true;
        const glow = this.groundPool.take();
        glow.texture = this.fx.disc;
        glow.anchor.set(0.5);
        glow.tint = 0xffc04a;
        glow.alpha = (ev.state === 'met' ? 0.14 : 0.26) + 0.06 * Math.sin(this.time * 2.2);
        glow.scale.set((TILE * 2.6) / 64, (TILE * 2.6) / 64 * 0.6);
        glow.position.set(x, y);
        this.groundInUse.push(glow);
        if (this.merchantArt) {
          this.merchant.position.set(Math.round(x), Math.round(y + 3));
          this.merchant.zIndex = y;
          this.merchantShadow.position.set(Math.round(x), Math.round(y + 3));
        } else {
          const stand = this.groundPool.take();
          stand.texture = this.fxArt.coins;
          stand.anchor.set(0.5, 1);
          stand.tint = 0xffffff;
          stand.alpha = 1;
          stand.scale.set(24 / this.fxArt.coins.width);
          stand.position.set(x, y + 4);
          this.groundInUse.push(stand);
        }
      }
    }
    // Sem Mercador na sala (ou antes de o atlas chegar): figura escondida; o aceno vale só para este encontro.
    const showMerchant = merchantSeen && this.merchantArt !== null;
    this.merchant.visible = showMerchant;
    this.merchantShadow.visible = showMerchant;
    if (!merchantSeen) this.merchantGreetAt = null;
  }

  /** Quadro e luz do Mercador Errante: parado em laço; ao chegar a heroína, o aceno uma vez (merchantView.ts). */
  private animateMerchant(): void {
    const art = this.merchantArt;
    if (!art || !this.merchant.visible) return;
    const { clip, i } = merchantFrame(this.time, this.merchantGreetAt, art.idle.length, art.greet.length);
    this.merchant.texture = (clip === 'greet' ? art.greet : art.idle)[i]!;
    this.merchant.tint = mulTint(0xffffff, this.shadeAt(this.merchant.x, this.merchant.y, HD_SHADE_FLOOR));
  }

  // ─────────────────────────────── por frame ───────────────────────────────

  /** Estados das skills novas presos na heroína: névoa da Febre, mira e rastro do Salto. */
  private syncSkillStates(hx: number, hy: number, air: number, fever: boolean, pulse: number, dt: number): void {
    // Névoa de sangue nos pés enquanto a Febre dura (chão, mistura normal: aparece no gelo e na pedra).
    this.feverMist.visible = fever;
    if (fever) {
      const sc = (TILE * 3.2) / this.fxArt.dust.width;
      this.feverMist.texture = this.fxArt.dust;
      this.feverMist.tint = 0x8a1424;
      this.feverMist.rotation = this.time * 0.35;
      this.feverMist.scale.set(sc * (1 + 0.06 * pulse), sc * 0.5 * (1 + 0.06 * pulse));
      this.feverMist.position.set(Math.round(hx), Math.round(hy + 4));
      this.feverMist.alpha = 0.42 + 0.12 * pulse;
    }
    // Salto: mira que encolhe no ponto de queda enquanto ela está no ar.
    const lt = this.leapTarget;
    const flying = air > 0.02;
    this.leapMark.visible = lt !== null && (flying || this.time - lt.at < 0.25);
    if (lt && this.leapMark.visible) {
      const k = Math.min(1, (this.time - lt.at) / 0.6);
      const d = ((TILE * 2.6) / 64) * (1.4 - k * 0.6);
      this.leapMark.texture = this.fx.ring;
      this.leapMark.tint = 0xffc890;
      this.leapMark.scale.set(d, d * 0.55);
      this.leapMark.position.set(Math.round(lt.x), Math.round(lt.y));
      this.leapMark.alpha = 0.55 + 0.2 * Math.sin(this.time * 18);
    }
    // Rastro do arco: cópias da heroína que somem (o arco fica desenhado no ar).
    this.trailT -= dt;
    if (flying && this.trailT <= 0) {
      this.trailT = 0.035;
      const ghost = this.trailPool.take();
      ghost.texture = this.heroBody.texture;
      ghost.anchor.copyFrom(this.heroBody.anchor);
      ghost.scale.copyFrom(this.heroBody.scale);
      ghost.position.copyFrom(this.hero.position);
      ghost.tint = 0xffc8a0;
      this.addEffect(ghost, 0.3, (k) => { ghost.alpha = 0.55 * (1 - k); }, () => this.trailPool.give(ghost));
    }
  }

  /** Quanto os efeitos de luz (fxAdd) grandes e vivos cobrem o corpo da heroína: decide a cópia por cima e o contorno. */
  private fxNearHero(): number {
    const cx = this.heroPx;
    const cy = this.heroPy - 10;
    let cover = 0;
    for (const e of this.effects) {
      const o = e.obj;
      // Cobertura: todo efeito grande cujo retângulo encosta no corpo dela conta pelo alfa (uma explosão centrada num
      // monstro vizinho também a cobre). As faíscas de 4 px não escondem ninguém.
      if (!o || o.parent !== this.fxAdd || !o.visible || o.alpha < 0.1) continue;
      const hw = Math.abs(o.width) / 2;
      const hh = Math.abs(o.height) / 2;
      if (hw < 4) continue;
      if (Math.abs(o.x - cx) < hw + 6 && Math.abs(o.y - cy) < hh + 10) cover += Math.min(1, o.alpha);
    }
    return cover;
  }

  /** Monstros colados na heroína (na horda ela some entre eles). */
  private monstersNearHero(hx: number, hy: number): number {
    let n = 0;
    for (const v of this.monsters.values()) if (Math.abs(v.root.x - hx) < 12 && Math.abs(v.root.y - hy) < 9) n++;
    return n;
  }

  private update(ticker: Ticker): void {
    const real = Math.min(0.1, ticker.deltaMS / 1000);
    const fxAlpha = this.intensity();
    this.fxAdd.alpha = fxAlpha;
    this.dust.alpha = fxAlpha;
    // Pausa de impacto: congela tudo por um instante ("reduzir tremidas e flashes" e o modo de teste não param).
    const still = !this.opts.reduceFx() && !this.opts.testMode;
    if (this.stop.step(real) && still) return;
    // Câmera lenta curta na morte de chefe (o relógio da arena anda a 40%).
    let dt = real;
    if (this.slowmo > 0) {
      this.slowmo -= real;
      if (still) dt = real * 0.4;
    }
    this.time += dt;
    this.noRoom = 0;
    const f = this.cur;
    const k = this.opts.testMode ? 1 : Math.min(1, (performance.now() - this.frameAt) / FRAME_MS);

    // Calor do Fervor: a cor da sala anda aos poucos até o alvo (não é flash: "reduzir flashes" não corta).
    if (this.heat !== null && this.heat !== this.heatTarget) {
      this.heat = approach(this.heat, this.heatTarget, dt, this.heatSeconds);
      this.applyAmbient();
    }

    this.animateMerchant();

    // Efeitos
    stepEffects(this.effects, dt);

    this.air.update(dt, this.time);
    this.marks?.update(dt);
    this.stepPyre(dt);

    // Luzes: chamas e tremulação em degraus
    for (const l of this.lights) {
      const flick = Math.sin(this.time * 9 + l.seed) * 0.5 + Math.sin(this.time * 23 + l.seed * 3) * 0.5;
      l.glow.alpha = l.base + Math.round(flick * 2) * (l.base / 5);
      if (l.flame) l.flame.texture = this.fx.flame[Math.floor(this.time * 8 + l.seed) % 3] ?? this.fx.flame[0]!;
    }

    if (!f) return;

    // Monstros
    // chefe vivo, ou caindo (a câmera fica com a morte dele até o fim)
    this.bossPx = this.bossDyingUntil > this.time ? this.bossDeathPx : null;
    for (const v of this.monsters.values()) {
      const x = (v.px + (v.x - v.px) * k) * TILE;
      const y = (v.py + (v.y - v.py) * k) * TILE;
      if (v.tier === 3 && v.seen === this.frameStamp) this.bossPx = x;
      const moving = Math.abs(v.x - v.px) + Math.abs(v.y - v.py) > 0.01;
      const bob = this.opts.testMode ? 0 : moving ? Math.round(Math.sin(this.time * 14 + v.x) * 0.8) : 0;
      // Recuo de 1 px para longe da heroína enquanto o golpe pisca (peso do acerto).
      const recoil = v.flash.alpha > 0 ? (Math.sign(v.x - this.hx) || 1) * (v.brutalUntil > this.time ? 2 : 1) : 0;
      v.root.position.set(Math.round(x) + recoil, Math.round(y + 3 + bob));
      v.root.zIndex = y;
      v.shadow.position.set(Math.round(x), Math.round(y + 3));
      if (v.aura) {
        v.aura.position.set(Math.round(x), Math.round(y + 2));
        v.aura.alpha = (v.rune ? 0.6 : 0.48) + Math.sin(this.time * 4 + v.x) * 0.1;
      }
      if (v.rune) this.stepRune(v.rune, x, y + 2, v.body.width);
      if (v.stun?.visible) {
        // Sem girar o sprite (pixel art girada borra): cada estrela anda na elipse e passa atrás da cabeça na volta de cima.
        const orbit = stunOrbit(this.time, STUN_STARS, STUN_RX, STUN_RY);
        v.stun.children.forEach((c, i) => {
          const o = orbit[i]!;
          c.position.set(o.x, o.y);
          c.alpha = o.front ? 1 : 0.55;
        });
      }
      if (v.art) {
        const pose = monsterFrame({
          face: v.face, moving: moving && !v.iced, time: this.time + v.x, frozen: this.opts.testMode || v.iced, deadFor: null,
          attackFor: v.attackAt === null ? null : this.time - v.attackAt,
        }, v.art.counts);
        v.body.texture = v.art.clips[pose.clip][pose.dir]?.[pose.frame] ?? v.body.texture;
        v.flash.texture = v.body.texture;
        this.setMonsterScale(v, pose.mirror);
      }
    }
    // Corpos: tocam a morte, ficam um instante e somem.
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i]!;
      const art = c.v.art!;
      const t = this.time - c.at;
      const pose = monsterFrame({ face: c.v.face, moving: false, time: 0, frozen: false, deadFor: t, attackFor: null }, art.counts);
      c.v.body.texture = art.clips[pose.clip][pose.dir]?.[pose.frame] ?? c.v.body.texture;
      // "Pop" da morte: o corpo pisca claro no primeiro instante (o mesmo quadro somado).
      c.v.flash.texture = c.v.body.texture;
      setFlash(c.v, Math.max(0, 0.8 - t * 5));
      this.setMonsterScale(c.v, pose.mirror);
      const end = deathSeconds(art.counts);
      const fade = corpseFade(t, end, c.fast);
      c.v.root.alpha = 1 - fade;
      c.v.shadow.alpha = 1 - fade;
      if (fade >= 1) {
        c.v.root.destroy({ children: true });
        c.v.shadow.destroy();
        this.corpses.splice(i, 1);
      }
    }

    // Herói
    const h = f.hero;
    const hx = (this.hpx + (this.hx - this.hpx) * k) * TILE;
    const hy = (this.hpy + (this.hy - this.hpy) * k) * TILE;
    const dead = f.phase === 'dead';
    if (h.hurt) this.heroHurtAt ??= this.time;
    else this.heroHurtAt = null;
    if (dead) this.heroDeadAt ??= this.time;
    else this.heroDeadAt = null;
    // Início do golpe atual (o giro conta o laço a partir dele); outra skill logo em seguida recomeça a conta.
    if (h.cast !== this.heroCastSkill) { this.heroCastSkill = h.cast; this.heroCastAt = h.cast === null ? null : this.time; }
    const pose = heroFrame({
      face: h.face, moving: h.moving, cast: h.cast, castFrac: h.castFrac, time: this.time, frozen: this.opts.testMode,
      castFor: this.heroCastAt === null ? null : this.time - this.heroCastAt, leapFrac: h.leapFrac,
      hurtFor: this.heroHurtAt === null ? null : this.time - this.heroHurtAt,
      deadFor: this.heroDeadAt === null ? null : this.time - this.heroDeadAt,
    }, this.heroCounts);
    this.heroClipNow = pose.clip;
    const clip = this.heroClips[pose.clip][pose.dir];
    this.heroBody.texture = clip[pose.frame] ?? clip[0] ?? Texture.EMPTY;
    this.heroBody.scale.set(pose.mirror ? -1 / HD : 1 / HD, 1 / HD);
    // Salto: a heroína sobe em arco e a sombra fica no chão, menor no alto.
    const lift = h.air * TILE * 1.9;
    this.hero.position.set(Math.round(hx), Math.round(hy + 3 - lift));
    this.heroPx = hx; this.heroPy = hy - lift;
    this.hero.zIndex = hy;
    this.heroShadow.position.set(Math.round(hx), Math.round(hy + 3));
    this.heroShadow.alpha = 1 - h.air * 0.45;
    this.heroShadow.scale.set(1 - h.air * 0.35);
    // A Marca acende um aro de brasa nos pés enquanto dura (no lugar do aro de aço da aura, se houver).
    const awakeNow = h.buffs.some((b) => b.id === 'awaken');
    this.heroAura.visible = this.heroAuraShade.visible = this.auraOn !== null || awakeNow;
    this.heroAura.tint = awakeNow ? 0xff7a2a : 0xd8e8ff;
    if (this.auraOn || awakeNow) {
      const sc = (TILE * 1.6) / 64;
      const pulse = Math.sin(this.time * 2.4);
      this.heroAuraShade.position.set(Math.round(hx), Math.round(hy + 4));
      this.heroAuraShade.scale.set(sc * 1.06, sc * 0.6);
      this.heroAuraShade.alpha = 0.45;
      this.heroAura.position.set(Math.round(hx), Math.round(hy + 3));
      this.heroAura.scale.set(sc * (awakeNow ? 1.25 : 1), sc * 0.55 * (awakeNow ? 1.25 : 1));
      this.heroAura.alpha = awakeNow ? 0.75 + 0.25 * Math.sin(this.time * 9) : 0.6 + 0.2 * pulse;
    }
    if (this.pan) {
      // Câmera suave atrás da heroína (na sala do chefe, no meio dos dois); o fundo de rocha acompanha a sala.
      const target = panOffset(panFocus(hx, this.bossPx, this.lw), this.lw, ARENA_W);
      this.ox = this.opts.testMode ? target : this.ox + (target - this.ox) * Math.min(1, dt * 5);
      this.backdrop.tilePosition.set(Math.round(this.ox), this.oy);
    }
    this.heroShadow.visible = !dead;
    this.heroLight.position.set(Math.round(hx), Math.round(hy - 8));
    this.heroLamp.x = hx;
    this.heroLamp.y = hy - 4;
    // A heroína carrega luz própria (heroLight): piso alto para continuar sendo a primeira coisa que se vê.
    // Marca Desperta: brasa no corpo, luz forte e brasas subindo; Febre: rubor pulsando e gotas.
    const awake = h.buffs.some((b) => b.id === 'awaken');
    const fever = h.buffs.some((b) => b.id === 'bloodfever');
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 7);
    const gb = Math.round(0xff - pulse * 0x48);
    const mode = awake ? 0xffc890 : fever ? (0xff << 16) | (gb << 8) | gb : 0xffffff;
    // Doenças nela (buffs ail_* da frente de combate): congelada e gelada puxam para o azul; queimando e chocada piscam.
    const ail = (id: string) => h.buffs.some((b) => b.id === id);
    const blinkOn = Math.sin(this.time * 14) > 0;
    const ailTint = ail('ail_freeze') ? 0x8fd0ff : ail('ail_chill') ? 0xb8dcff : ail('ail_ignite') && blinkOn ? 0xffc49a
      : ail('ail_shock') && blinkOn ? 0xfff2b0 : 0xffffff;
    this.heroBody.tint = mulTint(mixTint(h.hurt ? 0xff8a8a : mode, ailTint), this.shadeAt(hx, hy, awake ? 1 : 0.8));
    this.ailSparkT -= dt;
    if (!dead && !this.opts.testMode && this.ailSparkT <= 0) {
      this.ailSparkT = 0.15;
      const sx = hx + (this.rng.next() - 0.5) * 12;
      const sy = hy - 6 - lift - this.rng.next() * 12;
      if (ail('ail_ignite')) this.spark(sx, sy, 0xff8a3a, 0, -25, 0.5, -10);
      if (ail('ail_shock')) this.spark(sx, sy - 4, 0xffe866, (this.rng.next() - 0.5) * 30, -20, 0.3, 0);
      if (ail('ail_bleed')) this.spark(sx, sy + 6, 0xb3312c, 0, 10, 0.5, 60);
      if (ail('ail_freeze') || ail('ail_chill')) this.spark(sx, sy, 0xd8f4ff, 0, -8, 0.6, 0);
    }
    this.heroLight.tint = awake ? 0xff7a2a : fever ? 0xd03040 : 0xffb46a;
    // Luz de base do bioma (rooms.json → atmosphere.heroLight): com a sala mais escura, a heroína abre uma poça quente.
    this.heroLight.alpha = (awake ? 0.34 + 0.08 * pulse : fever ? Math.max(0.2, this.heroLamp.i * 0.8) : this.heroLamp.i * 0.6) + this.lightBoost * 0.35;
    this.lightBoost = Math.max(0, this.lightBoost - dt * 1.2);
    // Marca: silhueta em brasa atrás do corpo, tremeluzindo; Febre: a mesma silhueta em vermelho, mais fraca, no pulso.
    // Guarda armada do Revide: silhueta de aço atrás do corpo enquanto ela espera o golpe (a Marca e a Febre ganham dela).
    const guard = h.guard === true;
    this.overlay.setAura(awake ? this.awakenColor : fever ? 0xff2040 : guard ? 0xb8d4ff : null,
      awake ? 1 : fever ? 0.45 + 0.35 * pulse : 0.55 + 0.15 * Math.sin(this.time * 5));
    this.overlay.sync(this.heroBody, this.fxNearHero(), this.monstersNearHero(hx, hy), dt, this.res, this.time, dead, this.opts.reduceFx());
    this.vowMarks.sync(this.heroBody, {
      vows: this.vowSet, pyreFill: this.pyre.fraction, time: this.time, res: this.res, calm: this.opts.reduceFx(), intensity: this.intensity(), dead,
    });
    this.syncSkillStates(hx, hy, h.air, fever && !dead, pulse, dt);
    this.modeSparkT -= dt;
    if ((awake || fever) && !dead && this.modeSparkT <= 0 && !this.opts.testMode) {
      this.modeSparkT = awake ? 0.08 : 0.22;
      const c = awake ? (this.rng.next() < 0.5 ? 0xffb040 : 0xff5a1a) : 0xb01428;
      this.spark(hx + (this.rng.next() - 0.5) * 12, hy - 2 - lift - this.rng.next() * 14, c, (this.rng.next() - 0.5) * 10, awake ? -30 : 10, 0.6, awake ? -10 : 40);
    }

    // Contador de abates em sequência: só a partir de 10 e no tamanho dos números (o "×164" gigante virava ruído).
    this.streakT -= dt;
    if (this.streakT <= 0) this.streak = 0;
    const show = this.streak >= 10 ? this.streak : 0;
    if (show !== this.streakShown) {
      this.streakShown = show;
      for (const ch of this.streakLabel.removeChildren()) ch.destroy();
      if (show > 0) {
        const color = show >= 25 ? '#ff8a3a' : show >= 10 ? '#ffd84a' : '#e8e8e8';
        let ox = 0;
        for (const ch of `x${show}`) {
          const g = new Sprite(glyph7(ch, color));
          g.x = ox;
          this.streakLabel.addChild(g);
          ox += GLYPH7_ADVANCE;
        }
        this.streakLabel.pivot.set(Math.round(ox / 2), GLYPH7_HEIGHT);
        this.streakLabel.scale.set(glyphScale(this.res, false));
      }
    }
    // Acima da cabeça com folga: os números dos monstros colados sobem até ~hy − 28.
    this.streakLabel.position.set(Math.round(hx), Math.round(hy - 40));
    this.badge?.position.set(Math.round(hx), Math.round(hy - BADGE_LIFT - this.badgeRise));
    // Durante o estouro completo o "×N" dele manda: o contador de combo some (dois "×N" colados confundiam).
    this.streakHideT = Math.max(0, this.streakHideT - dt);
    this.streakLabel.alpha = this.streakHideT > 0 ? 0 : Math.min(1, this.streakT / 0.4);

    // Câmera: tremida por trauma (desligada em "reduzir tremidas e flashes"), em pixel inteiro de tela.
    this.trauma.update(real);
    if (this.trauma.value > 0 && still) {
      const q = Math.max(1, this.res);
      const sx = Math.round(this.trauma.offset(shakeNoise(this.time, 0)) * q) / q;
      const sy = Math.round(this.trauma.offset(shakeNoise(this.time, 1)) * q) / q;
      this.world.position.set(Math.round(this.ox) + sx, this.oy + sy);
    } else {
      if (!still) this.trauma.reset();
      this.world.position.set(Math.round(this.ox), this.oy);
    }

    // Transições de sala, morte e fim de mapa
    if (f.phase === 'transition') this.fade.alpha = Math.min(1, f.phaseFrac * 1.2);
    else if (f.phase === 'dead') this.fade.alpha = 0.45;
    else if (this.effects.every((e) => e.obj !== this.fade)) this.fade.alpha = 0;
  }
}
