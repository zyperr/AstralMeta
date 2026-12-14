#!/usr/bin/env bash
# Sincroniza todos los datos del backend en el orden correcto.
# items va primero: promotion_materials tiene una FK hacia items.
# Uso: ./scripts/sync-all.sh [URL_BASE]   (por defecto http://localhost:3000)
set -uo pipefail

BASE_URL="${1:-${API_BASE_URL:-http://localhost:3000}}"
BASE_URL="${BASE_URL%/}"

# Orden importante: items -> characters -> light-cones -> relics
ENDPOINTS=(items characters light-cones relics)

echo "Esperando al backend en $BASE_URL ..."
for i in $(seq 1 30); do
  if curl -s -o /dev/null "$BASE_URL/"; then break; fi
  if [ "$i" -eq 30 ]; then
    echo "ERROR: el backend no responde en $BASE_URL. Levantalo con 'pnpm start:dev' en backend/." >&2
    exit 1
  fi
  sleep 1
done

for ep in "${ENDPOINTS[@]}"; do
  echo ""
  echo ">>> POST $BASE_URL/$ep/sync"
  # --max-time alto: la sincronización descarga mucha data
  code=$(curl -s -o /tmp/sync_"$ep".out -w "%{http_code}" --max-time 900 -X POST "$BASE_URL/$ep/sync")
  if [[ "$code" =~ ^2 ]]; then
    echo "OK ($code)"
  else
    echo "FALLÓ ($code). Respuesta:" >&2
    head -c 800 /tmp/sync_"$ep".out >&2; echo >&2
    echo "Se detiene: los pasos siguientes pueden depender de este." >&2
    exit 1
  fi
done

echo ""
echo "Sincronización completa."
