import { signal } from '@preact/signals';

/**
 * Itens da bolsa que o jogador já viu (estado só da interface, não do jogo): o que chega depois do início da sessão
 * ganha a marca de "novo" até o mouse (ou o foco) passar por ele. `null` até a primeira foto do estado chegar.
 */
export const seenItems = signal<ReadonlySet<string> | null>(null);

/** Primeira foto do estado: tudo o que já está na bolsa conta como visto (senão a bolsa inteira nasceria "nova"). */
export function primeSeen(ids: readonly string[]): void {
  if (seenItems.value === null) seenItems.value = new Set(ids);
}

export function isFresh(id: string): boolean {
  const seen = seenItems.value;
  return seen !== null && !seen.has(id);
}

export function markSeen(id: string): void {
  const seen = seenItems.value;
  if (seen === null || seen.has(id)) return;
  seenItems.value = new Set([...seen, id]);
}

/** Para os testes: volta ao estado antes da primeira foto. */
export function resetSeen(): void {
  seenItems.value = null;
}
