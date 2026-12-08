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
# Exact version, fresh cache, public registry. No package install or lifecycle hooks.
npm view "hugr-lean@$version" --json --registry=https://registry.npmjs.org \
  --prefer-online --cache "$work/cache" > "$work/registry.json"
curl --fail --silent --show-error --max-time 120 --max-filesize 67108864 \
  --proto '=https' "https://registry.npmjs.org/hugr-lean/-/hugr-lean-$version.tgz" \
  -o "$work/downloaded.tgz"
python3 "$script_dir/verify-npm-readback.py" "$version" "$digest" "$archive" \
  "$work/downloaded.tgz" "$work/registry.json"
