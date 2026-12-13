import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { admitIacPlanEvents, iacEventShellReport } from "../src/cli/iac-event-summary.js";
import { createIacEventSummary, type IacEngine } from "../src/profiles/iac-event-summary.js";
import { RawStore } from "../src/raw/index.js";

const directory = new URL("../fixtures/iac-events/", import.meta.url);
const argumentsFor = (engine: IacEngine) => [engine, "plan", "-input=false", "-refresh=false", "-lock=false", "-json", "-out=change.plan"];
const sourceFor = (engine: IacEngine) => readFileSync(new URL("sources/initial-" + engine + "-repeated-events.stdout", directory), "utf8");
const frozenSummaryIds = [
  "initial-terraform-repeated-events", "initial-terraform-varied-events", "initial-tofu-repeated-events", "initial-tofu-varied-events",
  "second-terraform-indexed-events", "second-terraform-nested-events", "second-tofu-indexed-events", "second-tofu-nested-events",
  "third-terraform-dependency-events", "third-terraform-fleet-events", "third-tofu-dependency-events", "third-tofu-fleet-events",
  "lifecycle-terraform-lifecycle-events", "lifecycle-tofu-lifecycle-events",
  "independent-terraform-mixed-index-events", "independent-terraform-module-keys-events",
  "independent-tofu-mixed-index-events", "independent-tofu-module-keys-events",
];

test("IaC selector admits only two exact historical plan spellings without changing argv", () => {
  for (const engine of ["terraform", "tofu"] as const) {
    const argv = argumentsFor(engine), original = [...argv], command = argv.join(" ");
    assert.equal(admitIacPlanEvents(argv), engine); assert.deepEqual(argv, original);
    const report = iacEventShellReport(command); assert.ok(report);
    assert.deepEqual(report.document, { maxBytes: 1024 * 1024, idleMs: 2000, replyMs: 2000 });
    for (const changed of [command.replace("plan", "show"), command.replace("plan", "apply"),
      command.replace("-input=false", "-input=true"), command.replace("-refresh=false", "-refresh=true"),
      command.replace("-lock=false", "-lock=true"), command.replace("-out=change.plan", "-out=other.plan"),
      command.replace("-out=change.plan", "-out change.plan"), command.replace("-json -out=change.plan", "-out=change.plan -json"),
      command + " -detailed-exitcode", command + " -destroy", command + " -refresh-only", command + " -target=terraform_data.unit_001",
      command.replace(engine, "/usr/bin/" + engine), "command " + command, "env " + command,
      command.replace("plan", "'plan'"), command.replace("plan", "$ACTION"), "TF_VAR_name=value " + command,
      command + " | cat", "printf input | " + command, command + " > events.json", command + " 2>&1",
      command + " < /dev/null", command + "; :", command + " && true", command + "\n", command + " ",
      " " + command, command + " # comment", command.replace(" plan ", "  plan "), command + " ".repeat(4096)])
      assert.equal(iacEventShellReport(changed), undefined, changed.slice(0, 140));
    for (let index = 0; index < argv.length; index++) {
      const missing = argv.filter((_, at) => at !== index);
      assert.equal(admitIacPlanEvents(missing), undefined); assert.equal(iacEventShellReport(missing.join(" ")), undefined);
    }
    assert.equal(admitIacPlanEvents([...argv, "extra"]), undefined);
  }
});

test("IaC publication verifies the exact complete source before exposing its default recall and SHA-256", async t => {
  const saved: string[] = [], id = "c".repeat(32);
  t.mock.method(RawStore.prototype, "putVerified", async (source: string) => { saved.push(source); return id; });
  for (const engine of ["terraform", "tofu"] as const) {
    const source = sourceFor(engine), report = iacEventShellReport(argumentsFor(engine).join(" "))!;
    const summary = createIacEventSummary(source, engine)!;
    const expected = summary.text + "# original " + Buffer.byteLength(source) + " bytes SHA-256 " +
      createHash("sha256").update(source).digest("hex") + "\n[full output: hugr-lean recall " + id + "]\n";
    assert.equal(await report.reduce(source), expected);
    assert.ok(Buffer.byteLength(expected) < Buffer.byteLength(source), "complete published view must be smaller");
  }
  assert.deepEqual(saved, [sourceFor("terraform"), sourceFor("tofu")], "store receives original bytes without event reserialization");
});

test("IaC frozen 18-summary cohort reaches 70 percent including its complete recovery footer", async t => {
  const manifest = JSON.parse(readFileSync(new URL("manifest.json", directory), "utf8")) as {
    cases: { id: string; engine: IacEngine; expected: string; stdout: string }[];
  };
  assert.deepEqual(manifest.cases.filter(entry => entry.expected === "summary").map(entry => entry.id).sort(),
    [...frozenSummaryIds].sort(), "original summary cohort cannot lose or substitute cases");
  const id = "c".repeat(32), saved: string[] = [];
  t.mock.method(RawStore.prototype, "putVerified", async (source: string) => { saved.push(source); return id; });
  let inputBytes = 0, outputBytes = 0, casesAt70 = 0;
  for (const sourceId of frozenSummaryIds) {
    const entry = manifest.cases.find(row => row.id === sourceId)!;
    const raw = readFileSync(new URL(entry.stdout, directory), "utf8");
    const view = await iacEventShellReport(argumentsFor(entry.engine).join(" "))!.reduce(raw);
    assert.ok(view, sourceId + " remains summarized");
    const input = Buffer.byteLength(raw), output = Buffer.byteLength(view);
    const footer = "# original " + input + " bytes SHA-256 " + createHash("sha256").update(raw).digest("hex") +
      "\n[full output: hugr-lean recall " + id + "]\n";
    assert.ok(view.endsWith(footer), sourceId + " counts the complete original recovery receipt");
    inputBytes += input; outputBytes += output; if (output * 10 <= input * 3) casesAt70++;
    t.diagnostic(JSON.stringify({ id: sourceId, inputBytes: input, outputBytes: output, reductionPercent: 100 * (1 - output / input) }));
  }
  assert.equal(saved.length, 18, "all original summary cases require original storage");
  assert.equal(inputBytes, 211690, "frozen cohort denominator includes every original summary input");
  assert.ok(outputBytes * 10 <= inputBytes * 3, "frozen IaC cohort saves at least 70 percent with all recovery footers");
  t.diagnostic(JSON.stringify({ cases: 18, inputBytes, outputBytes, casesAt70, reductionPercent: 100 * (1 - outputBytes / inputBytes) }));
});

test("IaC unknown source, wrong engine and original diagnostic controls never reach raw publication", async t => {
  const save = t.mock.method(RawStore.prototype, "putVerified", async () => { throw new Error("unexpected save"); });
  const report = iacEventShellReport(argumentsFor("terraform").join(" "))!;
  for (const source of ["", "{}\n", sourceFor("terraform").trimEnd(), sourceFor("tofu"),
    sourceFor("terraform").replace('"action":"create"', '"action":"future"'),
    readFileSync(new URL("sources/second-terraform-indexed-diagnostic.stdout", directory), "utf8"),
    readFileSync(new URL("sources/initial-terraform-small-events.stdout", directory), "utf8"),
    readFileSync(new URL("sources/independent-terraform-output-only-events.stdout", directory), "utf8")])
    assert.equal(await report.reduce(source), undefined);
  assert.equal(save.mock.callCount(), 0);
});

test("IaC unavailable storage or malformed raw receipt leaves original output available", async t => {
  const save = t.mock.method(RawStore.prototype, "putVerified", async () => { throw new Error("storage unavailable"); });
  const report = iacEventShellReport(argumentsFor("terraform").join(" "))!, source = sourceFor("terraform");
  assert.equal(await report.reduce(source), undefined);
  for (const id of ["", "a".repeat(31), "a".repeat(33), "A".repeat(32), "../record"]) {
    save.mock.mockImplementation(async () => id); assert.equal(await report.reduce(source), undefined);
  }
});
