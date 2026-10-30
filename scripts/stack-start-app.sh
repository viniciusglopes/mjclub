#!/usr/bin/env bash
# Sobe o build de produção apontando para a stack local, na porta 3100. Só para teste.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
set -a; . "$ROOT/.env.stack"; set +a
exec "$ROOT/node_modules/.bin/next" start "$ROOT" -H 127.0.0.1 -p 3100
