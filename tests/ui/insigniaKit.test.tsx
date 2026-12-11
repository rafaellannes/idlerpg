// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import type { SkillView } from '../../src/bridge/snapshots';
import { INSIGNIA_FAMILIES } from '../../src/data/schemas';
import { has, setLang } from '../../src/i18n';
import { DATA } from '../../src/sim/data';
import type { InsigniaGain } from '../../src/sim/insigniaPreview';
import { insigniaArt, insigniaGlyph } from '../../src/ui/icons';
import { FAMILIAS, GAIN_KEYS, Medalhao, PrateleiraInsignias, PreviaTres, sacolaDaSkill, type MedalItem } from '../../src/ui/insigniaKit';

/**
 * Base da tela de Insígnias (F10, ainda sem tela visível): o medalhão, a prateleira por família e a prévia em três
 * números. Tudo que é regra (cabe ou não, motivo, ganho) vem pronto do worker; aqui só se confere que a peça mostra.
 */
setLang('pt-BR');
afterEach(cleanup);

const gain = (single: number, clear: number, defense: number): InsigniaGain => ({ single, clear, defense });
const item = (o: Partial<MedalItem> & Pick<MedalItem, 'id' | 'family'>): MedalItem => ({ count: 1, reason: null, gain: null, swaps: null, ...o });

describe('sacolaDaSkill: junta as guardadas com as regras e as opções que o worker manda para a skill', () => {
  it('cada guardada leva a família e o motivo da regra, e o ganho e a troca da opção; sem opção, fica sem ganho', () => {
    // Arrange: a Vastidão não cabe; o Inverno cabe mas já está encaixado (o worker não manda opção dele)
    const view: Pick<SkillView, 'insigniaRules' | 'insigniaOptions'> = {
      insigniaRules: [
        { id: 'brutality', family: 'force', reason: null, need: null, params: {} },
        { id: 'wide', family: 'force', reason: 'ins.no.area', need: null, params: {} },
        { id: 'conv_fire', family: 'element', reason: null, need: null, params: {} },
        { id: 'conv_cold', family: 'element', reason: null, need: null, params: {} },
        { id: 'spark', family: 'trigger', reason: null, need: { kind: 'shock', chance: 0, warn: 'ins.needs.shock.none' }, params: {} },
      ],
      insigniaOptions: [
        { id: 'brutality', count: 2, gain: gain(0.12, 0.12, 0), index: 0, swaps: null, params: {}, preview: { dps: 10, life: 0, ehp: 0 } },
        { id: 'conv_fire', count: 1, gain: gain(0.05, 0.05, 0), index: 0, swaps: 'conv_cold', params: {}, preview: { dps: 4, life: 0, ehp: 0 } },
      ],
    };
    const owned = [{ id: 'brutality', count: 2 }, { id: 'wide', count: 1 }, { id: 'conv_fire', count: 1 }, { id: 'conv_cold', count: 1 }, { id: 'spark', count: 0 }, { id: 'fantasma', count: 3 }];

    // Act
    const list = sacolaDaSkill(view, owned);

    // Assert: a Fagulha (0 guardadas) e um id sem regra não entram
    expect(list).toEqual([
      { id: 'brutality', family: 'force', count: 2, reason: null, gain: gain(0.12, 0.12, 0), swaps: null },
      { id: 'wide', family: 'force', count: 1, reason: 'ins.no.area', gain: null, swaps: null },
      { id: 'conv_fire', family: 'element', count: 1, reason: null, gain: gain(0.05, 0.05, 0), swaps: 'conv_cold' },
      { id: 'conv_cold', family: 'element', count: 1, reason: null, gain: null, swaps: null },
    ]);
  });
});

describe('Medalhão de uma Insígnia', () => {
  it('a que cabe tem o ▲ e o ícone de cada número que sobe (à vista só na escolhida e no foco: CSS), e o nome diz o que sobe', () => {
    // Arrange
    render(<Medalhao item={item({ id: 'fuse', family: 'trigger', count: 2, gain: gain(0, 0.31, 0.02) })} />);

    // Act
    const b = screen.getByRole('button');

    // Assert
    expect(b.getAttribute('aria-label')).toBe('Insígnia do Estopim, guardadas: 2. Sobe: Limpeza, Defesa');
    expect(b.querySelectorAll('.sobe img')).toHaveLength(2);
    expect(b.querySelector('.qt')?.textContent).toBe('2');
    expect(b.classList.contains('fam-trigger')).toBe(true);
  });

  it('a que não cabe fica apagada, sem ▲, e o nome diz o motivo em palavras', () => {
    // Arrange
    render(<Medalhao item={item({ id: 'wide', family: 'force', reason: 'ins.no.area', gain: gain(0.2, 0.2, 0) })} />);

    // Act
    const b = screen.getByRole('button');

    // Assert
    expect(b.classList.contains('nao-cabe')).toBe(true);
    expect(b.getAttribute('aria-label')).toBe('Insígnia da Vastidão, guardadas: 1. só skills de área');
    expect(b.querySelector('.sobe')).toBeNull();
    expect(b.querySelector('.qt')).toBeNull();
  });

  it('ganho zero ou só de ruído não acende o ▲', () => {
    // Arrange
    render(<Medalhao item={item({ id: 'stun', family: 'force', gain: gain(0.0001, -0.0001, 0) })} />);

    // Assert
    expect(screen.getByRole('button').querySelector('.sobe')).toBeNull();
    expect(screen.getByRole('button').getAttribute('aria-label')).toBe('Insígnia do Impacto, guardadas: 1.');
  });

  it('uma Insígnia sem arte da F8 (id novo nos dados antes do medalhão) usa a provisória: o glifo', () => {
    // Arrange: as 17 de hoje já têm medalhão; um id sem PNG cai no glifo
    render(<Medalhao item={item({ id: 'fantasma', family: 'force' })} />);

    // Act
    const b = screen.getByRole('button');

    // Assert
    expect(b.classList.contains('provisoria')).toBe(true);
    expect(b.querySelector('img.arte')?.getAttribute('src')).toBe(insigniaGlyph('fantasma'));
  });

  it('um clique escolhe e dois cliques usam; a escolhida fica marcada', () => {
    // Arrange
    const onSelect = vi.fn(); const onUse = vi.fn();
    render(<Medalhao item={item({ id: 'haste', family: 'force' })} selected onSelect={onSelect} onUse={onUse} />);
    const b = screen.getByRole('button');

    // Act
    fireEvent.click(b);
    fireEvent.dblClick(b);

    // Assert
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onUse).toHaveBeenCalledTimes(1);
    expect(b.getAttribute('aria-pressed')).toBe('true');
  });
});

describe('Prateleira de medalhões por família', () => {
  it('mostra as três famílias na ordem, com o nome e o que cada uma faz; a vazia diz que não há nenhuma', () => {
    // Arrange
    const items = [item({ id: 'brutality', family: 'force' }), item({ id: 'conv_light', family: 'element' }), item({ id: 'execute', family: 'force' })];

    // Act
    render(<PrateleiraInsignias label="Insígnias na bolsa" items={items} />);

    // Assert
    const fams = screen.getAllByRole('group').filter((g) => g.classList.contains('ins-familia'));
    expect(fams.map((f) => f.getAttribute('aria-label'))).toEqual(['Força', 'Elemento', 'Gatilho']);
    expect(within(fams[0]!).getAllByRole('button').map((b) => b.getAttribute('data-ins'))).toEqual(['brutality', 'execute']);
    expect(within(fams[1]!).getAllByRole('button')).toHaveLength(1);
    expect(within(fams[2]!).queryAllByRole('button')).toHaveLength(0);
    expect(fams[2]!.textContent).toContain('Nenhuma guardada');
    expect(fams.every((f) => f.querySelector('h4')?.textContent && f.querySelector('.fam-diz')?.textContent)).toBe(true);
  });

  it('o clique e o duplo clique avisam com o id; a escolhida fica marcada', () => {
    // Arrange
    const onSelect = vi.fn(); const onUse = vi.fn();
    render(<PrateleiraInsignias label="x" items={[item({ id: 'chain', family: 'force' }), item({ id: 'spark', family: 'trigger' })]} selected="spark" onSelect={onSelect} onUse={onUse} />);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /Corrente/ }));
    fireEvent.dblClick(screen.getByRole('button', { name: /Fagulha/ }));

    // Assert
    expect(onSelect).toHaveBeenCalledWith('chain');
    expect(onUse).toHaveBeenCalledWith('spark');
    expect(screen.getByRole('button', { name: /Fagulha/ }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: /Corrente/ }).getAttribute('aria-pressed')).toBe('false');
  });
});

describe('Prévia em três números', () => {
  it('dano no alvo, limpeza e defesa com o sinal, o traço no zero e a barra só do que sobe', () => {
    // Act
    const { container } = render(<PreviaTres label="O que muda" gain={gain(0.12, 0, -0.05)} />);

    // Assert
    const rows = [...container.querySelectorAll('.ins-linha')];
    expect(rows.map((r) => [r.querySelector('.rot')?.textContent, r.querySelector('.v')?.textContent])).toEqual([
      ['Alvo único', '+12%'], ['Limpeza', '—'], ['Defesa', '-5%'],
    ]);
    expect(rows.map((r) => r.classList.contains('sobe') ? 'sobe' : r.classList.contains('desce') ? 'desce' : 'zero')).toEqual(['sobe', 'zero', 'desce']);
    expect(rows.map((r) => r.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow'))).toEqual(['24', '0', '0']);
    expect(screen.getByRole('group', { name: 'O que muda' })).toBeTruthy();
  });
});

describe('textos e arte provisória das Insígnias', () => {
  it('a ordem das famílias da tela é a dos dados, e toda chave montada em tempo de execução existe', () => {
    // Assert
    expect([...FAMILIAS]).toEqual([...INSIGNIA_FAMILIES]);
    const keys = [...FAMILIAS.flatMap((f) => [`ins.family.${f}`, `ins.familyDesc.${f}`]), ...GAIN_KEYS.map((k) => `ins.gain.${k}`), 'ins.rises', 'ins.familyEmpty', 'ins.legend'];
    expect(keys.filter((k) => !has(k))).toEqual([]);
  });

  it('toda Insígnia dos dados tem glifo provisório', () => {
    // Assert
    expect(DATA.insignias.insignias.filter((i) => !insigniaGlyph(i.id)).map((i) => i.id)).toEqual([]);
  });

  it('toda Insígnia dos dados tem o medalhão da F8 nos dois tamanhos (64 na prateleira e na carta, 32 na fileira dos ranks)', () => {
    // Assert
    expect(DATA.insignias.insignias.flatMap((i) => [64, 32].filter((px) => !insigniaArt(i.id, px as 32 | 64)).map((px) => `${i.id}-${px}`))).toEqual([]);
  });
});
