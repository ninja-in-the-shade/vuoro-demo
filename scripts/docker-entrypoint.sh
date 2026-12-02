#!/bin/sh
set -e
cd "$(dirname "$0")/.."

npx prisma migrate deploy
npx tsx scripts/seed-if-empty.ts

exec npx next start -H 0.0.0.0 -p "${PORT:-3000}"