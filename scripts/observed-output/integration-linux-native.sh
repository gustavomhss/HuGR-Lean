#!/usr/bin/env bash
# Existing Linux installed-delivery gates, plus the merged curl collector boundary.
set -euo pipefail
: "${INSTALLED_LEAN:?Set the installed exact candidate CLI}"
: "${INTEGRATION_EVIDENCE:?Choose the qualification evidence directory}"
: "${RUNNER_TEMP:?Choose the runner temporary directory}"
python3 scripts/docker-ps-native-smoke.py "$INSTALLED_LEAN" --output "$INTEGRATION_EVIDENCE/docker-installed"
python3 scripts/curl-terminal-sigkill-smoke.py "$(command -v node)" "$(realpath "$INSTALLED_LEAN")" > "$INTEGRATION_EVIDENCE/curl-terminal.json"
for version in 1.3.14 1.4.5; do
  bun_prefix="$RUNNER_TEMP/lean-bun-$version"
  npm install --prefix "$bun_prefix" --ignore-scripts --no-audit --no-fund --save-exact "@oven/bun-linux-x64@$version"
  node scripts/bun-session-smoke.mjs "$INSTALLED_LEAN" "$bun_prefix/node_modules/@oven/bun-linux-x64/bin/bun"
  python3 scripts/bun-terminal-smoke.py "$INSTALLED_LEAN" "$bun_prefix/node_modules/@oven/bun-linux-x64/bin/bun"
  python3 scripts/bun-terminal-smoke.py --require-filter "$INSTALLED_LEAN" "$bun_prefix/node_modules/@oven/bun-linux-x64/bin/bun"
  python3 scripts/bun-terminal-smoke.py --require-filter --shell zsh "$INSTALLED_LEAN" "$bun_prefix/node_modules/@oven/bun-linux-x64/bin/bun"
done
# Keep the official distribution npm for study/dependency proof and provisioning;
# the retained terminal controls require these two independently installed versions.
npm_root=$(mktemp -d "${RUNNER_TEMP}/lean-npm.XXXXXX")
for version in 10.9.2 11.21.3; do
  npm install --prefix "$npm_root/$version" --ignore-scripts --no-audit --no-fund --save-exact "npm@$version"
  test "$("$npm_root/$version/node_modules/.bin/npm" --version)" = "$version"
done
npm_legacy="$npm_root/10.9.2/node_modules/.bin/npm"
npm_current="$npm_root/11.21.3/node_modules/.bin/npm"
eslint_root=$(mktemp -d "${RUNNER_TEMP}/lean-eslint.XXXXXX")
npm install --prefix "$eslint_root/pnpm" --ignore-scripts --no-audit --no-fund --save-exact pnpm@10.34.9
npm install --prefix "$eslint_root/yarn" --ignore-scripts --no-audit --no-fund --save-exact yarn@1.22.22 @yarnpkg/cli-dist@4.19.0
python3 scripts/eslint-terminal-smoke.py "$INSTALLED_LEAN" \
  "bun=$RUNNER_TEMP/lean-bun-1.3.14/node_modules/@oven/bun-linux-x64/bin/bun" \
  "npm=$npm_legacy" "pnpm=$eslint_root/pnpm/node_modules/.bin/pnpm" \
  "yarn-classic=$eslint_root/yarn/node_modules/yarn/bin/yarn.js" \
  "yarn-modern=$eslint_root/yarn/node_modules/@yarnpkg/cli-dist/bin/yarn.js"
compiler_root=$(mktemp -d "${RUNNER_TEMP}/lean-compilers.XXXXXX")
npm install --prefix "$compiler_root/classic" --ignore-scripts --no-audit --no-fund --save-exact typescript@5.9.3
npm install --prefix "$compiler_root/native" --ignore-scripts --no-audit --no-fund --save-exact typescript@7.0.2 @typescript/native-preview@7.0.0-dev.20260707.2
python3 scripts/typescript-terminal-smoke.py "$INSTALLED_LEAN" "$compiler_root/native/node_modules/.bin" "$compiler_root/classic/node_modules/.bin"
for version in 1.3.14 1.4.5; do
  python3 scripts/bun-run-terminal-smoke.py "$INSTALLED_LEAN" "$RUNNER_TEMP/lean-bun-$version/node_modules/@oven/bun-linux-x64/bin/bun" "$compiler_root/native/node_modules/.bin"
done
for npm_bin in "$npm_legacy" "$npm_current"; do
  python3 scripts/npm-run-terminal-smoke.py "$INSTALLED_LEAN" "$npm_bin" "$RUNNER_TEMP/lean-bun-1.3.14/node_modules/@oven/bun-linux-x64/bin/bun" "$compiler_root/native/node_modules/.bin"
done
for version in 10.34.9 11.29.0 12.26.0; do
  pnpm_root="$RUNNER_TEMP/lean-pnpm-$version"
  pnpm_package=pnpm
  pnpm_entry=.bin/pnpm
  if [[ "$version" == 12.* ]]; then
    pnpm_package=@pnpm/exe.linux-x64
    pnpm_entry="$pnpm_package/pnpm"
  fi
  npm install --prefix "$pnpm_root" --ignore-scripts --no-audit --no-fund --save-exact "$pnpm_package@$version"
  pnpm_bin="$pnpm_root/node_modules/$pnpm_entry"
  test "$("$pnpm_bin" --version)" = "$version"
  python3 scripts/pnpm-run-terminal-smoke.py "$INSTALLED_LEAN" "$pnpm_bin" "$RUNNER_TEMP/lean-bun-1.3.14/node_modules/@oven/bun-linux-x64/bin/bun" "$compiler_root/native/node_modules/.bin"
done
yarn_root=$(mktemp -d "${RUNNER_TEMP}/lean-yarn.XXXXXX")
npm install --prefix "$yarn_root/classic" --ignore-scripts --no-audit --no-fund --save-exact yarn@1.22.22
npm install --prefix "$yarn_root/modern" --ignore-scripts --no-audit --no-fund --save-exact @yarnpkg/cli-dist@4.19.0
npm install --prefix "$yarn_root/corepack" --ignore-scripts --no-audit --no-fund --save-exact corepack@0.33.0
yarn_bun="$RUNNER_TEMP/lean-bun-1.3.14/node_modules/@oven/bun-linux-x64/bin/bun"
native_compilers="$compiler_root/native/node_modules/.bin"
python3 scripts/yarn-run-terminal-smoke.py "$INSTALLED_LEAN" "$yarn_root/classic/node_modules/.bin/yarn" "$yarn_bun" "$native_compilers" 1.22.22 classic
python3 scripts/yarn-run-terminal-smoke.py "$INSTALLED_LEAN" "$yarn_root/modern/node_modules/.bin/yarn" "$yarn_bun" "$native_compilers" 4.19.0 node-modules
export COREPACK_HOME="$yarn_root/corepack-cache"
"$yarn_root/corepack/node_modules/.bin/corepack" install --global yarn@1.22.22 yarn@4.19.0
corepack_yarn="$yarn_root/corepack/node_modules/corepack/dist/yarn.js"
python3 scripts/yarn-run-terminal-smoke.py "$INSTALLED_LEAN" "$corepack_yarn" "$yarn_bun" "$native_compilers" 1.22.22 classic
python3 scripts/yarn-run-terminal-smoke.py "$INSTALLED_LEAN" "$corepack_yarn" "$yarn_bun" "$native_compilers" 4.19.0 pnp
python3 scripts/vite-vitest-scripts-smoke.py "$INSTALLED_LEAN" \
  "bun=$yarn_bun" "npm=$npm_current" \
  "pnpm-legacy=$RUNNER_TEMP/lean-pnpm-10.34.9/node_modules/.bin/pnpm" \
  "pnpm-current=$RUNNER_TEMP/lean-pnpm-11.29.0/node_modules/.bin/pnpm" "pnpm-modern=$pnpm_bin" \
  "yarn-classic=$yarn_root/classic/node_modules/.bin/yarn" \
  "yarn-modern=$corepack_yarn" "yarn-pnp=$corepack_yarn"
python3 scripts/vite-vitest-scripts-smoke.py --react "$INSTALLED_LEAN" \
  "bun=$yarn_bun" "npm=$npm_current" \
  "pnpm-modern=$pnpm_bin" "yarn-modern=$corepack_yarn"
tools_root=$(mktemp -d "${RUNNER_TEMP}/lean-vite-vitest.XXXXXX")
npm install --prefix "$tools_root" --ignore-scripts --no-audit --no-fund --save-exact vite@8.4.1 vitest@5.1.2
python3 scripts/vite-vitest-terminal-smoke.py "$INSTALLED_LEAN" "$tools_root/node_modules"
