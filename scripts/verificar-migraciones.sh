#!/usr/bin/env bash
# Verifica las migraciones de TypeORM contra una base VACÍA:
#   1. aplica todas las migraciones,
#   2. falla si las entidades tienen cambios sin migración (migration:generate --check),
#   3. revierte todas (prueba cada down()) y comprueba que no quede ninguna aplicada,
#   4. las vuelve a aplicar.
# Lo corre la CI (.github/workflows/ci.yml). En local, apuntalo a una base descartable:
#   docker exec astral_meta sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "CREATE DATABASE prueba_migraciones"'
#   DB_NAME=prueba_migraciones pnpm --filter backend migration:check
#   docker exec astral_meta sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "DROP DATABASE prueba_migraciones"'
# NUNCA lo corras contra la base de desarrollo: el paso 3 deja el esquema vacío.
set -euo pipefail

cd "$(dirname "$0")/../backend"

typeorm() { npx typeorm -d dist/database/data-source.js "$@"; }

echo "▶ Compilando el backend"
npx nest build

total=$(find dist/database/migrations -name '*.js' | wc -l)
echo "▶ Migraciones encontradas: $total"

# Protección: solo sobre una base sin migraciones aplicadas (el paso 3 la vacía).
if typeorm migration:show | grep -q '\[X\]'; then
  echo "✖ La base ${DB_NAME:+'$DB_NAME' }ya tiene migraciones aplicadas. Este script solo corre sobre una base vacía."
  exit 1
fi

echo "▶ 1/4 Aplicando todas las migraciones"
typeorm migration:run

echo "▶ 2/4 Buscando cambios en las entidades sin migración"
if ! typeorm migration:generate src/database/migrations/SinMigracion --check; then
  echo "✖ Las entidades no coinciden con las migraciones."
  echo "  Generá una: pnpm --filter backend migration:generate src/database/migrations/NombreCambio"
  exit 1
fi

echo "▶ 3/4 Revirtiendo las $total migraciones"
for _ in $(seq "$total"); do
  typeorm migration:revert
done
if typeorm migration:show | grep -q '\[X\]'; then
  echo "✖ Quedaron migraciones aplicadas después de revertir todas."
  exit 1
fi

echo "▶ 4/4 Aplicando de nuevo"
typeorm migration:run

echo "✔ Migraciones verificadas"
