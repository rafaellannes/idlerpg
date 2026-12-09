import { describe, expect, it } from 'vitest';
import { buildReport } from '../../src/worker/report';
import { makeGame } from '../sim/helpers';

describe('buildReport', () => {
  it('should include what is needed to reproduce a bug', () => {
    const g = makeGame(1234);
    for (let i = 0; i < 50; i++) g.tick();
    g.apply({ type: 'setAutoMode', mode: 'repeat' });
    const r = JSON.parse(buildReport(g, ['erro x'], { testMode: false, userAgent: 'test' })) as Record<string, unknown>;
    expect(r.seed).toBe(1234);
    expect(r.tick).toBe(50);
    expect(r.errors).toEqual(['erro x']);
    const commands = r.commands as unknown[];
    expect(commands[0]).toMatchObject({ tick: 0, cmd: { type: 'createChar' } });
    expect(commands.at(-1)).toEqual({ tick: 50, cmd: { type: 'setAutoMode', mode: 'repeat' }, ok: true });
  });
});
