#!/usr/bin/env bash
# Start the existing Kafka distribution and native producer in the same network namespace.
set -euo pipefail
: "${KAFKA_DIST:?Set KAFKA_DIST to the verified Apache Kafka 4.1.2 distribution}"
: "${KAFKA_MCP_BIN:?Set KAFKA_MCP_BIN to the verified kafka-mcp 0.2.8 executable}"
multihop_state=${MULTIHOP_STATE:-$(mktemp -d)}
multihop_helper=${MULTIHOP_BROKER_HELPER:-scripts/observed-output/kafka-broker.sh}
bash "$multihop_helper" "$KAFKA_DIST" "$multihop_state" &
multihop_broker_pid=$!
trap 'kill "$multihop_broker_pid" 2>/dev/null || true; wait "$multihop_broker_pid" 2>/dev/null || true' EXIT
for multihop_attempt in $(seq 1 120); do
  if [[ -f "$multihop_state/broker.log" ]] && rg -q 'Kafka Server started' "$multihop_state/broker.log"; then
    break
  fi
  if ! kill -0 "$multihop_broker_pid" 2>/dev/null; then
    cat "$multihop_state/broker.log"
    exit 1
  fi
  sleep 0.5
done
rg -q 'Kafka Server started' "$multihop_state/broker.log"
node scripts/observed-output/multihop-capture.mjs
printf 'Native broker evidence: %s\n' "$multihop_state"
