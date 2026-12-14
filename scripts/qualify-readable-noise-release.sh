#!/usr/bin/env bash
# Test the exact staged publication archive; reuse frozen evidence, no model calls.
set -euo pipefail
stage=${1:?absolute staged archive directory}
evidence=${2:?absolute evidence directory}
: "${CANDIDATE_SHA:?}" "${PACKAGE_VERSION:?}" "${ARCHIVE_SHA256:?}"
test "$(git rev-parse HEAD)" = "$CANDIDATE_SHA"
mkdir -p "$evidence"
python3 scripts/verify-release-archive.py "$stage" "$CANDIDATE_SHA" "$PACKAGE_VERSION" "$ARCHIVE_SHA256"
archive="$stage/hugr-lean-$PACKAGE_VERSION.tgz"
gh api "repos/$GITHUB_REPOSITORY/actions/artifacts/16461059418/zip" > "$evidence/retained-docker.zip"
printf '%s  %s\n' 28ce9ebac69b44a66dbd46b66b2bdc4fc83d0eabf7042e1d4043552c4f3ffde3 "$evidence/retained-docker.zip" | sha256sum --check
unzip -q "$evidence/retained-docker.zip" 'hybrid-real-docker/*.native.stdout' 'hybrid-real-docker/*.native.stderr' 'hybrid-real-docker/receipt.json' 'pack/hugr-lean-0.8.0.tgz' -d "$evidence/retained-docker"
node scripts/docker-replica-proof.mjs "$evidence/retained-docker" "$evidence/docker" "$archive"
node scripts/docker-replica-cancellation.mjs "$archive" "$evidence/retained-docker/hybrid-real-docker/docker-real-replicas-64.native.stdout" "$evidence/docker"
node scripts/turbo-grouped-proof.mjs "$evidence/turbo" "$archive"
python3 scripts/verify-release-archive.py "$stage" "$CANDIDATE_SHA" "$PACKAGE_VERSION" "$ARCHIVE_SHA256"
git diff --exit-code
