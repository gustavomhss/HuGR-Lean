#!/usr/bin/env bash
# Disposable W0 Kafka environment; no production capture or Lean activation.
set -euo pipefail
distribution=${1:?usage: kafka-broker.sh KAFKA_DISTRIBUTION EMPTY_STATE_DIRECTORY}
state=${2:?usage: kafka-broker.sh KAFKA_DISTRIBUTION EMPTY_STATE_DIRECTORY}
test -x "$distribution/bin/kafka-storage.sh"
mkdir -p "$state"
test ! -e "$state/server.properties"
state=$(cd "$state" && pwd)
cat > "$state/server.properties" <<EOF
process.roles=broker,controller
node.id=1
controller.quorum.bootstrap.servers=127.0.0.1:19093
listeners=PLAINTEXT://127.0.0.1:19092,CONTROLLER://127.0.0.1:19093
advertised.listeners=PLAINTEXT://127.0.0.1:19092,CONTROLLER://127.0.0.1:19093
inter.broker.listener.name=PLAINTEXT
controller.listener.names=CONTROLLER
listener.security.protocol.map=PLAINTEXT:PLAINTEXT,CONTROLLER:PLAINTEXT
log.dirs=$state/data
num.partitions=1
auto.create.topics.enable=false
offsets.topic.replication.factor=1
transaction.state.log.replication.factor=1
transaction.state.log.min.isr=1
group.initial.rebalance.delay.ms=0
EOF
"$distribution/bin/kafka-storage.sh" random-uuid > "$state/cluster-id.txt"
cluster_id=$(cat "$state/cluster-id.txt")
"$distribution/bin/kafka-storage.sh" format --standalone -t "$cluster_id" -c "$state/server.properties" > "$state/format.log" 2>&1
export KAFKA_HEAP_OPTS='-Xms256m -Xmx512m'
exec "$distribution/bin/kafka-server-start.sh" "$state/server.properties" > "$state/broker.log" 2>&1
