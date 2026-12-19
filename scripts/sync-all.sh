#!/usr/bin/env bash
# Sincroniza todos los datos del backend en el orden correcto.
# items va primero: promotion_materials y exp_materials (progression) y las tablas de dominios/enemigos tienen una FK hacia items.
# domains va al final: depende solo de items y, si Dimbreath falla (502), el sync de los demás ya terminó.
# Uso: ./scripts/sync-all.sh [URL_BASE]   (por defecto http://localhost:3000)
#      SYNC_TIMEOUT=1800 ./scripts/sync-all.sh   (segundos máximos por paso, por defecto 900)
# Requiere ADMIN_API_KEY (los POST /<recurso>/sync del backend la exigen en el header x-api-key).
# Se toma del entorno o, si no está, del .env de la raíz del repo. Generala con: openssl rand -hex 32
#      ADMIN_API_KEY=<valor> ./scripts/sync-all.sh
set -uo pipefail

BASE_URL="${1:-${API_BASE_URL:-http://localhost:3000}}"
BASE_URL="${BASE_URL%/}"
TIMEOUT="${SYNC_TIMEOUT:-900}"

# Orden importante: items -> progression -> characters -> light-cones -> relics -> domains
ENDPOINTS=(items progression characters light-cones relics domains)

# API key de administración: del entorno o, si no está, del .env de la raíz (sin hacer source del archivo).
ENV_FILE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/.env"

# Imprime el valor de la última línea ADMIN_API_KEY= del .env, sin prefijo, comillas, \r ni espacios al final.
read_admin_key_from_env_file() {
  [ -f "$ENV_FILE" ] || return 0
  local line value
  line=$(grep -E '^[[:space:]]*(export[[:space:]]+)?ADMIN_API_KEY=' "$ENV_FILE" | tail -n 1) || return 0
  value=$(printf '%s' "$line" | sed -E 's/^[[:space:]]*(export[[:space:]]+)?ADMIN_API_KEY=//' | tr -d '\r')
  value="${value%"${value##*[![:space:]]}"}"
  if [[ "$value" =~ ^\"(.*)\"$ ]] || [[ "$value" =~ ^\'(.*)\'$ ]]; then
    value="${BASH_REMATCH[1]}"
  fi
  printf '%s' "$value"
}

ADMIN_API_KEY="${ADMIN_API_KEY:-}"
if [ -z "$ADMIN_API_KEY" ]; then
  ADMIN_API_KEY="$(read_admin_key_from_env_file)"
fi
if [ -z "$ADMIN_API_KEY" ]; then
  {
    echo "ERROR: falta ADMIN_API_KEY: los endpoints POST /<recurso>/sync del backend la exigen en el header x-api-key."
    echo "  Generala con: openssl rand -hex 32"
    echo "  Agregala como ADMIN_API_KEY=<valor> al .env de la raíz ($ENV_FILE) y reiniciá el backend para que la tome,"
    echo "  o exportala en el entorno: ADMIN_API_KEY=<valor> ./scripts/sync-all.sh"
  } >&2
  exit 1
fi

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
  code=$(curl -sS -o "$out" -w "%{http_code}" --max-time "$TIMEOUT" -X POST -H "x-api-key: $ADMIN_API_KEY" "$BASE_URL/$ep/sync" 2>"$err")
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
  elif [ "$code" = "401" ]; then
    echo "  La API key fue rechazada (401): la API key no coincide con ADMIN_API_KEY del backend, o el backend no tiene ADMIN_API_KEY configurada. Revisá el .env de la raíz y reiniciá el backend." >&2
    if [ -s "$out" ]; then echo "  Respuesta:" >&2; head -c 800 "$out" >&2; echo >&2; fi
  else
    echo "  El backend respondió HTTP $code:" >&2
    if [ -s "$out" ]; then head -c 800 "$out" >&2; echo >&2; else echo "  (respuesta vacía)" >&2; fi
  fi
  echo "Se detiene: los pasos siguientes pueden depender de este." >&2
  exit 1
done

echo ""
echo "Sincronización completa."
