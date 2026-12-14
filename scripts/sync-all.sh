#!/usr/bin/env bash
# Sincroniza todos los datos del backend en el orden correcto.
# items va primero: promotion_materials tiene una FK hacia items.
# Uso: ./scripts/sync-all.sh [URL_BASE]   (por defecto http://localhost:3000)
#      SYNC_TIMEOUT=1800 ./scripts/sync-all.sh   (segundos máximos por paso, por defecto 900)
set -uo pipefail

BASE_URL="${1:-${API_BASE_URL:-http://localhost:3000}}"
BASE_URL="${BASE_URL%/}"
TIMEOUT="${SYNC_TIMEOUT:-900}"

# Orden importante: items -> characters -> light-cones -> relics
ENDPOINTS=(items characters light-cones relics)

OUT_DIR="$(mktemp -d)"
trap 'rm -rf "$OUT_DIR"' EXIT

backend_up() { curl -s -o /dev/null --max-time 5 "$BASE_URL/"; }

# Explica los códigos de salida de curl más comunes cuando no hubo respuesta HTTP.
explain_curl() {
  case "$1" in
    7)  echo "No se pudo conectar: el backend no está escuchando en $BASE_URL." ;;
    28) echo "Se superó el tiempo máximo de ${TIMEOUT}s. Probá con SYNC_TIMEOUT más alto." ;;
    52) echo "El backend cerró la conexión sin responder (probablemente se cayó o se reinició)." ;;
    56) echo "Se cortó la conexión mientras se recibía la respuesta (el backend se cayó o se reinició)." ;;
    *)  echo "curl terminó con código $1 (ver 'man curl', sección EXIT CODES)." ;;
  esac
}

echo "Esperando al backend en $BASE_URL ..."
for i in $(seq 1 30); do
  if backend_up; then break; fi
  if [ "$i" -eq 30 ]; then
    echo "ERROR: el backend no responde en $BASE_URL. Levantalo con 'pnpm dev:backend'." >&2
    exit 1
  fi
  sleep 1
done

for ep in "${ENDPOINTS[@]}"; do
  out="$OUT_DIR/$ep.out"
  err="$OUT_DIR/$ep.err"
  echo ""
  echo ">>> POST $BASE_URL/$ep/sync"
  start=$SECONDS
  code=$(curl -sS -o "$out" -w "%{http_code}" --max-time "$TIMEOUT" -X POST "$BASE_URL/$ep/sync" 2>"$err")
  curl_exit=$?
  elapsed=$((SECONDS - start))

  if [ "$curl_exit" -eq 0 ] && [[ "$code" =~ ^2 ]]; then
    echo "OK ($code) en ${elapsed}s"
    continue
  fi

  echo "FALLÓ en ${elapsed}s." >&2
  if [ "$curl_exit" -ne 0 ]; then
    # No hubo respuesta HTTP: el problema es la conexión, no la respuesta del backend.
    echo "  $(explain_curl "$curl_exit")" >&2
    [ -s "$err" ] && echo "  curl: $(cat "$err")" >&2
    if backend_up; then
      echo "  El backend responde ahora: puede haberse reiniciado durante el paso." >&2
    else
      echo "  El backend ya no responde: se cayó durante el paso." >&2
    fi
    echo "  Revisá la terminal del backend para ver el error que lo detuvo." >&2
  else
    echo "  El backend respondió HTTP $code:" >&2
    if [ -s "$out" ]; then head -c 800 "$out" >&2; echo >&2; else echo "  (respuesta vacía)" >&2; fi
  fi
  echo "Se detiene: los pasos siguientes pueden depender de este." >&2
  exit 1
done

echo ""
echo "Sincronización completa."
