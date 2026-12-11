# Marcar várias peças na bolsa: tela de verdade (F10, 2026-12-11)

Esqueleto aprovado: `docs/auditoria/2026-12-10-ui/prototipo-marcar/` (`f8bca25`). Decisões: `docs/DECISOES.md`.

Capturas de `tests/browser/marcar.test.tsx` (Chromium, CSS de verdade, comandos aplicados num Game):
- `marcar-1440.png`, `marcar-360.png`: modo ligado, "Todos os Comuns" e um Primoroso marcados, travada recusada.
- `marcar-1440-confirmar.png`, `marcar-360-confirmar.png`: a confirmação com a peça de risco e o motivo.
- `marcar-1440-vendido.png`, `marcar-360-vendido.png`: depois de "Vender só as outras", o Primoroso segue marcado.

axe 4.13 (`axe-marcar.cjs`, jogo de verdade em `?test=1`, 8 Primorosos do laboratório, 4 marcados, 1 travado
recusado): `axe.json`. 0 violações em 1440 e 360, com o modo ligado e com a confirmação aberta. O único "incompleto"
na parte nova é o rótulo "Marcar:" (fundo em degradê; contraste perto de 6:1).

Rodar: `node docs/auditoria/2026-12-11-f10/marcar/axe-marcar.cjs "<raiz>" <axe.min.js> <saida.json>`.
