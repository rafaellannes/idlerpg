/**
 * Trava de aba única (Web Locks): só uma aba simula, a outra mostra aviso.
 * Resolve `true` quando esta aba ganhou a trava (que fica presa até a aba fechar).
 */
export function acquireTabLock(name = 'ashbound-sim'): Promise<boolean> {
  const locks = (navigator as Navigator & { locks?: LockManager }).locks;
  if (!locks) return Promise.resolve(true); // Navegador sem Web Locks: segue sem trava.
  return new Promise((resolve) => {
    void locks.request(name, { ifAvailable: true }, (lock) => {
      if (!lock) {
        resolve(false);
        return undefined;
      }
      resolve(true);
      // Mantém a trava enquanto a aba existir.
      return new Promise<void>(() => undefined);
    });
  });
}
