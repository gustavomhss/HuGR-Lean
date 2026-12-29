#!/bin/bash
set -euo pipefail
D="$RUNNER_TEMP/gh-native-bench-tools"
mkdir -p "$D"/{gh,rtk,tokenizer,installed,npm-cache}
fetch() {
  local url="$1" out="$2" hash="$3"
  curl --fail --silent --show-error --location --max-time 100 "$url" -o "$out"
  echo "$hash  $out" | sha256sum -c -
}
fetch 'https://registry.npmjs.org/hugr-lean/-/hugr-lean-0.16.3.tgz' "$D/lean.tgz" ecc7b122312ef6f65dd018c262f03cce1708a64addb5ecba62498c63cba6002f
fetch 'https://github.com/cli/cli/releases/download/v2.79.0/gh_2.79.0_linux_amd64.tar.gz' "$D/gh.tgz" e7af0c72a607c0528fda1989f7c8e3be85e67d321889002af0e2938ad9c8fb68
fetch 'https://github.com/rtk-ai/rtk/releases/download/v1.4.0/rtk-oss-x86_64-unknown-linux-musl.tar.gz' "$D/rtk.tgz" 73a40ba6c7a1c4d2dc92f59976dfb043203e52d714d20efc906297a254a7a838
fetch 'https://registry.npmjs.org/@dqbd/tiktoken/-/tiktoken-1.0.22.tgz' "$D/tok.tgz" 67ae64fbbe889ff19b74d4e95a16da403b24aee6a506b74a9b84908a5d6f15a1
tar -xzf "$D/gh.tgz" -C "$D/gh" --strip-components=1 gh_2.79.0_linux_amd64/bin/gh
tar -xzf "$D/rtk.tgz" -C "$D/rtk" rtk
tar -xzf "$D/tok.tgz" -C "$D/tokenizer" --strip-components=1
npm install --offline --ignore-scripts --no-audit --no-fund --no-package-lock --cache "$D/npm-cache" --prefix "$D/installed" "$D/lean.tgz"
command -v strace >/dev/null
test "$("$D/rtk/rtk" --version)" = 'rtk 1.4.0'
test "$("$D/gh/bin/gh" --version | head -1 | cut -d' ' -f3)" = '2.79.0'
test "$("$D/installed/node_modules/.bin/hugr-lean" --version)" = '0.16.3'
test "$(node -v)" = v24.24.0
