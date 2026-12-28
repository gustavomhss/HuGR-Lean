FROM node:22.17.1-bookworm
RUN apt-get update -qq && apt-get install -y --no-install-recommends python3 ca-certificates ripgrep && rm -rf /var/lib/apt/lists/*
RUN npm install --global opencode-ai@1.18.17 hugr-lean@0.16.2 && opencode --version && hugr-lean --version
WORKDIR /opt/deps
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
RUN mkdir -p /opt/pilot /prime/home /prime/config/opencode /prime/data /prime/state /prime/cache /prime/tmp /prime/work && chown -R 1000:1000 /prime
COPY hook.mjs /opt/pilot/hook.mjs
COPY settings.py gateway.py front.mjs /opt/pilot/
ENV HOME=/prime/home XDG_CONFIG_HOME=/prime/config XDG_DATA_HOME=/prime/data XDG_STATE_HOME=/prime/state XDG_CACHE_HOME=/prime/cache TMPDIR=/prime/tmp SHELL=/bin/bash NO_COLOR=1 CI=1 OPENCODE_CONFIG=/prime/opencode.json OPENCODE_CONFIG_DIR=/prime/config/opencode OPENCODE_DISABLE_PROJECT_CONFIG=1 OPENCODE_DISABLE_DEFAULT_PLUGINS=1 OPENCODE_DISABLE_MODELS_FETCH=1 OPENCODE_DISABLE_AUTOUPDATE=1 OPENCODE_DISABLE_EXTERNAL_SKILLS=1 OPENCODE_DISABLE_CLAUDE_CODE_SKILLS=1
USER 1000:1000
WORKDIR /prime/work
RUN python3 /opt/pilot/settings.py /prime/opencode.json http://127.0.0.1:8092/v1 plugin && \
    (MODE=prime RECEIPT_DIR=/prime/tmp PORT=8091 python3 /opt/pilot/gateway.py >/prime/tmp/prime-server.log 2>&1 & P=$!; \
    node /opt/pilot/front.mjs >/prime/tmp/prime-front.log 2>&1 & N=$!; sleep 1; \
    timeout -k 5 150 opencode run --format json --agent build --model pilot/nvidia/nemotron-3.5-lightning:free --title "Local SDK primer" "Reply done" >/prime/tmp/prime-client.log 2>&1 & O=$!; for j in $(seq 1 150); do if grep -q '"reason":"stop"' /prime/tmp/prime-client.log || ! kill -0 "$O" 2>/dev/null; then break; fi; sleep 1; done; kill "$O" 2>/dev/null || true; wait "$O" || true; kill "$P" "$N" || true; \
    if ! (grep -q '"type":"mock"' /prime/tmp/gateway.jsonl && grep -q '"reason":"stop"' /prime/tmp/prime-client.log && ! grep -q '"type":"error"' /prime/tmp/prime-client.log); then echo "LOCAL PRIME ONLY"; tail -c 2000 /prime/tmp/prime-client.log; tail -c 2000 /prime/tmp/prime-server.log; cat /prime/tmp/gateway.jsonl || true; exit 1; fi) && rm -rf /prime/data/* /prime/state/* /prime/tmp/*
USER root
RUN chmod -R a+rX /prime /opt/pilot
