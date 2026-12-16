#!/usr/bin/env bash
set -e

mkdir -p db data_cache/lgd

# Initialize DB with all 57,502 MP LGD villages & verified seed data on first boot
if [ ! -f "${SQLITE_DB_PATH:-db/smartgram.db}" ]; then
  echo "First boot: syncing Madhya Pradesh LGD hierarchy & seeding verified data..."
  python3 scripts/sync_lgd_mp.py
  python3 scripts/seed_verified_data.py
fi

# Start Python FastAPI geospatial & govt pipeline microservice in background
uvicorn backend.main:app --host 127.0.0.1 --port 8000 &

# Start Next.js production server on PORT (default 3000)
exec npx next start -p "${PORT:-3000}" -H 0.0.0.0
