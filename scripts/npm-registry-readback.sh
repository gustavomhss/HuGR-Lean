#!/usr/bin/env bash
# Read only: verify the already published exact version against the retained tarball.
set -euo pipefail
test "$#" -eq 3
version=$1
digest=$2
archive=$3
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
[[ "$digest" =~ ^[0-9a-f]{64}$ ]]
script_dir=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
# npm may accept publication before exact-version metadata/tarball propagate.
# Retry reads only, with a fresh cache each time. Never repeat npm publish.
# The package index can lag behind npm's version endpoint. Consult the
# latter only on lookup failure. Both paths feed the same strict verifier.
read_metadata() {
  npm view "hugr-lean@$version" --json --registry=https://registry.npmjs.org \
      --prefer-online --fetch-retries=0 --fetch-timeout=20000 --cache "$work/cache-$attempt" > "$work/registry.json" ||
    curl --fail --silent --show-error --max-time 20 --max-filesize 4194304 \
      --proto '=https' "https://registry.npmjs.org/hugr-lean/$version" -o "$work/registry.json"
}
for attempt in {1..12}; do
  if read_metadata &&
    curl --fail --silent --show-error --max-time 20 --max-filesize 67108864 \
      --proto '=https' "https://registry.npmjs.org/hugr-lean/-/hugr-lean-$version.tgz" \
      -o "$work/downloaded.tgz"; then
    # A readable but wrong identity, digest or byte stream is a hard failure.
    # Do not retry validation failures or substitute a different version.
    python3 "$script_dir/verify-npm-readback.py" "$version" "$digest" "$archive" \
      "$work/downloaded.tgz" "$work/registry.json"
    exit 0
  fi
  if [[ "$attempt" -eq 12 ]]; then
    printf 'Exact-version registry readback unavailable after 12 read-only attempts.\n' >&2
    exit 1
  fi
  printf 'Registry readback is not yet available; read-only attempt %s/12.\n' "$attempt" >&2
  # An initial registry 404 can stay cached for five minutes. Space out
  # the same twelve reads to cover both propagation and that cache window.
  sleep 45
done
