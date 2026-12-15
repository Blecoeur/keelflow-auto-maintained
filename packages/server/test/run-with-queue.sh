#!/usr/bin/env bash
# Queue-mode variant of run-with-server.sh: starts the Keelflow worker AND the main
# server (both in MODE=queue, sharing QUEUE_NAME/REDIS_URL from the environment), waits
# until the API answers, runs a test command, then stops both processes.
# Usage: MODE is implied; set REDIS_URL/QUEUE_NAME/PORT in the environment, then
#        PORT=3100 bash test/run-with-queue.sh node test/some-test.mjs http://localhost:3100
set -u
cd "$(dirname "$0")/.."

PORT="${PORT:-3000}"
LOG="${SERVER_LOG:-server-test.log}"
WORKER_LOG="${WORKER_LOG:-worker-test.log}"
TIMEOUT="${SERVER_START_TIMEOUT:-900}"
WORKER_PID=""

# Start the server first and wait until it is up: with SQLite, the server and the
# worker both run migrations at boot and must not race on the database file.
node bin/run start > "$LOG" 2>&1 &
SERVER_PID=$!
trap 'kill $SERVER_PID $WORKER_PID 2>/dev/null; wait $SERVER_PID $WORKER_PID 2>/dev/null' EXIT

for ((i = 0; i < TIMEOUT; i += 2)); do
    if curl -fs "http://localhost:$PORT/api/v1/ping" > /dev/null 2>&1; then
        break
    fi
    if ! kill -0 $SERVER_PID 2>/dev/null; then
        echo "server exited during start-up:"
        tail -50 "$LOG"
        exit 1
    fi
    sleep 2
done
if ! curl -fs "http://localhost:$PORT/api/v1/ping" > /dev/null 2>&1; then
    echo "server did not answer within ${TIMEOUT}s:"
    tail -50 "$LOG"
    exit 1
fi

node bin/run worker > "$WORKER_LOG" 2>&1 &
WORKER_PID=$!

# Wait until the worker is up: its /healthz endpoint answers once the queues are set up
# (WORKER_PORT, falling back to PORT like the worker itself does).
WORKER_HEALTH_PORT="${WORKER_PORT:-$PORT}"
for ((i = 0; i < TIMEOUT; i += 2)); do
    if curl -fs "http://localhost:$WORKER_HEALTH_PORT/healthz" > /dev/null 2>&1; then
        break
    fi
    if ! kill -0 $WORKER_PID 2>/dev/null; then
        echo "worker exited during start-up:"
        tail -50 "$WORKER_LOG"
        exit 1
    fi
    sleep 2
done
if ! curl -fs "http://localhost:$WORKER_HEALTH_PORT/healthz" > /dev/null 2>&1; then
    echo "worker did not answer /healthz within ${TIMEOUT}s:"
    tail -50 "$WORKER_LOG"
    exit 1
fi

"$@"
status=$?
if [ $status -ne 0 ]; then
    echo "--- server log ---"
    tail -80 "$LOG"
    echo "--- worker log ---"
    tail -80 "$WORKER_LOG"
fi
exit $status
