import http from "node:http";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

// Disposable traffic source only. The external MCP producer observes the browser;
// this service neither listens to CDP nor builds an event-result envelope.
export async function startFixture(wsPackageJson) {
  const { WebSocketServer } = createRequire(wsPackageJson)("ws");
  const sockets = new Map(), requests = [], hanging = new Set();
  const page = `<!doctype html><html><head><title>Observed-output events fixture</title>
<link rel="icon" href="data:,"></head><body><h1>Disposable events fixture</h1><script>
window.channels = new Map();
window.openChannel = async label => {
  const socket = new WebSocket('ws://' + location.host + '/ws?label=' + label);
  window.channels.set(label, socket);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  return {label, readyState: socket.readyState};
};
window.openEventSource = async () => {
  window.eventSource = new EventSource('/sse');
  return await new Promise((resolve, reject) => {
    window.eventSource.onmessage = event => resolve({id: event.lastEventId, data: event.data});
    window.eventSource.onerror = reject;
  });
};
window.runHttp = async phase => {
  if (phase === 'recovery') {
    for (const status of [200,200,200,503,200,200,200]) {
      await fetch('/api/repeated?status=' + status).then(response => response.text());
    }
  } else if (phase === 'pending') {
    window.pendingAbort = new AbortController();
    window.pendingRequest = fetch('/api/hang', {signal: window.pendingAbort.signal}).catch(() => {});
    await fetch('/api/fast?status=200').then(response => response.text());
  } else if (phase === 'interrupt') {
    window.pendingAbort.abort();
    await window.pendingRequest;
  }
  return phase;
};
</script></body></html>`;
  const server = http.createServer((request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    requests.push({ method: request.method, path: request.url });
    if (url.pathname === "/") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(page);
    } else if (url.pathname === "/sse") {
      response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
      response.write('id: 1\ndata: {"kind":"state","revision":7}\n\nid: 2\ndata: {"kind":"state","revision":7}\n\n');
      hanging.add(response);
      response.on("close", () => hanging.delete(response));
    } else if (url.pathname === "/api/hang") {
      hanging.add(response);
      response.on("close", () => hanging.delete(response));
    } else if (url.pathname.startsWith("/api/")) {
      response.writeHead(Number(url.searchParams.get("status") ?? 200), { "content-type": "application/json" });
      response.end(JSON.stringify({ state: "same", revision: 7, text: "café ☕" }));
    } else {
      response.writeHead(404);
      response.end("not found");
    }
  });
  const webSockets = new WebSocketServer({ server });
  webSockets.on("connection", (socket, request) => {
    const label = new URL(request.url, "http://127.0.0.1").searchParams.get("label");
    sockets.set(label, socket);
    socket.on("message", (data, binary) => socket.send(data, { binary }));
    socket.on("close", () => { if (sockets.get(label) === socket) sockets.delete(label); });
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  return {
    url: `http://127.0.0.1:${address.port}/`, requests,
    async emit(label, messages) {
      const socket = sockets.get(label);
      if (!socket) throw new Error(`No open fixture channel ${label}`);
      for (const message of messages) {
        await new Promise((resolve, reject) => socket.send(message, error => error ? reject(error) : resolve()));
      }
    },
    async disconnect(label) {
      const socket = sockets.get(label);
      if (!socket) throw new Error(`No open fixture channel ${label}`);
      await new Promise(resolve => { socket.once("close", resolve); socket.close(1001, "fixture interruption"); });
    },
    async close() {
      for (const socket of webSockets.clients) socket.terminate();
      for (const response of hanging) response.destroy();
      await new Promise(resolve => webSockets.close(resolve));
      await new Promise(resolve => server.close(resolve));
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const fixture = await startFixture(process.env.EVENTS_WS_PACKAGE_JSON);
  process.stdout.write(`${JSON.stringify({ url: fixture.url })}\n`);
  process.once("SIGTERM", async () => { await fixture.close(); process.exit(0); });
}
