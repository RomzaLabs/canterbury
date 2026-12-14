#!/bin/sh
# Container entrypoint: restore the database if the volume is empty, then run
# the server under Litestream so every write is backed up.
set -eu

: "${DATABASE_PATH:?DATABASE_PATH is not set}"

if [ "${LITESTREAM_DISABLED:-}" = "true" ]; then
  echo "start: LITESTREAM_DISABLED=true, running without backups"
  exec node server.js
fi

: "${BUCKET_NAME:?BUCKET_NAME is not set. Run 'fly storage create' for this app}"
: "${AWS_ENDPOINT_URL_S3:?AWS_ENDPOINT_URL_S3 is not set. Run 'fly storage create' for this app}"

# A new volume has no database, so pull the latest backup before serving. The
# flags turn this into a no-op when the database is already here, or when
# nothing has been backed up yet (the very first deploy). Any other failure
# stops the boot: starting empty would back up an empty database over a good one.
litestream restore -if-db-not-exists -if-replica-exists "$DATABASE_PATH"

# Litestream runs the server as a child, forwards signals to it and ships the
# last changes when it exits. Migrations run inside the server as it starts.
exec litestream replicate -exec "node server.js"
