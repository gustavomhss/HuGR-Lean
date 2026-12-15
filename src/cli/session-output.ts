import { RawStore } from "../raw/index.js";
import { Transform, type TransformCallback } from "node:stream";
import { tokenizeCommand } from "../core/command.js";
import { matchBunSession, type BunSessionCommand } from "../profiles/bun-session.js";
import { filterBunTerminal, knownBunTerminalLine } from "../profiles/bun-terminal.js";

const reportLimit = 4 * 1024 * 1024;
const markerLimit = 512;
const reportIdle = 500;
// Zsh can emit its default end-of-line marker before running the precmd hook.
const zshPromptSweep = /(?<=\n)\x1b\[1m\x1b\[7m[%#]\x1b\[27m\x1b\[1m\x1b\[0m {1,4095}\r \r$/u;
const contextId = "[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}";
const systemdCommandStart = new RegExp(String.raw`^\x1b\]3008;start=(${contextId});type=command(?:;[^\x00-\x1f\x7f]*)?\x1b\\`, "u");
const systemdPromptContext = new RegExp(String.raw`(?<=\n)\x1b\]3008;end=(${contextId});exit=success\x1b\\\x1b\]3008;start=${contextId};type=shell(?:;[^\x00-\x1f\x7f]*)?\x1b\\$`, "u");
const allowedContextId = new RegExp("^" + contextId + "$", "u");

type Report = {
  id: string;
  command: string;
  operation: BunSessionCommand;
  context: string;
  chunks: Buffer[];
  size: number;
  tail: string;
  decoder: TextDecoder;
};

export class SessionOutput extends Transform {
  private readonly prefix: Buffer;
  private pending: Buffer = Buffer.alloc(0);
  private report?: Report | undefined;
  private idle?: NodeJS.Timeout | undefined;

  constructor(token: string, private readonly admitted: () => boolean = () => true) {
    super();
    this.prefix = Buffer.from("\x1b]777;hugr-lean;" + token + ";");
  }

  private async release(code?: number): Promise<void> {
    clearTimeout(this.idle);
    const report = this.report;
    this.report = undefined;
    if (!report) return;
    const original = Buffer.concat(report.chunks, report.size);
    if (code === 0) {
      try {
        const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(original);
        const start = report.context ? systemdCommandStart.exec(text) : null;
        const prompt = report.context ? systemdPromptContext.exec(text) : zshPromptSweep.exec(text);
        if (!report.context || (prompt?.[1] === report.context && (!start || start[1] === report.context))) {
          const head = start?.[0] ?? "", tail = prompt?.[0] ?? "";
          const reportText = text.slice(head.length, text.length - tail.length);
          const reduced = filterBunTerminal(report.command, reportText, code, true);
          if (reduced !== undefined) {
            await new RawStore().putVerified(text);
            this.push(Buffer.from(head + reduced + tail));
            return;
          }
        }
      } catch {
        // A malformed report stays byte-identical.
      }
    }
    this.push(original);
  }

  private output(bytes: Buffer): void {
    if (!bytes.length) return;
    const report = this.report;
    if (!report || report.size + bytes.length > reportLimit) {
      this.release();
      this.push(bytes);
      return;
    }
    report.chunks.push(bytes);
    report.size += bytes.length;
    try {
      const rows = (report.tail + report.decoder.decode(bytes, { stream: true })).split("\n");
      report.tail = rows.pop()!;
      if (report.tail.length > 4096 || rows.some(row => !knownBunTerminalLine(report.operation,
        (report.context ? row.replace(systemdCommandStart, "") : row).replace(/\r$/u, "")))) {
        this.release();
        return;
      }
    } catch {
      this.release();
      return;
    }
    clearTimeout(this.idle);
    this.idle = setTimeout(() => this.release(), reportIdle).unref();
  }

  private async event(frame: Buffer): Promise<boolean> {
    const text = frame.toString("latin1");
    const begin = /^begin;([0-9]+);([0-9a-f-]*);(bun(?: [A-Za-z0-9_@./+-]+)*)$/u.exec(text);
    if (begin) {
      const id = begin[1]!, context = begin[2]!, command = begin[3]!;
      const overlap = this.report !== undefined;
      this.release();
      const argv = tokenizeCommand(command);
      const operation = argv && matchBunSession(argv);
      if (!overlap && operation && this.admitted() && (!context || allowedContextId.test(context))) {
        this.report = { id, command, operation, context, chunks: [], size: 0, tail: "",
          decoder: new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }) };
      }
      return true;
    }
    const ended = /^end;([0-9]+);([0-9]{1,3})$/u.exec(text);
    if (!ended || Number(ended[2]) > 255) return false;
    await this.release(this.report?.id === ended[1] ? Number(ended[2]) : undefined);
    return true;
  }

  override _transform(chunk: Buffer, _encoding: BufferEncoding, callback: TransformCallback): void {
    this.consume(chunk).then(() => callback(), callback);
  }

  private async consume(chunk: Buffer): Promise<void> {
    let bytes = this.pending.length ? Buffer.concat([this.pending, chunk]) : chunk;
    this.pending = Buffer.alloc(0);
    while (bytes.length) {
      const start = bytes.indexOf(this.prefix);
      if (start < 0) {
        // Only retain a suffix that can be the beginning of a split control frame.
        let keep = Math.min(bytes.length, this.prefix.length - 1);
        while (keep && !bytes.subarray(bytes.length - keep).equals(this.prefix.subarray(0, keep))) keep--;
        this.output(bytes.subarray(0, bytes.length - keep));
        this.pending = bytes.subarray(bytes.length - keep);
        break;
      }
      this.output(bytes.subarray(0, start));
      bytes = bytes.subarray(start);
      const end = bytes.indexOf(7, this.prefix.length);
      if (end < 0 && bytes.length <= markerLimit) {
        this.pending = bytes;
        break;
      }
      if (end < 0 || end >= markerLimit) {
        this.release();
        this.output(bytes.subarray(0, this.prefix.length));
        bytes = bytes.subarray(this.prefix.length);
        continue;
      }
      if (!await this.event(bytes.subarray(this.prefix.length, end))) {
        this.release();
        this.output(bytes.subarray(0, end + 1));
      }
      bytes = bytes.subarray(end + 1);
    }
  }

  override _flush(callback: TransformCallback): void {
    this.release();
    this.output(this.pending);
    callback();
  }

  override _destroy(error: Error | null, callback: (error: Error | null) => void): void {
    clearTimeout(this.idle);
    callback(error);
  }
}
