#!/bin/sh
# Apply pending database migrations, then start the API.
set -e
npx prisma migrate deploy
# Reference data (categories, skills) is idempotent; an optional bootstrap
# admin is created only if BOOTSTRAP_ADMIN_EMAIL/PASSWORD are set.
if [ "${RUN_SEED:-true}" = "true" ]; then
  node dist-scripts/prisma/seed.js
fi
exec "$@"
