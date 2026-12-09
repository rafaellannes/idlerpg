import type { Template } from './pixel';

/**
 * Templates de sprites (visão 3/4, luz de cima-esquerda). Cada caractere é um tom de uma rampa (ver pixel.ts);
 * '.' é transparente. O contorno é adicionado automaticamente.
 * Herói "Exilado": capuz escuro, cachecol ciano, olhos acesos, lâmina ciano (sprite à parte).
 */

const HERO_DOWN_BODY = [
  '.....cccc.....',
  '....cddddc....',
  '...cddddddc...',
  '..cddccccddc..',
  '..cdbiiiibdc..',
  '..cdijiijidc..',
  '..ccbiiiibcc..',
  '...bfggggfb...',
  '..bfghhgggfb..',
  '.bccffgggffeb.',
  '.bccblmmlbccb.',
  '.bcdblmmlbdcb.',
  '.bcdbkllkbdcb.',
  '.98cbloolbc89.',
  '..bcblmmlbcb..',
  '..bcbllllbcb..',
  '..bbbkllkbbb..',
];

const HERO_UP_BODY = [
  '.....cccc.....',
  '....cddddc....',
  '...cddddddc...',
  '..cddddddddc..',
  '..ccdddddddc..',
  '..ccdddddddc..',
  '..cccccccccc..',
  '...bfggggfb...',
  '..bfggggggfb..',
  '.bccbfggfbccb.',
  '.bccdcfgfcdcb.',
  '.bccdcefecdcb.',
  '.bccdcceccdcb.',
  '.98cdccccdc89.',
  '..bcdccccdcb..',
  '..bccccccccb..',
  '..bbbbbbbbbb..',
];

const HERO_SIDE_BODY = [
  '....cccc......',
  '...cddddc.....',
  '..cdddddcc....',
  '..cddddcbbc...',
  '..cdddcbiic...',
  '..cdddcbiji...',
  '..ccddcbiic...',
  '...cbfgggf....',
  '.eefgghhgf....',
  '..e.bcffcb....',
  '....bcllcb....',
  '....bclmlcb...',
  '....bckklcb...',
  '....bcllc98...',
  '....bcmmcb....',
  '....bcllcb....',
  '....bbkkbb....',
];

const LEGS_FRONT = {
  stand: ['....kl..lk....', '....kl..lk....', '....op..po....', '...opp..ppo...'],
  a: ['...kl...lk....', '...kl....lk...', '...op....po...', '..opp.....po..'],
  b: ['....kl...lk...', '...kl....lk...', '...op....po...', '..op.....ppo..'],
};

const LEGS_SIDE = {
  stand: ['.....kllk.....', '.....kl.lk....', '.....op.op....', '.....opp.opp..'],
  a: ['....kl..lk....', '...kl....lk...', '...op.....op..', '..opp.....opp.'],
  b: ['.....kllk.....', '......kl......', '......op......', '.....opp......'],
};

export type HeroDir = 'down' | 'up' | 'side';
export type LegFrame = 'stand' | 'a' | 'b';

/** Paleta final do herói limitada a 12 cores (sombra do rosto = tom mais escuro do capuz, botas de couro). */
const HERO_PALETTE: Record<string, string> = { i: 'a', e: 'f', '9': '8', o: 'k', p: 'k' };

export function heroTemplate(dir: HeroDir, legs: LegFrame): Template {
  const body = dir === 'down' ? HERO_DOWN_BODY : dir === 'up' ? HERO_UP_BODY : HERO_SIDE_BODY;
  const l = dir === 'side' ? LEGS_SIDE[legs] : LEGS_FRONT[legs];
  return [...body, ...l].map((row) => row.split('').map((ch) => HERO_PALETTE[ch] ?? ch).join(''));
}

export const BLADE: Template = [
  '.h.',
  '.h.',
  'ghg',
  'ghg',
  'ghg',
  'ghg',
  'ghg',
  'fgf',
  '.f.',
  'opo',
  '.l.',
];

export const SKELETON: Template = [
  '....vvvv....',
  '...vuuuuv...',
  '...u1uu1u...',
  '...uuuuuu...',
  '....uttu....',
  '.....tt.....',
  '..tuuttuut..',
  '.t.ututtu.t.',
  '.t..uttu..t.',
  '.u..tuut..u.',
  '.s..tttt..s.',
  '....tsst....',
  '....t..t....',
  '....u..u....',
  '....t..t....',
  '...ss..ss...',
];

export const IMP: Template = [
  '..w.......w..',
  '..xw.....wx..',
  '...xyyyyyx...',
  '..xyzyyyzyx..',
  '..xyEyyyEyx..',
  'ww.xyyyyyx.ww',
  'wxwxyyyyyxwxw',
  '.wxxyyzyyxxw.',
  '..w.xyyyx.w..',
  '....xyyyx....',
  '....xy.yx....',
  '....x...x....',
  '...ww...ww...',
];

export const KNIGHT: Template = [
  '.....YYYY.....',
  '....YZZZZY....',
  '....YZ0ZZY....',
  '....Y1111Y....',
  '....YZZZZY....',
  '...XYYZZYYX...',
  '..XYZZ00ZZYX..',
  '.XYZZZ00ZZZYX.',
  '.XYZZZZZZZZYX.',
  '.XY.YZZZZY.YX.',
  '.XY.YZooZY.YX.',
  '.pq.YZZZZY.qp.',
  '....YZYYZY....',
  '....YZ..ZY....',
  '....YZ..ZY....',
  '....XY..YX....',
  '...XXY..YXX...',
  '...XXX..XXX...',
];

export const WRAITH: Template = [
  '....GGGG....',
  '...GHHHHG...',
  '..GHIIIIHG..',
  '..GFJFFJFG..',
  '..GFFFFFFG..',
  '.GHGFFFFGHG.',
  '.GHHGGGGHHG.',
  'GHIHHHHHHIHG',
  'GHIHHIIHHIHG',
  '.GHHHIIHHHG.',
  '.GHHHHHHHHG.',
  '..GHHHHHHG..',
  '..GHGHHGHG..',
  '...G.GG.G...',
  '...G..G..G..',
  '......G.....',
];

export const GARGOYLE: Template = [
  '..P........P..',
  '..QP......PQ..',
  '...QQRRRRQQ...',
  '..QRRSRRSRRQ..',
  '..QRVRRRRVRQ..',
  'PQ.QRRRRRRQ.QP',
  'PQQ.QRRRRQ.QQP',
  'PQRQQRSSRQQRQP',
  '.PQRQRRRRQRQP.',
  '..PQ.QRRQ.QP..',
  '.....QRRQ.....',
  '....QR..RQ....',
  '....Q....Q....',
  '...PP....PP...',
];

export const RUPTURE_SPAWN: Template = [
  '.....N.....',
  '..M..M..M..',
  '..LMMNMML..',
  '.LMNOMONML.',
  'KLMMOOOMMLK',
  'KLMNMMMNMLK',
  '.KLMMMMMLK.',
  '..KLLLLLK..',
  '.K.K...K.K.',
  'K..K...K..K',
];

export const CHEST: Template = [
  '..klllllllk.',
  '.kmmmmmmmmmk',
  '.k343333343k',
  '.klll45llllk',
  '.kmmm23mmmmk',
  '.kmmmmmmmmmk',
  '.k343333343k',
  '.klllllllllk',
  '.kkkkkkkkkkk',
];

export const ALL_TEMPLATES: Record<string, Template> = {
  heroDownStand: heroTemplate('down', 'stand'),
  heroUpStand: heroTemplate('up', 'stand'),
  heroSideStand: heroTemplate('side', 'stand'),
  heroDownA: heroTemplate('down', 'a'),
  heroSideA: heroTemplate('side', 'a'),
  heroSideB: heroTemplate('side', 'b'),
  blade: BLADE,
  skeleton: SKELETON,
  imp: IMP,
  knight: KNIGHT,
  wraith: WRAITH,
  gargoyle: GARGOYLE,
  rupture_spawn: RUPTURE_SPAWN,
  chest: CHEST,
};
