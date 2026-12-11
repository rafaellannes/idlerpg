/**
 * Auditoria: compara o pico (CPU 4×) deste checkout com um commit base, alternando os dois, e depois mede a memória
 * (perf-mem). Um comando, com a máquina livre (sem suíte de navegador nem simulação; GPU livre):
 *
 *   npx tsx scripts/auditoria/bench/ab.ts            # base 7014bd01, 3 rodadas, 12 min de memória (~20 min no total)
 *   npx tsx scripts/auditoria/bench/ab.ts <commit> <minutos de memória, 0 pula> <rodadas>
 *
 * A base roda numa worktree temporária (node_modules por junção), com o banco deste checkout, e é removida no fim.
 * A carga da CPU sai antes de cada rodada: com outra coisa rodando junto, o 1% pior não vale.
 * Saída em <AUDIT_OUT>/logs/ab-*.json e o resumo (mediana das rodadas) no fim.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, rmdirSync, symlinkSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { outDir } from '../out';

const BASE = process.argv[2] ?? '7014bd01';
const MEM_MIN = Number(process.argv[3] ?? 12);
const ROUNDS = Number(process.argv[4] ?? 3);
const ROOT = process.cwd();
const BASE_DIR = join(tmpdir(), 'oathbrand-bench-base');
const LINK = join(BASE_DIR, 'node_modules');
const TSX = join(ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs');
const VIEWS = ['1440x900', '360x780'] as const;
const OUT = resolve(outDir('logs'), '..');

async function cpuLoad(ms = 3000): Promise<number> {
  const sum = () => cpus().reduce((a, c) => { const t = c.times; return { idle: a.idle + t.idle, all: a.all + t.user + t.nice + t.sys + t.idle + t.irq }; }, { idle: 0, all: 0 });
  const a = sum();
  await new Promise((r) => setTimeout(r, ms));
  const b = sum();
  return Math.round(100 * (1 - (b.idle - a.idle) / (b.all - a.all)));
}

function removeBase(): void {
  if (!existsSync(BASE_DIR)) return;
  // A junção sai antes (rmdir só apaga o atalho): remover a worktree com ela dentro apagaria o node_modules de verdade.
  if (existsSync(LINK)) rmdirSync(LINK);
  execFileSync('git', ['worktree', 'remove', '--force', BASE_DIR], { stdio: 'inherit' });
}

function node(cwd: string, args: string[], env: Record<string, string>, quiet: boolean): void {
  const r = spawnSync(process.execPath, args, { cwd, env: { ...process.env, ...env }, stdio: quiet ? 'ignore' : 'inherit' });
  if (r.status !== 0) throw new Error(`falhou (${r.status}): ${args.join(' ')} em ${cwd}`);
}

const median = (v: number[]) => v.toSorted((a, b) => a - b)[Math.floor(v.length / 2)]!;

async function main(): Promise<void> {
  removeBase();
  execFileSync('git', ['worktree', 'add', '--detach', BASE_DIR, BASE], { stdio: 'inherit' });
  try {
    symlinkSync(join(ROOT, 'node_modules'), LINK, 'junction');
    for (const f of ['scripts/auditoria/bench/run.ts', 'scripts/auditoria/out.ts']) copyFileSync(join(ROOT, f), join(BASE_DIR, f));
    const sides = [['base', BASE_DIR], ['atual', ROOT]] as const;
    for (let r = 1; r <= ROUNDS; r++) {
      for (const view of VIEWS) {
        for (const [name, cwd] of sides) {
          console.log(`rodada ${r} ${view} ${name}: CPU em ${await cpuLoad()}% antes`);
          node(cwd, [TSX, 'scripts/auditoria/bench/run.ts'], { AUDIT_OUT: OUT, BENCH_CPU: '4', BENCH_SCENES: 'pico', BENCH_VIEW: view, BENCH_OUT: `ab-${name}-${view}-r${r}` }, true);
        }
      }
    }
    console.log(`\npico, CPU 4×, mediana de ${ROUNDS} (ms por quadro; meta do 1% pior: abaixo de 16,7)`);
    for (const view of VIEWS) {
      for (const [name] of sides) {
        const rows = Array.from({ length: ROUNDS }, (_, i) => (JSON.parse(readFileSync(join(OUT, 'logs', `ab-${name}-${view}-r${i + 1}.json`), 'utf8')) as { fpsMean: number; fps1pctLow: number; frameP95Ms: number }[])[0]!);
        console.log(`${view} ${name.padEnd(5)} média ${(1000 / median(rows.map((x) => x.fpsMean))).toFixed(1)}  1% pior ${(1000 / median(rows.map((x) => x.fps1pctLow))).toFixed(1)}  p95 ${median(rows.map((x) => x.frameP95Ms)).toFixed(1)}`);
      }
    }
  } finally {
    removeBase();
  }
  if (MEM_MIN > 0) {
    console.log(`\nmemória, ${MEM_MIN} min (CPU em ${await cpuLoad()}% antes)`);
    const build = spawnSync('npm run build', { shell: true, stdio: 'ignore' });
    if (build.status !== 0) throw new Error('npm run build falhou');
    node(ROOT, [TSX, 'scripts/auditoria/perf-mem.ts', String(MEM_MIN)], { AUDIT_OUT: OUT }, false);
  }
}
void main();
