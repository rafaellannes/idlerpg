import type { SkillView } from '../bridge/snapshots';
import type { InsigniaFamily } from '../data/schemas';
import type { InsigniaGain } from '../sim/insigniaPreview';
import { names, t } from '../i18n';
import { signedPct } from './format';
import { dims, glyphIcon, insigniaArt, insigniaGlyph } from './icons';
import { Bar } from './kit';

/**
 * Peças do kit para as Insígnias (base da tela nova da F10; ainda não ligadas a uma tela visível). Esqueleto e análise:
 * `docs/auditoria/2026-12-10-ui/prototipo-insignias/` e `docs/analise-insignias-2026-12-11.md` (A–D).
 *
 * - `Medalhao`: uma Insígnia como medalhão. A peça é a mesma para as 17 e a família é o metal (DECISOES, 2026-12-11).
 *   Arte da F8 em `src/assets/insignias/<id>-64.png` e `-32.png`; sem ela, a provisória: o glifo num medalhão liso na
 *   cor da família (classe `provisoria`).
 * - `PrateleiraInsignias`: os medalhões agrupados por família, com o nome e uma linha do que a família faz.
 * - `PreviaTres`: o "e se" em três números (dano no alvo, limpeza, defesa), como o worker manda (`InsigniaGain`).
 * - `sacolaDaSkill`: junta o que já vem pronto do worker (guardadas, regras e opções da skill) na lista da prateleira.
 *
 * Nada aqui decide regra: se cabe, o motivo, a dependência e o ganho vêm do worker (F13).
 */

/** A ordem das famílias na tela (a mesma dos dados, conferida em teste; os dados não entram no pacote da UI). */
export const FAMILIAS = ['force', 'element', 'trigger'] as const satisfies readonly InsigniaFamily[];
export const GAIN_KEYS = ['single', 'clear', 'defense'] as const satisfies readonly (keyof InsigniaGain)[];
type GainKey = (typeof GAIN_KEYS)[number];

/** Ícone de cada número da prévia (os do esqueleto: chefe para o alvo, área para a limpeza, escudo para a defesa). */
const GAIN_GLYPH: Record<GainKey, string> = { single: 'boss', clear: 'area', defense: 'shield' };
/** Abaixo disso (0,05%) o ganho é ruído de conta: a tela arredonda para 0,1% e mostraria "+0%". */
const NOISE = 0.0005;
/** Escala visual da barra da prévia: +50% enche a barra (só desenho). */
const BAR_FULL = 0.5;
/** O medalhão que dá a cara de cada família no cabeçalho da prateleira (o do esqueleto aprovado). */
const FACE: Record<InsigniaFamily, string> = { force: 'brutality', element: 'conv_fire', trigger: 'fuse' };

/** Uma Insígnia na prateleira: o que o worker diz dela para a skill vista (ou para a oferta do Mercador). */
export interface MedalItem {
  id: string;
  family: InsigniaFamily;
  count: number;
  /** Chave `ins.no.*` de por que não cabe; null = cabe. */
  reason: string | null;
  /** Ganho ao encaixar; null quando o worker não manda (a que não cabe, ou o elemento que já está encaixado). */
  gain: InsigniaGain | null;
  /** Elemento que sai, se esta for um segundo elemento. */
  swaps: string | null;
}

/** Os números da prévia que sobem (acima do ruído), na ordem da tela. */
export function rising(gain: InsigniaGain | null): GainKey[] {
  return gain ? GAIN_KEYS.filter((k) => gain[k] > NOISE) : [];
}

/** As Insígnias guardadas, com a regra e a opção da skill vista. Uma guardada sem regra (id que saiu dos dados) fica de fora. */
export function sacolaDaSkill(view: Pick<SkillView, 'insigniaRules' | 'insigniaOptions'>, owned: readonly { id: string; count: number }[]): MedalItem[] {
  const count = new Map(owned.map((o) => [o.id, o.count]));
  const option = new Map(view.insigniaOptions.map((o) => [o.id, o]));
  return view.insigniaRules.filter((r) => (count.get(r.id) ?? 0) > 0).map((r) => {
    const o = option.get(r.id);
    return { id: r.id, family: r.family, count: count.get(r.id) ?? 0, reason: r.reason, gain: o?.gain ?? null, swaps: o?.swaps ?? null };
  });
}

/**
 * Uma Insígnia como medalhão: um clique escolhe (a carta mostra), dois cliques usam (encaixar). Pelo teclado, Enter
 * escolhe e o botão de ação da carta usa (a tela que ligar isto precisa ter esse botão). A que não cabe fica apagada e
 * continua clicável, para a carta dizer o motivo. Na coluna aparece só o ▲ verde; o ícone de cada número que sobe vem
 * junto só na escolhida (a carta ao lado diz o resto) e no foco do teclado (pedido da coordenação: as plaquinhas com dois
 * ícones em quase todo medalhão pesavam a coluna). O nome acessível diz sempre o que sobe.
 */
export function Medalhao(p: { item: MedalItem; size?: 32 | 64; selected?: boolean; onSelect?: () => void; onUse?: () => void }) {
  const { item } = p;
  const px = p.size ?? 64;
  const art = insigniaArt(item.id, px);
  const up = item.reason ? [] : rising(item.gain);
  const why = item.reason ? t(item.reason) : up.length ? t('ins.rises', { list: up.map((k) => t(`ins.gain.${k}`)).join(', ') }) : '';
  return (
    <button type="button" data-ins={item.id} aria-pressed={p.selected ?? false} aria-label={`${names.ins(item.id)}, ${t('skl.stored', { n: item.count })}.${why ? ` ${why}` : ''}`}
      class={`ins-medalhao m${px} fam-${item.family}${art ? '' : ' provisoria'}${item.reason ? ' nao-cabe' : ''}`}
      onClick={p.onSelect} onDblClick={p.onUse}>
      <img class="arte" src={art ?? insigniaGlyph(item.id)} alt="" {...dims(art ?? insigniaGlyph(item.id))} />
      {item.count > 1 ? <b class="qt">{item.count}</b> : null}
      {up.length ? <span class="sobe" aria-hidden="true">▲<span class="sobe-ic">{up.map((k) => <img key={k} src={glyphIcon(GAIN_GLYPH[k])} alt="" {...dims(glyphIcon(GAIN_GLYPH[k]))} />)}</span></span> : null}
    </button>
  );
}

/** Os medalhões por família (Força, Elemento, Gatilho), sempre as três: a vazia diz que não há nenhuma guardada. */
export function PrateleiraInsignias(p: { label: string; items: readonly MedalItem[]; selected?: string | null; onSelect?: (id: string) => void; onUse?: (id: string) => void }) {
  return (
    <div class="ins-prateleira" role="group" aria-label={p.label}>
      {FAMILIAS.map((f) => {
        const list = p.items.filter((i) => i.family === f);
        return (
          <section key={f} class={`ins-familia fam-${f}`} role="group" aria-label={t(`ins.family.${f}`)}>
            <h4>{insigniaArt(FACE[f], 32) ? <img class="cara" src={insigniaArt(FACE[f], 32)} alt="" {...dims(insigniaArt(FACE[f], 32))} /> : null}<span>{t(`ins.family.${f}`)}</span></h4>
            <p class="fam-diz">{t(`ins.familyDesc.${f}`)}</p>
            <div class="ins-medalhoes">
              {list.length === 0 ? <span class="vazia">{t('ins.familyEmpty')}</span> : list.map((i) => (
                <Medalhao key={i.id} item={i} selected={p.selected === i.id}
                  onSelect={p.onSelect ? () => p.onSelect?.(i.id) : undefined} onUse={p.onUse ? () => p.onUse?.(i.id) : undefined} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** A legenda do ▲ acima da prateleira: o que cada ícone ao lado da seta quer dizer. */
export function LegendaSobe() {
  return (
    <div class="ins-legenda">
      <span class="leg-t"><b aria-hidden="true">▲</b> {t('ins.legend')}</span>
      {GAIN_KEYS.map((k) => <span key={k} class="leg-c"><img src={glyphIcon(GAIN_GLYPH[k])} alt="" {...dims(glyphIcon(GAIN_GLYPH[k]))} />{t(`ins.gain.${k}`)}</span>)}
    </div>
  );
}

/** O "e se" da Insígnia em três números, com a barra do que sobe; o zero vira traço (não "+0%"). */
export function PreviaTres({ gain, label }: { gain: InsigniaGain; label: string }) {
  return (
    <div class="ins-previa" role="group" aria-label={label}>
      {GAIN_KEYS.map((k) => {
        const v = gain[k];
        const dir = v > NOISE ? 'sobe' : v < -NOISE ? 'desce' : 'zero';
        return (
          <div key={k} class={`ins-linha g-${k} ${dir}`}>
            <img src={glyphIcon(GAIN_GLYPH[k])} alt="" {...dims(glyphIcon(GAIN_GLYPH[k]))} />
            <span class="rot">{t(`ins.gain.${k}`)}</span>
            <Bar value={dir === 'sobe' ? v : 0} max={BAR_FULL} color="var(--good)" slim name={t(`ins.gain.${k}`)} />
            <b class="v">{dir === 'zero' ? '—' : signedPct(v)}</b>
          </div>
        );
      })}
    </div>
  );
}
