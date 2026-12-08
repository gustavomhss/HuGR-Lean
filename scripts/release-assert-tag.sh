#!/usr/bin/env bash
# Confirm the remote's lightweight or peeled annotated tag identifies the checked commit.
set -euo pipefail
tag=${1:?release tag required}
candidate=${2:?candidate SHA required}
[[ "$tag" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]
[[ "$candidate" =~ ^[a-f0-9]{40}$ ]]
ref="refs/tags/$tag"
records=$(git ls-remote --exit-code origin "$ref" "$ref^{}")
# Require one direct ref, at most one peeled ref, and no unexpected records.
actual=$(printf '%s\n' "$records" | awk -v ref="$ref" '
  $2 == ref && NF == 2 { direct=$1; n++; next }
  $2 == (ref "^{}") && NF == 2 { peeled=$1; p++; next }
  { invalid=1 }
  END { if (invalid || n != 1 || p > 1) exit 1; print p ? peeled : direct }
')
test "$actual" = "$candidate" || { echo "Release tag moved or does not identify the qualified commit." >&2; exit 1; }
