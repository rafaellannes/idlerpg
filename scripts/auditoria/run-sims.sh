#!/usr/bin/env bash
# Rodadas do simulador da auditoria (scripts/auditoria/ttk.ts), as mesmas da 1ª auditoria (2026-12-10).
# Saída em <AUDIT_OUT>/sim-out e erros em <AUDIT_OUT>/logs/08-sim-errors.log (AUDIT_OUT padrão: docs/auditoria/<hoje>).
#   bash scripts/auditoria/run-sims.sh
cd "$(dirname "$0")/../.." || exit 1
OUT="${AUDIT_OUT:-docs/auditoria/$(date +%F)}"
export AUDIT_OUT="$OUT"
mkdir -p "$OUT/logs"
ERR="$OUT/logs/08-sim-errors.log"
run() { npx tsx scripts/auditoria/ttk.ts "$@" > /dev/null 2>>"$ERR" || echo "falhou: $*" >> "$ERR"; }
# Campanha inteira sem limite de zonas (como o scripts/balance.ts), 30 h: níveis 30/40/60, drenos e tempo para matar
for p in blood_whirl living_wall thunder_hammer; do run bot 30 1 inf "$p" & done
# Versão entregue (limite de zonas do flags.json), veterano, 3 h
for p in blood_whirl living_wall thunder_hammer; do run bot 3 1 2 "$p" & done
wait
# Jogador novo ativo (check-in a cada mapa) e ocioso (não clica), versão entregue, 3 sementes
for s in 1 2 3; do run ativo 2 "$s" 2 blood_whirl & run ocioso 3 "$s" 2 & done
wait
echo fim >> "$ERR"
