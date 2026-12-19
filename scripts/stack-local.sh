#!/usr/bin/env bash
#
# Stack local do painel: Postgres + GoTrue (Supabase Auth) + PostgREST + Storage em
# containers próprios, mais um proxy que imita o gateway do Supabase. Nunca fala
# com projeto Supabase real. As chaves são geradas aqui, só valem aqui e ficam em
# .env.stack (ignorado pelo git).
#
#   bash scripts/stack-local.sh up     sobe tudo e aplica as migrations
#   bash scripts/stack-local.sh test   só Postgres: migrations + supabase/tests
#   bash scripts/stack-local.sh down   remove SÓ os containers mjclub-f2-*
#
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT/.env.stack"
PID_FILE="$ROOT/.next-stack-proxy.pid"
NET=mjclub-f2-net
PG=mjclub-f2-pg REST=mjclub-f2-rest AUTH=mjclub-f2-auth STORAGE=mjclub-f2-storage
PG_PORT=55491 PROXY_PORT=55492 REST_PORT=55493 AUTH_PORT=55494 STORAGE_PORT=55495

psql_in() { local db=$1; shift; docker exec -i "$PG" psql -U postgres -d "$db" -v ON_ERROR_STOP=1 -q --no-psqlrc "$@"; }

start_pg() {
  docker network inspect "$NET" >/dev/null 2>&1 || docker network create "$NET" >/dev/null
  docker run -d --name "$PG" --network "$NET" -p "127.0.0.1:$PG_PORT:5432" \
    -e POSTGRES_HOST_AUTH_METHOD=trust --memory=512m \
    postgres:16-alpine -c shared_buffers=64MB -c max_connections=60 >/dev/null
  for _ in $(seq 1 40); do
    docker exec "$PG" pg_isready -U postgres -q && psql_in postgres -c "select 1" >/dev/null 2>&1 && return 0
    sleep 1
  done
  echo "Postgres não subiu." >&2; exit 1
}

apply_migrations() { # $1 = banco
  for f in "$ROOT"/supabase/migrations/*.sql; do
    echo "   $(basename "$f")"
    psql_in "$1" < "$f"
  done
}

cmd_test() {
  docker inspect "$PG" >/dev/null 2>&1 || start_pg
  psql_in postgres -c "drop database if exists mjclub_test" -c "create database mjclub_test"
  psql_in postgres -c "do \$\$ begin
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute 'drop owned by anon, authenticated cascade';
      execute 'drop role anon'; execute 'drop role authenticated';
    end if; end \$\$" 2>/dev/null || true
  echo "→ migrations"
  psql_in mjclub_test < "$ROOT/supabase/tests/00_supabase_stub.sql"
  apply_migrations mjclub_test
  echo "   seeds/demo_users.sql"
  psql_in mjclub_test < "$ROOT/supabase/seeds/demo_users.sql"
  echo "→ verificações"
  for f in 01_helpers 02_constraints 03_rls 04_f2_rls 05_custos_rls; do
    echo "--- $f"
    psql_in mjclub_test < "$ROOT/supabase/tests/$f.sql" 2>&1 | sed -E 's/^psql:[^ ]+ NOTICE: *//; s/^NOTICE: *//; s/^psql:[^ ]+ ERROR: */ERRO: /'
    [ "${PIPESTATUS[0]}" -eq 0 ] || { echo "FALHOU em $f" >&2; exit 1; }
  done
  echo; echo "Schema, constraints e RLS validados (Postgres em container)."
}

jwt() { # $1 = role
  ROLE="$1" SECRET="$JWT_SECRET" node -e '
    const c = require("node:crypto");
    const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const h = b({ alg: "HS256", typ: "JWT" });
    const p = b({ role: process.env.ROLE, iss: "supabase", exp: Math.floor(Date.now() / 1e3) + 86400 * 30 });
    const s = c.createHmac("sha256", process.env.SECRET).update(h + "." + p).digest("base64url");
    process.stdout.write(h + "." + p + "." + s);'
}

wait_http() { # $1 = url, $2 = nome
  for _ in $(seq 1 60); do
    curl -s -o /dev/null -m 2 "$1" && return 0
    sleep 1
  done
  echo "$2 não respondeu; últimas linhas:" >&2
  docker logs --tail 20 "$3" >&2 || true
  exit 1
}

cmd_up() {
  JWT_SECRET=$(openssl rand -hex 32)
  ANON_KEY=$(jwt anon); SERVICE_KEY=$(jwt service_role)
  start_pg

  psql_in postgres <<'SQL'
create database mjclub;
SQL
  psql_in mjclub <<'SQL'
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create role authenticator login noinherit;
grant anon, authenticated, service_role to authenticator;
create role supabase_auth_admin login superuser;
create role supabase_storage_admin login superuser;
alter role supabase_storage_admin set search_path = storage, public, extensions;
create schema auth authorization supabase_auth_admin;
create schema extensions;
create extension pgcrypto;
grant usage on schema public to anon, authenticated, service_role;
grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema extensions to anon, authenticated, service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
SQL

  echo "→ auth"
  docker run -d --name "$AUTH" --network "$NET" -p "127.0.0.1:$AUTH_PORT:9999" --memory=128m \
    -e GOTRUE_API_HOST=0.0.0.0 -e PORT=9999 -e API_EXTERNAL_URL="http://localhost:$PROXY_PORT/auth/v1" \
    -e GOTRUE_DB_DRIVER=postgres -e "GOTRUE_DB_DATABASE_URL=postgres://supabase_auth_admin@$PG:5432/mjclub?search_path=auth&sslmode=disable" \
    -e GOTRUE_SITE_URL=http://localhost:3100 -e GOTRUE_JWT_SECRET="$JWT_SECRET" -e GOTRUE_JWT_AUD=authenticated \
    -e GOTRUE_JWT_ADMIN_ROLES=service_role -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated -e GOTRUE_JWT_EXP=3600 \
    -e GOTRUE_DISABLE_SIGNUP=true -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true -e GOTRUE_MAILER_AUTOCONFIRM=true \
    -e GOTRUE_RATE_LIMIT_HEADER=X-Stack-Rl \
    supabase/gotrue:v2.158.1 >/dev/null
  wait_http "http://127.0.0.1:$AUTH_PORT/health" auth "$AUTH"

  echo "→ postgrest"
  docker run -d --name "$REST" --network "$NET" -p "127.0.0.1:$REST_PORT:3000" --memory=128m \
    -e "PGRST_DB_URI=postgres://authenticator@$PG:5432/mjclub" -e PGRST_DB_SCHEMAS=public \
    -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET="$JWT_SECRET" -e PGRST_DB_POOL=4 \
    postgrest/postgrest:v12.2.12 >/dev/null
  wait_http "http://127.0.0.1:$REST_PORT/" postgrest "$REST"

  echo "→ storage"
  docker run -d --name "$STORAGE" --network "$NET" -p "127.0.0.1:$STORAGE_PORT:5000" --memory=256m \
    -e ANON_KEY="$ANON_KEY" -e SERVICE_KEY="$SERVICE_KEY" -e AUTH_JWT_SECRET="$JWT_SECRET" -e PGRST_JWT_SECRET="$JWT_SECRET" \
    -e "DATABASE_URL=postgres://supabase_storage_admin@$PG:5432/mjclub" -e "POSTGREST_URL=http://$REST:3000" \
    -e TENANT_ID=stub -e REGION=local -e GLOBAL_S3_BUCKET=stub -e STORAGE_BACKEND=file \
    -e FILE_STORAGE_BACKEND_PATH=/tmp/storage -e FILE_SIZE_LIMIT=5242880 -e DB_INSTALL_ROLES=false -e DATABASE_SEARCH_PATH=storage,public,extensions \
    supabase/storage-api:v1.11.13 >/dev/null
  wait_http "http://127.0.0.1:$STORAGE_PORT/status" storage "$STORAGE"
  for _ in $(seq 1 60); do
    [ "$(psql_in mjclub -tAc "select to_regclass('storage.objects') is not null")" = t ] && break
    sleep 1
  done

  # Como no Supabase. Sem USAGE o Postgres responde "relation does not exist" e
  # qualquer upload dá 500, o que pareceria recusa da policy.
  psql_in mjclub <<'SQL'
grant usage on schema storage to anon, authenticated, service_role;
grant all on all tables in schema storage to anon, authenticated, service_role;
SQL

  echo "→ migrations"
  apply_migrations mjclub
  psql_in mjclub -c "notify pgrst, 'reload schema'"

  PROXY_PORT=$PROXY_PORT REST_PORT=$REST_PORT AUTH_PORT=$AUTH_PORT STORAGE_PORT=$STORAGE_PORT \
    nohup node "$ROOT/scripts/stack-proxy.mjs" >/dev/null 2>&1 &
  echo $! > "$PID_FILE"
  wait_http "http://127.0.0.1:$PROXY_PORT/auth/v1/health" proxy "$AUTH"

  umask 077
  cat > "$ENV_FILE" <<ENV
SUPABASE_URL=http://127.0.0.1:$PROXY_PORT
SUPABASE_ANON_KEY=$ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=$SERVICE_KEY
POC_SESSION_SECRET=$(openssl rand -hex 24)
MJCLUB_ADMIN_USER=stack
MJCLUB_ADMIN_PASSWORD=$(openssl rand -hex 12)
ENV
  echo "Stack no ar. Variáveis em .env.stack"
}

cmd_down() {
  if [ -f "$PID_FILE" ]; then kill "$(cat "$PID_FILE")" 2>/dev/null || true; rm -f "$PID_FILE"; fi
  docker rm -f "$STORAGE" "$REST" "$AUTH" "$PG" 2>/dev/null || true
  docker network rm "$NET" 2>/dev/null || true
  rm -f "$ENV_FILE"
}

case "${1:-}" in
  up) cmd_up ;;
  test) cmd_test ;;
  down) cmd_down ;;
  *) echo "uso: $0 up|test|down" >&2; exit 1 ;;
esac
