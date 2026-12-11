import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DATA } from '../src/sim/data';

describe('dados de balanceamento', () => {
  it('carregam e passam pelo zod + integridade referencial', () => {
    expect(DATA.classes.classes.length).toBeGreaterThan(0);
    expect(DATA.zones.zones.length).toBe(5);
    expect(DATA.zones.circles.map((c) => c.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); // I–X (decisão do usuário em 2026-12-10)
  });

  it('todo slot tem base de item level 1 (não existe slot sem drop no início)', () => {
    for (const slot of Object.keys(DATA.items.slotWeights)) {
      expect(DATA.items.bases.some((b) => b.slot === slot && b.dl === 1 && !b.special)).toBe(true);
    }
  });

  it('movimento: sem bota a heroína anda quase como o monstro mais rápido do Ato; a melhor bota é que a faz passar', () => {
    // Arrange: famílias das zonas do Ato (a Cria da Ruptura é evento, fica de fora)
    const kinds = new Set(DATA.zones.zones.flatMap((z) => z.families));
    const fastest = Math.max(...DATA.monsters.kinds.filter((k) => kinds.has(k.id)).map((k) => k.speed));
    const bootsMax = Math.max(...DATA.affixes.affixes.filter((a) => a.stat === 'moveSpeedInc').flatMap((a) => a.tiers.at(-1)!));

    // Act
    const bases = DATA.classes.classes.map((c) => c.base.moveSpeed);

    // Assert
    for (const b of bases) {
      expect(b).toBeLessThanOrEqual(fastest * 1.2);
      expect(b * (1 + bootsMax / 100)).toBeGreaterThanOrEqual(fastest * 1.45);
    }
  });

  it('cada espaço tem um afixo de assinatura que só ele tem ou que pesa mais nele (docs/analise-sistemas.md, 2.3)', () => {
    // Arrange: assinatura de cada espaço
    const sig: Record<string, string> = {
      boots: 'moveSpeedInc', gloves: 'attackSpeedInc', shield: 'block', belt: 'potionHealInc',
      weapon: 'rankMain', amulet: 'rankAll', helm: 'rankArea',
    };

    // Act
    const weightIn = (stat: string, slot: string) => DATA.affixes.affixes.filter((a) => a.stat === stat && a.slots.includes(slot as never)).reduce((s, a) => s + a.weight, 0);

    // Assert
    for (const [slot, stat] of Object.entries(sig)) {
      const here = weightIn(stat, slot);
      const elsewhere = Math.max(0, ...Object.keys(DATA.items.slotWeights).filter((x) => x !== slot).map((x) => weightIn(stat, x)));
      expect(here, `${slot}: ${stat}`).toBeGreaterThan(elsewhere);
    }
  });

  it('todo stat que sai em afixo tem texto na interface', async () => {
    // Arrange
    const pt = (await import('../src/i18n/pt-BR.json')).default as Record<string, unknown>;

    // Act
    const missing = [...new Set(DATA.affixes.affixes.map((a) => a.stat))].filter((st) => !pt[`stat.${st}`]);

    // Assert
    expect(missing).toEqual([]);
  });

  it('todo stat que sai em afixo tem nome de Encantado (senão o item mostra a chave crua, achado da auditoria P2.4)', async () => {
    // Arrange
    const pt = (await import('../src/i18n/pt-BR.json')).default as Record<string, unknown>;

    // Act
    const missing = [...new Set(DATA.affixes.affixes.map((a) => a.stat))].filter((st) => !pt[`enchName.${st}`]);

    // Assert
    expect(missing).toEqual([]);
  });

  it('toda chave de texto montada nas telas da economia existe (automações, regras da lista, trocas, receitas, eventos)', async () => {
    // Arrange
    const pt = (await import('../src/i18n/pt-BR.json')).default as Record<string, unknown>;
    const { AUTOMATIONS, TASK_AUTOMATIONS } = await import('../src/sim/onboarding');
    const { RECIPES } = await import('../src/sim/crafting');

    // Act
    const keys = [
      ...AUTOMATIONS.flatMap((k) => [`settings.${k}`, `settings.lockedHint.${k}`, `onb.auto.${k}`]),
      ...TASK_AUTOMATIONS.map((k) => `onb.task.${k}`),
      ...['stock', 'insignias', 'shards', 'materials'].map((r) => `settings.shopList.${r}`),
      ...DATA.economy.trades.flatMap((x) => [`mat.${x.from}`, `mat.${x.to}`]),
      ...RECIPES.flatMap((r) => [`recipe.${r}`, `recipeDesc.${r}`]),
      ...(Object.keys(DATA.flags.events) as string[]).flatMap((id) => [`event.${id}`]),
      'event.merchant', 'chron.event.merchant',
      ...DATA.economy.gamble.rarities.map((r) => `rarity.${r.rarity}`),
      ...Object.keys(DATA.items.slotWeights).map((sl) => `slot.${sl}`),
      'toast.gamble', 'err.gambleLimit',
    ];

    // Assert
    expect(keys.filter((k) => typeof pt[k] !== 'string')).toEqual([]);
  });

  it('nenhum arquivo de dados tem chave repetida no mesmo objeto (o JSON fica com a última e o zod não vê; auditoria)', () => {
    // Arrange
    const files = readdirSync('src/data').filter((f) => f.endsWith('.json'));

    // Act
    const dups = files.flatMap((f) => duplicateKeys(readFileSync(join('src/data', f), 'utf8')).map((k) => `${f}: ${k}`));

    // Assert
    expect(dups).toEqual([]);
  });

  it('cada slot tem afixos suficientes para um Primoroso (5)', () => {
    for (const slot of Object.keys(DATA.items.slotWeights)) {
      const stats = new Set(DATA.affixes.affixes.filter((a) => a.slots.includes(slot as never)).map((a) => a.stat));
      expect(stats.size).toBeGreaterThanOrEqual(5);
    }
  });

  it('cada classe tem 3 skills por tipo de vaga (principal, área, buff, suprema), cada uma com forma ou mecânica própria', () => {
    for (const c of DATA.classes.classes) {
      for (const kind of c.slotKinds) expect(c.skills.filter((s) => s.kind === kind).length).toBe(3);
      expect(c.skills.length).toBe(12);
    }
  });

  it('todo talento, ramo, afixo de raro e stat de talento tem texto na interface', async () => {
    // Arrange
    const pt = (await import('../src/i18n/pt-BR.json')).default as Record<string, unknown>;
    const nodes = DATA.classes.classes.flatMap((c) => c.nodes);

    // Act
    const keys = [
      ...nodes.map((n) => `node.${n.id}`),
      ...new Set(nodes.map((n) => `tree.branch.${n.branch}`)),
      ...new Set(nodes.map((n) => `tree.theme.${n.branch}`)),
      ...nodes.flatMap((n) => Object.keys(n.mods).map((st) => `stat.${st}`)),
      ...DATA.monsters.rareMods.map((r) => `rmod.${r.id}`),
    ];

    // Assert
    expect(keys.filter((k) => !pt[k])).toEqual([]);
  });

  it('todo buff que a simulação pode criar tem nome no cartão da heroína (antes "buff.bloodfever" aparecia cru)', async () => {
    // Arrange: buffs de skill (forma "buff"), o Frenesi do marco da suprema, santuários e poções do cinto
    const pt = (await import('../src/i18n/pt-BR.json')).default as Record<string, unknown>;
    const { flaskBuff } = await import('../src/sim/combat');
    const { HERO_AILMENTS, ailBuff } = await import('../src/sim/heroAilments');
    const skills = DATA.classes.classes.flatMap((c) => c.skills).filter((s) => s.shape === 'buff').map((s) => s.id);

    // Act
    const keys = [...skills, 'frenzy', ...DATA.events.shrine.kinds.map((k) => `shrine_${k.id}`), ...DATA.potions.types.map((p) => flaskBuff(p.id)), 'momentum', ...HERO_AILMENTS.map(ailBuff)].map((id) => `buff.${id}`);

    // Assert
    expect(keys.filter((k) => !pt[k])).toEqual([]);
  });

  it('toda Insígnia tem nome e texto, e todo {número} do texto existe nos dados dela (com os do gatilho)', async () => {
    // Arrange
    const pt = (await import('../src/i18n/pt-BR.json')).default as Record<string, unknown>;
    const { insigniaParams } = await import('../src/sim/snapshot');

    const en = (await import('../src/i18n/en.json')).default as Record<string, unknown>;

    // Act: o pt-BR precisa ter tudo; o en é parcial (cai para o pt-BR), mas o que existe também não pode ter chave crua
    const bad = DATA.insignias.insignias.flatMap((ins) => {
      const desc = pt[`ins.${ins.id}.desc`];
      if (typeof pt[`ins.${ins.id}`] !== 'string' || typeof desc !== 'string') return [`${ins.id}: sem texto`];
      const keys = new Set(Object.keys(insigniaParams(ins.id)));
      return [desc, en[`ins.${ins.id}.desc`]].filter((d): d is string => typeof d === 'string')
        .flatMap((d) => [...d.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).filter((h) => !keys.has(h)).map((h) => `${ins.id}: {${h}}`));
    });

    // Assert
    expect(bad).toEqual([]);
  });

  it('todo gatilho de talento, Voto e sub-ramo tem texto, e todo {número} do texto existe nos dados (árvore da F11)', async () => {
    // Arrange
    const pt = (await import('../src/i18n/pt-BR.json')).default as Record<string, unknown>;
    const { triggerParams, vowParams } = await import('../src/sim/snapshot');
    const nodes = DATA.classes.classes.flatMap((c) => c.nodes);
    const holes = (text: unknown, keys: Set<string>, who: string): string[] => typeof text !== 'string' ? [`${who}: sem texto`]
      : [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).filter((h) => !keys.has(h)).map((h) => `${who}: {${h}}`);

    // Act
    const bad = [
      ...nodes.flatMap((n) => (n.triggers ?? []).flatMap((t) => holes(pt[`trig.${t.id}`], new Set(Object.keys(triggerParams(t))), t.id))),
      ...nodes.filter((n) => n.vow).flatMap((n) => holes(pt[`vow.${n.id}.desc`], new Set(Object.keys(vowParams(n.vow!))), n.id)),
      ...[...new Set(nodes.map((n) => `tree.sub.${n.sub}`))].filter((k) => !pt[k]),
    ];

    // Assert
    expect(bad).toEqual([]);
  });

  it('todo tipo, gatilho e descrição de poção tem texto na janela de comportamento', async () => {
    // Arrange
    const pt = (await import('../src/i18n/pt-BR.json')).default as Record<string, unknown>;

    // Act
    const keys = ['potion.none', ...DATA.potions.types.flatMap((p) => [`potion.${p.id}`, `potion.desc.${p.id}`]), ...DATA.potions.triggers.map((g) => `potion.trigger.${g.id}`)];

    // Assert
    expect(keys.filter((k) => !pt[k])).toEqual([]);
  });

  it('afixos de raro na ordem que a arena lê nos bits da bandeira (veloz 1, em chamas 2, blindado 4, frenético 8)', () => {
    // Act
    const ids = DATA.monsters.rareMods.map((r) => r.id);

    // Assert: reordenar ou acrescentar afixo exige atualizar src/render/arena.ts (sinais do raro) e caber em 8 bits
    expect(ids).toEqual(['swift', 'burning', 'armored', 'frenzied']);
  });
});

// Helpers

/** Chaves repetidas dentro de um mesmo objeto JSON (o JSON.parse esconde: fica com a última). */
function duplicateKeys(text: string): string[] {
  const out: string[] = [];
  const stack: (Set<string> | null)[] = [];
  let i = 0;
  const readString = (): string => {
    let v = '';
    i++;
    while (i < text.length && text[i] !== '"') {
      if (text[i] === '\\') i++;
      v += text[i];
      i++;
    }
    i++;
    return v;
  };
  while (i < text.length) {
    const ch = text[i]!;
    if (ch === '{') { stack.push(new Set()); i++; continue; }
    if (ch === '[') { stack.push(null); i++; continue; }
    if (ch === '}' || ch === ']') { stack.pop(); i++; continue; }
    if (ch === '"') {
      const str = readString();
      let j = i;
      while (j < text.length && /\s/.test(text[j]!)) j++;
      const keys = stack.at(-1);
      if (text[j] === ':' && keys) {
        if (keys.has(str)) out.push(str);
        keys.add(str);
      }
      continue;
    }
    i++;
  }
  return out;
}
