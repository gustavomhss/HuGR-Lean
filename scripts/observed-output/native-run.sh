#!/usr/bin/env bash
# Reproduce fresh disposable Kafka data and installed native MCP proof in one network namespace.
set -euo pipefail
: "${KAFKA_DIST:?Set the verified Kafka 4.1.2 distribution}"
: "${KAFKA_MCP_BIN:?Set the verified kafka-mcp 0.2.8 executable}"
: "${OBSERVED_NATIVE_ROOT:?Choose a new evidence directory}"
test ! -e "$OBSERVED_NATIVE_ROOT"
mkdir -p "$OBSERVED_NATIVE_ROOT"
observed_root=$(cd "$OBSERVED_NATIVE_ROOT" && pwd)
if [[ ${OBSERVED_TRANSPORT_ONLY:-0} != 1 ]]; then
  python3 scripts/observed-output/mcp-trace-test.py
  strace -o "$observed_root/ptrace-check.txt" /bin/true
fi
bash scripts/observed-output/kafka-broker.sh "$KAFKA_DIST" "$observed_root/broker" &
observed_broker_pid=$!
trap 'kill "$observed_broker_pid" 2>/dev/null || true; wait "$observed_broker_pid" 2>/dev/null || true' EXIT
for observed_attempt in $(seq 1 120); do
  if [[ -f "$observed_root/broker/broker.log" ]] && rg -q 'Kafka Server started' "$observed_root/broker/broker.log"; then break; fi
  if ! kill -0 "$observed_broker_pid" 2>/dev/null; then cat "$observed_root/broker/broker.log"; exit 1; fi
  sleep 0.5
done
rg -q 'Kafka Server started' "$observed_root/broker/broker.log"
export KAFKA_CONFIG="$PWD/fixtures/observed-output/kafka/setup/kafka-mcp.yaml"
export KAFKA_CAPTURE="$observed_root/kafka-capture"
HUGR_W0_SKIP_HOOK_BASELINE=1 node scripts/observed-output/kafka-capture.mjs "$KAFKA_MCP_BIN" "$KAFKA_CONFIG" "$KAFKA_CAPTURE" > "$observed_root/kafka-setup.json"
export MULTIHOP_CAPTURE="$observed_root/copy-capture"
MULTIHOP_OUTPUT="$MULTIHOP_CAPTURE" MULTIHOP_TOPIC_PREFIX=lean-w0-mh-native-proof node scripts/observed-output/multihop-capture.mjs > "$observed_root/copy-setup.json"
export HUGR_PROOF_TEMP="$observed_root"
export OBSERVED_PROOF_OUTPUT="$observed_root/proof"
node --import tsx scripts/observed-output/native-proof.mjs
