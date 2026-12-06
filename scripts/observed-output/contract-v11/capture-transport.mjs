// Native stdio capture only. No provider client, reducer or reconstructed receipt.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { appendFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const json = value => `${JSON.stringify(value, null, 2)}\n`;
export const pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

export class NativeClient {
  constructor(binary, config, endpoint, directory) {
    this.endpoint = endpoint; this.directory = directory; this.nextID = 0;
    this.pending = new Map(); this.calls = []; this.buffer = Buffer.alloc(0); this.forced = [];
    this.paths = Object.fromEntries(['stdin.jsonl', 'stdout.jsonl', 'stderr.log'].map(suffix =>
      [suffix, join(directory, `producer-${endpoint}.${suffix}`)]));
    for (const file of Object.values(this.paths)) writeFileSync(file, '');
    this.argv = [binary, '--endpoint', endpoint];
    this.child = spawn(binary, this.argv.slice(1), { stdio: ['pipe', 'pipe', 'pipe'],
      env: { PATH: process.env.PATH, CONFIG_FILE: config, LOG_LEVEL: 'info', LOG_PRETTY: 'false' } });
    this.startedAt = new Date().toISOString();
    this.child.stderr.on('data', bytes => appendFileSync(this.paths['stderr.log'], bytes));
    this.child.stdout.on('data', bytes => {
      appendFileSync(this.paths['stdout.jsonl'], bytes);
      this.buffer = Buffer.concat([this.buffer, bytes]);
      for (let end; (end = this.buffer.indexOf(10)) >= 0;) {
        const wire = this.buffer.subarray(0, end + 1); this.buffer = this.buffer.subarray(end + 1);
        let packet;
        try { packet = JSON.parse(wire.toString('utf8')); }
        catch (error) { this.rejectAll(error); continue; }
        const job = this.pending.get(packet.id);
        if (job) { this.pending.delete(packet.id); clearTimeout(job.timer); job.resolve({ packet, wire }); }
      }
    });
    this.child.on('error', error => { this.spawnError = String(error); this.rejectAll(error); });
    this.closed = new Promise(resolve => this.child.once('close', (code, signal) => {
      this.exit = { code, signal, closedAt: new Date().toISOString() };
      this.rejectAll(new Error(`Producer closed: ${code}/${signal}`)); resolve(this.exit);
    }));
  }
  rejectAll(error) {
    for (const pending of this.pending.values()) { clearTimeout(pending.timer); pending.reject(error); }
    this.pending.clear();
  }
  send(packet) {
    const wire = Buffer.from(`${JSON.stringify(packet)}\n`);
    appendFileSync(this.paths['stdin.jsonl'], wire);
    this.child.stdin.write(wire);
    return wire;
  }
  async request(method, params, label, timeoutMilliseconds = 45000) {
    assert.match(label, /^[a-z0-9-]+$/);
    assert.equal(this.exit, undefined, 'Producer must still be running');
    const packet = { jsonrpc: '2.0', id: ++this.nextID, method, params };
    const startedAt = new Date().toISOString();
    const pending = new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(packet.id); reject(new Error(`Timeout: ${label}`)); }, timeoutMilliseconds);
      this.pending.set(packet.id, { resolve, reject, timer });
    });
    // Save the intended request before writing so even unanswered requests remain inspectable.
    writeFileSync(join(this.directory, `${label}.request.json`), json(method === 'tools/call' ? params : packet));
    writeFileSync(join(this.directory, `${label}.send.jsonl`), this.send(packet));
    const result = await pending;
    writeFileSync(join(this.directory, `${label}.rpc.json`), result.wire);
    const blocks = result.packet.result?.content ?? [];
    blocks.forEach((block, index) => {
      if (block.type === 'text') writeFileSync(join(this.directory,
        `${label}${blocks.length === 1 ? '' : `.text-${index}`}.txt`), block.text);
    });
    this.calls.push({ label, id: packet.id, method, startedAt, endedAt: new Date().toISOString(),
      producerPID: this.child.pid, producerAliveAfterResult: this.exit === undefined });
    assert.equal(result.packet.error, undefined, `${label}: JSON-RPC error`);
    return result.packet.result;
  }
  async initialize() {
    const result = await this.request('initialize', { protocolVersion: '2024-11-05', capabilities: {},
      clientInfo: { name: `l99-contract-v11-${this.endpoint}`, version: '1.0.0' } }, `${this.endpoint}-initialize`);
    this.send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    const listed = await this.request('tools/list', {}, `${this.endpoint}-tools-list`);
    for (const name of ['create_topic', 'produce_message', 'copy_message']) {
      const tool = listed.tools.find(value => value.name === name);
      assert.ok(tool, `${name} must exist in the unmodified producer`);
      writeFileSync(join(this.directory, `${this.endpoint}-${name}.tool.json`), json(tool));
    }
    return result;
  }
  async call(label, name, args, expectedFailed = 0) {
    const result = await this.request('tools/call', { name, arguments: args }, label);
    assert.notEqual(result.isError, true, `${label}: native MCP error`);
    assert.equal(result.content.length, 1, `${label}: expected one native text block`);
    assert.equal(result.content[0].type, 'text');
    const value = JSON.parse(result.content[0].text);
    assert.equal(value.results.length, args.items.length, `${label}: item accounting`);
    assert.equal(value.failed, expectedFailed, `${label}: unexpected native failed count`);
    assert.equal(value.succeeded + value.failed, args.items.length);
    assert.equal(value.atomic, false);
    value.results.forEach((row, index) => assert.equal(row.index, index));
    if (result.structuredContent !== undefined) assert.deepEqual(result.structuredContent, value);
    return value;
  }
  async close() {
    this.child.stdin.end();
    for (const [delay, signal] of [[3000, 'SIGTERM'], [5000, 'SIGKILL']]) {
      if (this.exit) break;
      await Promise.race([this.closed, pause(delay)]);
      if (!this.exit) { this.forced.push(signal); this.child.kill(signal); }
    }
    if (!this.exit) await Promise.race([this.closed, pause(3000)]);
    const receipt = { endpoint: this.endpoint, pid: this.child.pid, argv: this.argv,
      startedAt: this.startedAt, exit: this.exit ?? null, forcedSignals: this.forced,
      spawnError: this.spawnError ?? null, unparsedTailBytes: this.buffer.length,
      streamClosed: this.exit !== undefined, calls: this.calls };
    writeFileSync(join(this.directory, `producer-${this.endpoint}.process.json`), json(receipt));
    return receipt;
  }
}
