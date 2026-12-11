#!/usr/bin/env node
// Hook PostToolUse (Bash/PowerShell): quando a saída de um comando é longa, guarda o texto inteiro num arquivo
// e devolve ao Claude só o começo e o fim, com o caminho do arquivo. Economia de tokens pedida pelo usuário
// (docs/DECISOES.md, 2026-12-11). Se algo der errado, não imprime nada e a saída original segue intacta.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const LIMITE = 8000;      // caracteres; abaixo disso a saída passa inteira
const COMECO = 40;        // linhas do começo mantidas
const FIM = 80;           // linhas do fim mantidas

let bruto = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => { bruto += c; });
process.stdin.on('end', () => {
  try {
    const entrada = JSON.parse(bruto);
    const resp = entrada.tool_response;
    if (!resp || typeof resp !== 'object' || typeof resp.stdout !== 'string') return;
    if (resp.stdout.length <= LIMITE) return;
    const linhas = resp.stdout.split('\n');
    if (linhas.length <= COMECO + FIM + 10) return;
    const pasta = join(entrada.cwd ?? process.cwd(), '.claude', 'saidas');
    mkdirSync(pasta, { recursive: true });
    const arquivo = join(pasta, `${Date.now()}-${(entrada.tool_use_id ?? 'saida').slice(-8)}.log`);
    writeFileSync(arquivo, resp.stdout + (resp.stderr ? `\n--- stderr ---\n${resp.stderr}` : ''));
    const omitidas = linhas.length - COMECO - FIM;
    const curto = [
      ...linhas.slice(0, COMECO),
      `… [${omitidas} linhas omitidas pelo hook de economia; saída completa em ${arquivo}] …`,
      ...linhas.slice(-FIM),
    ].join('\n');
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PostToolUse', updatedToolOutput: { ...resp, stdout: curto } },
    }));
  } catch {
    // Silêncio: a saída original fica como está.
  }
});
