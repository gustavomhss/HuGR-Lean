import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { filter, getProfiles, tokenizeCommand } from "../src/core/index.js";
import { dockerPsProfile } from "../src/profiles/docker-ps.js";
import type { Observation, Span } from "../src/types.js";

const heading = ["CONTAINER ID", "IMAGE", "COMMAND", "CREATED", "STATUS", "PORTS", "NAMES"];
const containers = [
  ["abcdef123456", "registry.example:5000/team/web:latest", '"sleep  3600"', "2 hours ago", "Up 2 hours (healthy)", "127.0.0.1:8080->80/tcp, [::]:8080->80/tcp, 443/tcp", "web-1"],
  ["123456abcdef", "worker:local", '"sh -c \\"echo  x\\""', "3 days ago", "Exited (7) 2 hours ago", "", "worker_1"],
  ["654321fedcba", "<no image>", '""', "Less than a second ago", "Created", "8000-8002/udp, 9000/sctp", "pending"],
];
const nativeRoot = new URL("../fixtures/profiles/docker-ps/", import.meta.url);
const native = (file: string) => readFileSync(new URL(file, nativeRoot));
// Original controlled formatter fixture. Native captures are a separate witness.
function table(rows = containers, ending = "\n", extraPadding = 0): string {
  const all = [heading, ...rows];
  const widths = heading.map((_, column) => Math.max(10, ...all.map(row => row[column]!.length + 3)) + extraPadding);
  return all.map(row => row.map((cell, column) => column === 6 ? cell : cell.padEnd(widths[column]!)).join("") + ending).join("");
}
const original = table();
const golden = (rows = containers, ending = "\n") => [heading, ...rows].map(row => row.join("\t") + ending).join("");
const observation = (output = original, patch: Partial<Observation> = {}): Observation => ({
  source: "shell", command: "docker ps -a", output, termination: { kind: "exited", code: 0 },
  completeness: "complete", presentation: "unknown", ...patch,
});
function compact(output = original, patch: Partial<Observation> = {}): string {
  const result = filter(observation(output, patch));
  assert.equal(result.status, "reduced", result.reason);
  assert.ok("replacement" in result);
  assert.equal(result.profile, "docker-ps");
  assert.equal(result.inputBytes, Buffer.byteLength(output, "utf8"));
  assert.equal(result.outputBytes, Buffer.byteLength(result.replacement, "utf8"));
  assert.ok(result.outputBytes < result.inputBytes);
  return result.replacement;
}
function exact(output = original, patch: Partial<Observation> = {}): void {
  const input = observation(output, patch), before = structuredClone(input);
  const result = filter(input);
  assert.equal(result.status, "passthrough", result.reason);
  assert.equal("replacement" in result, false);
  assert.equal(result.inputBytes, Buffer.byteLength(output, "utf8"));
  assert.equal(result.outputBytes, result.inputBytes);
  assert.deepEqual(input, before);
  assert.equal(dockerPsProfile.reduce(output, input), undefined);
}

test("docker ps preserves every cell header row order and empty ports through the default registry", () => {
  const registered = getProfiles().filter(profile => profile.id === "docker-ps");
  assert.equal(registered.length, 1);
  for (const command of ["docker ps", "docker ps -a", "docker ps --all"]) {
    assert.equal(registered[0]!.match(tokenizeCommand(command)!), true);
    const replacement = compact(original, { command });
    assert.equal(replacement, golden());
    assert.deepEqual(replacement.trimEnd().split("\n").map(row => row.split("\t")), [heading, ...containers]);
    assert.ok(replacement.includes("\t\tworker_1\n"), "empty PORTS must keep its sixth position");
  }
});

test("docker ps declares every nonempty cell and original line ending as required source evidence", () => {
  const reduction = dockerPsProfile.reduce(original, observation());
  assert.ok(reduction);
  const slices = reduction.required.map(span => original.slice(...span));
  assert.deepEqual(slices, [heading, ...containers].flatMap(row => [...row.filter(Boolean), "\n"]));
  assert.deepEqual(reduction.pieces.filter((piece): piece is Span => Array.isArray(piece)), reduction.required);
  assert.ok(reduction.pieces.filter(piece => !Array.isArray(piece)).every(piece => "text" in piece && piece.text === "\t"));
  for (const [start, end] of reduction.required) assert.ok(start < end, "empty cell must not invent a zero-length span");
});

test("docker ps preserves multiple spaces quotes pipes and internal padding inside COMMAND", () => {
  const rows = [[...containers[0]!]];
  rows[0]![2] = '"echo  a | b  "';
  assert.equal(compact(table(rows)), golden(rows));
  const crlf = table(rows, "\r\n");
  assert.equal(compact(crlf), golden(rows, "\r\n"));
});

test("docker ps rejects unsupported argv wrappers composites redirections and nonliteral spellings", () => {
  for (const command of ["docker", "docker ps -q", "docker ps --all --all", "docker ps -a --no-trunc",
    "docker ps --format json", "docker ps --filter status=running", "docker --context default ps", "docker container ls",
    "docker ps --", "docker ps -a -q", "/usr/bin/docker ps", "sudo docker ps", "env docker ps", "DOCKER_HOST=x docker ps",
    "docker ps && echo done", "docker ps; echo done", "docker ps | cat", "docker ps > out", "docker ps 2>&1",
    "docker 'ps'", "docker  ps", "docker ps '-a'", "docker ps\n"]) {
    exact(original, { command });
  }
  for (const args of [["docker"], ["docker", "ps", "-a", "--all"], ["docker", "ps", "-q"],
    ["docker", "--context", "default", "ps"], ["/bin/docker", "ps"], ["docker", "ps", "--all=true"]]) {
    assert.equal(dockerPsProfile.match(args), false, JSON.stringify(args));
  }
});

test("docker ps requires success complete capture and known presentation before changing output", () => {
  for (const patch of [
    { termination: { kind: "exited" as const, code: 1 } },
    { termination: { kind: "unknown" as const } },
    { termination: { kind: "timed_out" as const } },
    { completeness: "truncated" as const }, { completeness: "unknown" as const },
    { source: "other" as const }, { presentation: "terminal-rendered" as const },
  ]) exact(original, patch);
});

test("docker ps refuses the whole table for unknown appended rows and truncated output", () => {
  for (const output of [original + "daemon warning: do not discard\n", "notice\n" + original,
    original + "abcdef123456 unknown row\n", original.slice(0, -1), original.slice(0, -12) + "\n",
    original + "\n", original + original, table([]), "", original.replace("NAMES", "NAME"),
    original.replace("PORTS", "SIZE "), original.replace("worker_1", "worker_1  extra"),
    original.replace("worker_1\n", "worker_1   \n"), original.replace("Exited (7)", "Unknown(7)"),
    original.replace("abcdef123456", "not-a-valid!"), table([...containers, containers[0]!]), table(containers, "\n", 1),
  ]) exact(output);
});

test("docker ps declines ambiguous non-ASCII widths tabs control bytes and mixed line endings exactly", () => {
  for (const output of [original.replace("sleep  3600", "echo café🔥"),
    original.replace("sleep  3600", "sleep 3600…"), original.replace("worker_1", "cafe\u0301"),
    original.replace("web-1", "web\t1"), original.replace("web-1", "web\r1"),
    original.replace("web-1", "web\u00001"), original.replace("web-1", "\u001b[31mweb-1\u001b[0m"),
    original.replace("\n", "\r\n"), original.replace("web-1", "web\u007f1"),
  ]) exact(output);
});

test("docker ps keeps valid statuses and full exposed and mapped port ranges without summaries", () => {
  for (const state of ["Up 1 second", "Up About a minute", "Up 3 days (Paused)", "Up 2 seconds (health: starting)",
    "Up About an hour (unhealthy)", "Restarting (137) 2 minutes ago", "Dead", "Removal In Progress"]) {
    const row = [...containers[0]!]; row[4] = state;
    row[5] = "0.0.0.0:8000-8002->9000-9002/tcp, :::80->80/tcp, 53/udp";
    assert.equal(compact(table([row])), golden([row]));
  }
  for (const port of ["80", "65536/tcp", "80-79/tcp", "0/tcp", "300.0.0.1:80->80/tcp", "[a]:80->80/tcp", "80/quic", "80/tcp,garbage"]) {
    const row = [...containers[0]!]; row[5] = port;
    exact(table([row]));
  }
  const invalid = [...containers[0]!]; invalid[2] = '"echo \\z"';
  exact(table([invalid]));
  const second = [...containers[0]!]; second[3] = "1 second ago";
  assert.equal(compact(table([second])), golden([second]));
});

test("docker ps native Docker 29.4.2 captures preserve independent goldens and bind both stream hashes", () => {
  const receipt = JSON.parse(native("receipt.json").toString());
  assert.equal(receipt.captureState, "complete");
  const digest = (value: Buffer) => createHash("sha256").update(value).digest("hex");
  for (const record of receipt.cases) {
    const raw = native(record.stdout), stderr = native(record.stderr);
    assert.equal(raw.length, record.boundary.bytes);
    assert.equal(digest(raw), record.boundary.sha256);
    assert.equal(stderr.length, record.stderrBoundary.bytes);
    assert.equal(digest(stderr), record.stderrBoundary.sha256);
    const patch = { command: record.command.join(" "), termination: record.termination };
    if (["ps", "ps-a", "ps-all"].includes(record.name)) {
      const expected = native(record.name + ".expected.txt").toString();
      assert.equal(compact(raw.toString(), patch), expected);
      const fields = expected.trimEnd().split("\n").map(row => row.split("\t"));
      assert.deepEqual(fields[0], heading);
      assert.ok(fields.every(row => row.length === 7));
      assert.ok(fields.slice(1).some(row => row[5] === ""));
      assert.ok(fields.slice(1).some(row => row[5] === "127.0.0.1:32768->8080/tcp"));
      if (record.name !== "ps") assert.ok(fields.slice(1).some(row => row[4]!.startsWith("Exited (7)")));
    } else exact(raw.toString(), patch);
  }
  const source = native("ps-a.stdout.txt").toString();
  exact(source + "unknown native producer row\n");
  exact(source.slice(0, -1));
  exact(source, { completeness: "truncated" });
});
