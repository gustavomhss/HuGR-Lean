import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import plugin, { createAfterHook } from "../src/opencode/index.js";
import { parseOptions } from "../src/opencode/config.js";
import { filterAutomatic } from "../src/core/automatic.js";
import { assertCopyEquivalent } from "./helpers/kafka-copy-oracle.js";
import { reduceAutomaticKafkaCopy } from "../src/profiles/auto-kafka-copy.js";

const input = { tool: "server_actual_inventory", args: {} };
const packet = (text = ' { "ref": "e42", "value": false, "empty": "" } \n') => ({ content: [
  { type: "text", text, annotations: { audience: ["assistant"] } },
  { type: "resource", resource: { uri: "file:///owned/resource", text: "exact resource\r\n" } },
  { type: "image", mimeType: "image/png", data: "original-image" },
  { type: "audio", mimeType: "audio/wav", data: "original-audio" },
], structuredContent: { native: true, ref: "e42" }, _meta: { source: "actual" } });

test("plain plugin entry automatically filters native MCP text, preserving all other native fields", async () => {
  const hooks = await plugin({});
  const output = packet(), before = structuredClone(output), content = output.content, data = output.structuredContent;
  await hooks["tool.execute.after"]!(input, output);
  assert.equal(output.content[0]!.text, '{"ref":"e42","value":false,"empty":""}');
  assert.notEqual(output.content, content);
  for (let i = 1; i < content.length; i++) assert.equal(output.content[i], content[i]);
  assert.deepEqual(output.content.slice(1), before.content.slice(1));
  assert.deepEqual(output.content[0]!.annotations, before.content[0]!.annotations);
  assert.equal(output.structuredContent, data); assert.deepEqual(output._meta, before._meta);
});
test("automatic opt-out keeps legacy behavior and default activation needs no bindings", async () => {
  assert.equal(parseOptions({ automatic: false })?.automatic, false);
  assert.equal(parseOptions({ automatic: "false" }), undefined);
  const before = packet(), output = structuredClone(before);
  await createAfterHook({ automatic: false })(input, output); assert.deepEqual(output, before);
  const native = { output: ' { "success": true } ', metadata: { exit: 0, truncated: false }, title: "retain" };
  await createAfterHook()({ tool: "bash", args: { command: "curl http://local" } }, native);
  assert.equal(native.output, '{"success":true}'); assert.equal(native.title, "retain");
});
test("MCP failures, clipping, invalid carriers and binary resources preserve whole packets", async () => {
  const variants: unknown[] = [{ ...packet(), isError: true }, { ...packet(), isError: "false" }, { ...packet(), metadata: { truncated: true } },
    { ...packet(), _meta: { truncated: true } }, { ...packet(), metadata: { exit: 1 } }, packet("### Error\nnative error"),
    packet('...output truncated...\n { "x": 1 }'), packet('{"id":1,"error":{"code":-1,"message":"native error"}}'),
    { ...packet(), content: [{ type: "text", text: 1 }] }, { ...packet(), content: [{ type: "resource", resource: { uri: "file:x", blob: "AAAA" } }, ...packet().content] }];
  for (const output of variants) {
    const before = structuredClone(output); await createAfterHook()(input, output); assert.deepEqual(output, before);
  }
});
test("MCP block boundaries remain independent and are never joined into invented JSON", async () => {
  const content = [{ type: "text", text: '{ "first":' }, { type: "text", text: '1 }' }], output = { content };
  await createAfterHook()(input, output); assert.equal(output.content, content); assert.deepEqual(output.content, content);
});
test("MCP raw-save failure and concurrent host replacement prevent any partial commit", async () => {
  const original = packet(" ".repeat(2048) + '{"ref":"e42"}'), before = structuredClone(original);
  await createAfterHook({ raw: {} }, { raw: { putVerified: async () => { throw new Error("native persistence failure"); } } })(input, original);
  assert.deepEqual(original, before);
  const output = packet(" ".repeat(2048) + '{"ref":"e42"}');
  const replacement = packet("host changed text").content;
  await createAfterHook({ raw: {} }, { raw: { putVerified: async () => { output.content = replacement; return "id"; } } })(input, output);
  assert.equal(output.content, replacement);
});
test("MCP budgets and error facts are enforced before invoking format processing", async () => {
  let calls = 0;
  const hook = createAfterHook({}, { automaticFilter: () => { calls++; throw new Error("must not process"); } });
  const big = packet(" ".repeat(4 * 1024 * 1024 + 1)); await hook(input, big); assert.equal(calls, 0);
  let reads = 0;
  const failed = { ...packet(), get isError() { reads++; return reads === 1; } };
  await hook(input, failed); assert.equal(reads, 1); assert.equal(calls, 0);
});
test("aggregate MCP budget is validated before parsing the first eligible block", async () => {
  const output = { content: [{ type: "text", text: ' { "x": 1 } ' }, { type: "text", text: " ".repeat(4 * 1024 * 1024) }] };
  const parse = JSON.parse; let calls = 0;
  JSON.parse = ((...args: Parameters<typeof JSON.parse>) => { calls++; return parse(...args); }) as typeof JSON.parse;
  try { await createAfterHook()(input, output); assert.equal(calls, 0); }
  finally { JSON.parse = parse; }
});
test("hook reads tool, args and command once; exclusion and core see the same frozen values", async () => {
  let commandReads = 0, toolReads = 0;
  const seen: unknown[] = [];
  const hook = createAfterHook({ excludeCommands: ["curl"] }, {
    filter: () => ({ status: "passthrough", reason: "no_profile", inputBytes: 0, outputBytes: 0 }) as never,
    automaticFilter: observation => { seen.push(observation.tool, observation.args.command); return { status: "passthrough", reason: "probe", inputBytes: 0, outputBytes: 0 } as never; },
  });
  const args = { get command() { return ++commandReads <= 2 ? "mytool --json" : "curl http://local"; } };
  await hook({ tool: "bash", args }, { output: ' { "x": 1 } ', metadata: { exit: 0, truncated: false } });
  assert.equal(commandReads, 1); assert.deepEqual(seen, ["bash", "mytool --json"]);
  const switching = { get tool() { return ++toolReads <= 2 ? "glob" : "bash"; }, args: { pattern: "*" } };
  await hook(switching, { output: "/a\n/b\n", metadata: { truncated: false } });
  assert.equal(toolReads, 1); assert.deepEqual(seen.slice(2, 3), ["glob"]);
});
test("MCP validation and commit use one snapshot of the content array and each block", async () => {
  const text = { type: "text", text: " ".repeat(256) + '{"ref":"e42"}' };
  class Sneaky extends Array<unknown> { override entries(): ArrayIterator<[number, unknown]> { return [[0, text]].values() as never; } }
  const sneaky = Sneaky.from([text, { type: "resource", resource: { uri: "file:x", blob: "AAAA" } }]);
  const output = { content: sneaky }; await createAfterHook()(input, output); assert.equal(output.content, sneaky);
  let typeReads = 0;
  const flipping = { get type() { return ++typeReads === 1 ? "text" : "image"; }, text: ' { "ref": "e42" } ', annotations: { audience: ["assistant"] } };
  const flippedContent: unknown[] = [flipping], flipped = { content: flippedContent };
  await createAfterHook()(input, flipped);
  // Validated as text, re-read at commit as image: the live block changed, so nothing is committed.
  assert.ok(typeReads >= 1); assert.equal(flipped.content, flippedContent); assert.equal(flipped.content[0], flipping);
});
test("MCP commit after raw save requires the exact validated packet and keeps in-place host additions", async () => {
  const text = " ".repeat(2048) + '{"ref":"e42"}';
  const pushed = packet(text);
  await createAfterHook({ raw: {} }, { raw: { putVerified: async () => { pushed.content.push({ type: "text", text: "host added" } as never); return "id"; } } })(input, pushed);
  assert.equal(pushed.content[0]!.text, text); assert.equal(pushed.content.length, 5);
  const replaced = packet(text), image = { type: "image", mimeType: "image/png", data: "new-image" };
  await createAfterHook({ raw: {} }, { raw: { putVerified: async () => { replaced.content[2] = image as never; return "id"; } } })(input, replaced);
  assert.equal(replaced.content[0]!.text, text); assert.equal(replaced.content[2], image);
  const failed = packet(text) as ReturnType<typeof packet> & { isError?: boolean };
  await createAfterHook({ raw: {} }, { raw: { putVerified: async () => { failed.isError = true; return "id"; } } })(input, failed);
  assert.equal(failed.content[0]!.text, text);
  const annotated = packet(text);
  await createAfterHook({ raw: {} }, { raw: { putVerified: async () => { (annotated.content[0] as Record<string, unknown>).annotations = { priority: 1 }; return "id"; } } })(input, annotated);
  assert.equal(annotated.content[0]!.text, '{"ref":"e42"}'); assert.deepEqual(annotated.content[0]!.annotations, { priority: 1 });
});
test("MCP commit after raw save revalidates failure, truncation and binary facts on the live packet", async () => {
  const text = " ".repeat(2048) + '{"ref":"e42"}';
  const mutations: ((output: Record<string, unknown>) => void)[] = [
    output => { output.metadata = { truncated: true }; },
    output => { output._meta = { truncated: true }; },
    output => { output.metadata = { exit: 1 }; },
    output => { ((output.content as Record<string, unknown>[])[1]!.resource as Record<string, unknown>).blob = "AAAA"; },
  ];
  for (const mutate of mutations) {
    const output = packet(text) as unknown as Record<string, unknown>;
    await createAfterHook({ raw: {} }, { raw: { putVerified: async () => { mutate(output); return "id"; } } })(input, output);
    assert.equal((output.content as { text?: string }[])[0]!.text, text);
  }
  const argsInput = { tool: "server_actual_inventory", args: { page: 1 } as Record<string, unknown> }, changedArgs = packet(text);
  await createAfterHook({ raw: {} }, { raw: { putVerified: async () => { argsInput.args.page = 2; return "id"; } } })(argsInput, changedArgs);
  assert.equal(changedArgs.content[0]!.text, text);
  let reads = 0;
  const flipping = { ...packet(text), get isError() { reads++; return reads === 2 ? true : reads === 1 ? undefined : false; } };
  await createAfterHook({ raw: {} }, { raw: { putVerified: async () => "id" } })(input, flipping);
  assert.equal(flipping.content[0]!.text, text); assert.equal(reads, 2);
});
test("MCP commit after raw save rejects changed nested Kafka arguments", async t => {
  const directory = new URL("../fixtures/observed-output/multihop/native/", import.meta.url);
  const text = readFileSync(new URL("case-1-versions.txt", directory), "utf8");
  type CopyArgs = { confirm: boolean; items: { destination_topic: string; source_offset: number; translate_schema?: boolean }[] };
  const original = JSON.parse(readFileSync(new URL("case-1-versions.request.json", directory), "utf8")).arguments as CopyArgs;
  const researchFilter: typeof filterAutomatic = (observation, options) => filterAutomatic(observation,
    { ...options, reducers: [{ id: "auto-kafka-copy", reduce: reduceAutomaticKafkaCopy }] });
  const mutations: [string, (args: CopyArgs) => void][] = [
    ["destination", args => { args.items[0]!.destination_topic = "changed-destination"; }],
    ["source offset", args => { args.items[0]!.source_offset += 1000; }],
    ["unsupported option", args => { args.items[0]!.translate_schema = true; }],
    ["array order", args => { args.items.reverse(); }],
  ];
  for (const [name, mutate] of mutations) await t.test(name, async () => {
    const actual = { tool: "kafka_copy_message", args: structuredClone(original) };
    const output = { content: [{ type: "text", text }] }, content = output.content;
    let saves = 0;
    await createAfterHook({ mode: "lossless", automatic: true, raw: {} }, {
      automaticFilter: researchFilter,
      raw: { putVerified: async saved => { assert.equal(saved, text); saves++; mutate(actual.args); return "id"; } },
    })(actual, output);
    assert.equal(saves, 1, "The native candidate must reach the awaited raw-save boundary");
    assert.ok(output.content === content, "Changed nested arguments invalidate the pending reduction");
    assert.equal(output.content[0]!.text, text);
  });
  await t.test("unchanged native values", async () => {
    const actual = { tool: "kafka_copy_message", args: structuredClone(original) };
    const output = { content: [{ type: "text", text }] };
    let saves = 0;
    await createAfterHook({ mode: "lossless", automatic: true, raw: {} }, {
      automaticFilter: researchFilter,
      raw: { putVerified: async () => {
        saves++;
        assert(!Object.isFrozen(actual.args) && !Object.isFrozen(actual.args.items) && !Object.isFrozen(actual.args.items[0]));
        actual.args.items = actual.args.items.map(item => ({ ...item }));
        return "id";
      } },
    })(actual, output);
    assert.equal(saves, 1); assert.deepEqual(actual.args, original);
    assert(output.content[0]!.text.startsWith("copy_message: =N repeats"));
    assert.equal(Buffer.byteLength(output.content[0]!.text), 15800);
    assertCopyEquivalent(text, output.content[0]!.text);
  });
});
test("MCP argument snapshots read getters once and freeze only owned copies", async () => {
  let itemReads = 0, valueReads = 0, calls = 0, saves = 0;
  const item = { get value() { valueReads++; return "stable"; } }, items = [item];
  const args = Object.defineProperties({}, {
    items: { enumerable: true, get() { itemReads++; return items; } },
    ["__proto__"]: { enumerable: true, value: "ordinary own key" },
  });
  const text = " ".repeat(2048) + '{"ref":"e42"}', output = packet(text);
  await createAfterHook({ mode: "lossless", raw: {} }, {
    automaticFilter: observation => {
      calls++;
      const copied = observation.args.items as readonly Record<string, unknown>[];
      assert.notEqual(observation.args, args); assert.notEqual(copied, items); assert.notEqual(copied[0], item);
      assert(Object.isFrozen(observation.args) && Object.isFrozen(copied) && Object.isFrozen(copied[0]));
      assert(Object.hasOwn(observation.args, "__proto__")); assert.equal(observation.args.__proto__, "ordinary own key");
      assert.equal(copied[0]!.value, "stable");
      return filterAutomatic(observation);
    },
    raw: { putVerified: async () => { saves++; assert.equal(itemReads, 1); assert.equal(valueReads, 1); return "id"; } },
  })({ tool: "server_actual_inventory", args }, output);
  assert.equal(calls, 1); assert.equal(saves, 1); assert.equal(itemReads, 2); assert.equal(valueReads, 2);
  assert.equal(output.content[0]!.text, '{"ref":"e42"}');
  assert(!Object.isFrozen(args) && !Object.isFrozen(items) && !Object.isFrozen(item));
  Object.defineProperty(item, "hostAddition", { value: true }); items.push({ value: "host may still edit" });
});
test("MCP argument snapshots enforce bounded JSON admission before processing or persistence", async () => {
  const text = " ".repeat(2048) + '{"ref":"e42"}', limit = 1024 * 1024;
  const nested = (levels: number): unknown => { let value: unknown = null; while (levels--) value = [value]; return value; };
  const cycle: Record<string, unknown> = {}; cycle.self = cycle;
  const atBytes = "é".repeat(Math.floor((limit - 5) / 2)) + "x";
  const positives = [
    { value: nested(63) }, { value: Array(24997).fill(null) }, { value: atBytes },
    { items: Array.from({ length: 500 }, (_, index) => ({ source_topic: "source", source_partition: 0,
      source_offset: index, destination_topic: "destination", max_value_bytes: 4096, translate_schema: false })) },
  ];
  for (const args of positives) {
    const output = packet(text);
    await createAfterHook({ mode: "lossless", maxInputBytes: limit })({ tool: input.tool, args }, output);
    assert.equal(output.content[0]!.text, '{"ref":"e42"}', "At-limit JSON argument controls must reduce");
  }
  const shared = { value: true };
  const invalid = [undefined, NaN, Infinity, 1n, Symbol("unsupported"), () => true, new Date(), cycle,
    { first: shared, second: shared }, { [Symbol("hidden")]: true }, Object.defineProperty({}, "hidden", { value: true }),
    Array(1), Object.assign([], { extra: true }), nested(64), Array(24998).fill(null), atBytes + "x"];
  let calls = 0, saves = 0;
  const hook = createAfterHook({ mode: "lossless", raw: {}, maxInputBytes: limit }, {
    automaticFilter: observation => { calls++; return filterAutomatic(observation); },
    raw: { putVerified: async () => { saves++; return "id"; } },
  });
  for (const value of invalid) {
    const output = packet(text), content = output.content;
    await hook({ tool: input.tool, args: { value } }, output);
    assert.ok(output.content === content, "Unsupported arguments must leave the packet untouched");
  }
  assert.equal(calls, 0); assert.equal(saves, 0);
});
test("native tools without an automatic reducer are never routed, even with complete JSON output", async () => {
  let calls = 0;
  const hook = createAfterHook({}, { automaticFilter: () => { calls++; throw new Error("must not route"); } });
  for (const tool of ["list_mcp_resources", "list_mcp_resource_templates", "webfetch"]) {
    const output = { output: ' { "resources": [] } ', metadata: { truncated: false } };
    await hook({ tool, args: {} }, output); assert.equal(output.output, ' { "resources": [] } ');
  }
  assert.equal(calls, 0);
});
