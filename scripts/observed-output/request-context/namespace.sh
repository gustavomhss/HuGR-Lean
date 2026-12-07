#!/usr/bin/env bash
# Owned Linux network namespace; only loopback exists, then drop all root privileges.
set -euo pipefail
test "$#" -eq 8
boundary_uid=$1
boundary_gid=$2
boundary_node=$3
boundary_repo=$4
boundary_binary=$5
boundary_deps=$6
boundary_out=$7
boundary_sha=$8
test "$(id -u)" -eq 0
test "$boundary_uid" -gt 0
ip link set lo up
exec setpriv --reuid="$boundary_uid" --regid="$boundary_gid" --clear-groups --no-new-privs \
  --inh-caps=-all --ambient-caps=-all env -i PATH="$(dirname "$boundary_node"):/usr/bin:/bin" \
  "$boundary_node" "$boundary_repo/scripts/observed-output/request-context/native-host.mjs" \
  --expected-head "$boundary_sha" --opencode "$boundary_binary" --dependencies "$boundary_deps" \
  --plugin "$boundary_repo/scripts/observed-output/request-context/plugin.ts" --out "$boundary_out"
