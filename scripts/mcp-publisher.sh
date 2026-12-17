#!/usr/bin/env bash
# Install only the pinned Linux publisher into a disposable Actions runner.
set -euo pipefail
cd "${RUNNER_TEMP:?}"
curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' \
  --retry 2 --max-time 90 -o publisher.tar.gz \
  https://github.com/modelcontextprotocol/registry/releases/download/v1.8.34/mcp-publisher_linux_amd64.tar.gz
echo "30151c42b54148b753b35822aad96b3c408455adbd253a88a41acf94b00a8692  publisher.tar.gz" | sha256sum -c -
tar -xzf publisher.tar.gz mcp-publisher
