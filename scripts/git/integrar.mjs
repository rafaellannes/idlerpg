#!/usr/bin/env node
/**
 * Integra no master o branch de uma sessão (docs/FLUXO-GIT.md).
 *
 * Uso: node scripts/git/integrar.mjs <branch> [--navegador] [--simular]
 *
 * Confere que a pasta principal está no master sem mudanças pendentes, que o branch não tem nada sem commit e já está
 * em cima do master (se não estiver, pede o rebase), roda tipos, lint, testes unitários e build na worktree do branch
 * (e os de navegador com --navegador) e só então avança o master (fast-forward). Uma integração por vez: trava em
 * <git-common-dir>/integrar.lock. Com --simular, só confere o estado; não roda testes nem mexe no master.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { closeSync, existsSync, openSync, unlinkSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';

const args = process.argv.slice(2);
const branch = args.find((a) => !a.startsWith('--'));
const browser = args.includes('--navegador');
const dryRun = args.includes('--simular');

function fail(msg) {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

function git(cwd, ...a) {
  return execFileSync('git', ['-C', cwd, ...a], { encoding: 'utf8' }).trim();
}

function gitOk(cwd, ...a) {
  return spawnSync('git', ['-C', cwd, ...a], { stdio: 'ignore' }).status === 0;
}

/** Lista das worktrees: a primeira é a pasta principal. */
function worktrees(cwd) {
  const out = [];
  let cur = null;
  for (const line of git(cwd, 'worktree', 'list', '--porcelain').split(/\r?\n/)) {
    if (line.startsWith('worktree ')) {
      cur = { path: line.slice(9), branch: null };
      out.push(cur);
    } else if (line.startsWith('branch ') && cur) cur.branch = line.slice(7).replace('refs/heads/', '');
  }
  return out;
}

function pending(cwd) {
  // Sem trim no começo: a 1ª linha do --porcelain começa com espaço (" M arquivo").
  return execFileSync('git', ['-C', cwd, 'status', '--porcelain', '--untracked-files=no'], { encoding: 'utf8' }).trimEnd();
}

if (!branch) fail('uso: node scripts/git/integrar.mjs <branch> [--navegador] [--simular]');
if (branch === 'master') fail('o branch a integrar não pode ser o próprio master');

const here = process.cwd();
const all = worktrees(here);
const main = all[0];
if (!main) fail('não achei a pasta principal (git worktree list vazio)');
if (main.branch !== 'master') fail(`a pasta principal (${main.path}) está em "${main.branch ?? 'HEAD solto'}", não no master`);
const mainPending = pending(main.path);
if (mainPending) fail(`a pasta principal tem mudanças sem commit; a pasta principal só integra (docs/FLUXO-GIT.md):\n${mainPending}`);

const wt = all.find((w) => w.branch === branch);
if (!gitOk(here, 'rev-parse', '--verify', '--quiet', `refs/heads/${branch}`)) fail(`o branch ${branch} não existe`);
if (!wt) fail(`o branch ${branch} não está em nenhuma worktree; rode o integrar a partir de uma worktree com ele`);
const wtPending = pending(wt.path);
if (wtPending) fail(`a worktree de ${branch} tem mudanças sem commit:\n${wtPending}`);
const untracked = git(wt.path, 'ls-files', '--others', '--exclude-standard');
if (untracked) console.warn(`! arquivos novos fora do git em ${wt.path} (não entram na integração):\n${untracked}`);

const ahead = Number(git(here, 'rev-list', '--count', `master..${branch}`));
if (ahead === 0) fail(`${branch} não tem nada além do master`);
if (!gitOk(here, 'merge-base', '--is-ancestor', 'master', branch)) {
  fail(`o master andou desde que ${branch} começou. Na worktree (${wt.path}): git rebase master; resolva os conflitos ` +
    '(docs/FLUXO-GIT.md → "Conflitos comuns") e rode de novo');
}

console.log(`✓ estado: master limpo, ${branch} com ${ahead} commit(s) em cima do master (${wt.path})`);
if (dryRun) {
  console.log('(simulação: testes e avanço do master não rodaram)');
  process.exit(0);
}

const commonDir = git(here, 'rev-parse', '--git-common-dir');
const lock = join(isAbsolute(commonDir) ? commonDir : resolve(here, commonDir), 'integrar.lock');
let fd;
try {
  fd = openSync(lock, 'wx');
} catch {
  fail(`outra integração em andamento (${lock}); se nenhuma estiver rodando, apague o arquivo`);
}

const checks = ['npm run typecheck', 'npm run lint', 'npm test', 'npm run build'];
if (browser) checks.push('npm run test:browser');
let failed = null;
try {
  for (const cmd of checks) {
    console.log(`\n▶ ${cmd}  (${wt.path})`);
    const r = spawnSync(cmd, { cwd: wt.path, stdio: 'inherit', shell: true, env: { ...process.env, CI: 'true' } });
    if (r.status !== 0) {
      failed = cmd;
      break;
    }
  }
  if (!failed) {
    // O master pode ter andado enquanto os testes rodavam: o fast-forward recusa nesse caso.
    try {
      git(main.path, 'merge', '--ff-only', branch);
    } catch {
      failed = 'git merge --ff-only (o master andou durante os testes: git rebase master e rode de novo)';
    }
  }
} finally {
  closeSync(fd);
  if (existsSync(lock)) unlinkSync(lock);
}
if (failed) fail(`"${failed}" falhou em ${branch}; o master não mudou`);
console.log(`\n✓ master agora em ${git(main.path, 'rev-parse', '--short', 'HEAD')} com ${branch}.`);
console.log(`  Para limpar: git worktree remove "${wt.path}" ; git branch -d ${branch} (ou arquive a sessão no app).`);
console.log('  As outras sessões em andamento rodam "git rebase master" no próximo passo.');
