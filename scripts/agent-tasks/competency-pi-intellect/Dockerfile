FROM node:22.22.0-bookworm
RUN apt-get update -qq && apt-get install -y --no-install-recommends python3 ca-certificates ripgrep fd-find curl && rm -rf /var/lib/apt/lists/*
RUN npm install --global --ignore-scripts @earendil-works/pi-coding-agent@1.12.0 hugr-lean@0.16.2 && pi --version && hugr-lean --version
RUN ln -s /usr/bin/fdfind /usr/local/bin/fd
COPY hook.ts /opt/pilot/hook.ts
RUN chmod -R a+rX /opt/pilot
