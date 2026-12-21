#!/usr/bin/env bash
# Builds a throwaway database from every migration, then runs the access rule
# suite on it. Connection comes from the usual PG* variables.
set -euo pipefail
cd "$(dirname "$0")/../.."

DB=coffee_rls_test
sql() { psql -X -q -v ON_ERROR_STOP=1 "$@"; }

sql -d postgres -c "drop database if exists $DB" -c "create database $DB"
sql -d "$DB" -f supabase/tests/supabase-stub.sql
for migration in supabase/migrations/*.sql; do
  echo "applying $(basename "$migration")"
  sql -d "$DB" --single-transaction -f "$migration" >/dev/null
done
sql -d "$DB" -f supabase/tests/rls.sql
