#!/usr/bin/env bash
# Local DB checks without Supabase: applies a minimal auth/roles stub, the migrations and the seed to a
# throwaway Postgres 16, then runs the RPC + RLS checks. Usage: PGHOST=... PGPORT=... PGUSER=postgres tests/db/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
psql -q -c "drop database if exists bm_test" -c "create database bm_test"
P="psql -q -v ON_ERROR_STOP=1 -d bm_test"
$P -f tests/db/00_supabase_stub.sql
for f in supabase/migrations/*.sql supabase/seed.sql; do $P -f "$f"; done
psql -q -t -A -d bm_test -f tests/db/10_checks.sql
