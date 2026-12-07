// Offline arithmetic over retained P13 provider receipts. Never estimates a new model's usage.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

export const INPUT_BASE_COMMIT = "aba5fee051248bf19d2fa72e22bdbf65e5d25888";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const RESULTS = "fixtures/observed-output/contract-p13/results-20261206";
export const BUDGET_INPUTS = Object.freeze([
  { file: `${RESULTS}/accounting.json`, sha256: "db1f2f6fa4d228cf134fc97dfdb33a6bb9c3d556af0a0bd7f4a4152b2049a424" },
  { file: `${RESULTS}/slot-ledger.json`, sha256: "ec805a06cbb89557455b31992449d51112bce191f715be0912c534cf86120141" },
]);
const CONDITIONS = ["native-current", "lean-current", "native-explicit", "lean-explicit"];
const METRICS = ["inputTokens", "outputTokens", "primaryTokens"];
const hash = value => createHash("sha256").update(value).digest("hex");
const total = rows => Object.fromEntries(METRICS.map(key => [key, rows.reduce((sum, row) => sum + row[key], 0)]));
const percent = (before, after) => 100 * (before - after) / before;

/** Includes every original slot, input system, cached input and full answer exactly once. */
export function budgetFromAccounting(accounting, ledger) {
  assert.equal(accounting.campaignID, "P13-20261206-contract-replication-1");
  assert.equal(ledger.campaignID, accounting.campaignID);
  assert.equal(ledger.executionCommit, accounting.executionCommit);
  assert.equal(ledger.originalReportSHA256, accounting.originalReportSHA256);
  assert.equal(accounting.completeSDKObservationForAllPlannedSlots, true);
  assert.equal(ledger.slots.length, 32);
  assert.equal(new Set(ledger.slots.map(row => row.workflowID)).size, 32);
  for (const row of ledger.slots) {
    assert(CONDITIONS.includes(row.condition));
    assert.equal(row.observationQualified, true);
    for (const key of METRICS) assert(Number.isSafeInteger(row[key]) && row[key] >= 0);
    assert.equal(row.inputTokens + row.outputTokens, row.primaryTokens);
  }
  const measured = Object.fromEntries(CONDITIONS.map(condition => {
    const rows = ledger.slots.filter(row => row.condition === condition);
    assert.equal(rows.length, 8);
    const counts = total(rows);
    for (const key of METRICS) assert.equal(counts[key], accounting.condition[condition][key]);
    return [condition, { workflows: rows.length, ...counts }];
  }));
  const combined = total(ledger.slots);
  for (const key of METRICS) assert.equal(combined[key], accounting.completeSDKUsage[key]);
  const contracts = Object.fromEntries(["current", "explicit"].map(contract => {
    const native = measured[`native-${contract}`], lean = measured[`lean-${contract}`];
    const singletonRows = ledger.slots.filter(row => row.condition === `lean-${contract}` && row.caseID === "case-4-no-gain");
    assert.equal(singletonRows.length, 2);
    const singleton = total(singletonRows);
    const targets = [40, 70, 90].map(reductionPercent => {
      // Integer arithmetic before floor, with totals far below Number.MAX_SAFE_INTEGER.
      const maxCompleteTokens = Math.floor(native.primaryTokens * (100 - reductionPercent) / 100);
      const inputBudgetWithObservedLeanOutput = maxCompleteTokens - lean.outputTokens;
      return {
        reductionPercent, maxCompleteTokens,
        additionalTokensToRemoveFromObservedLean: lean.primaryTokens - maxCompleteTokens,
        additionalReductionOfObservedLeanPercent: percent(lean.primaryTokens, maxCompleteTokens),
        inputBudgetWithObservedLeanOutput,
        inputOnlyFeasibleWithObservedLeanOutput: inputBudgetWithObservedLeanOutput >= 0,
        additionalInputReductionPercent: inputBudgetWithObservedLeanOutput < 0 ? null : percent(lean.inputTokens, inputBudgetWithObservedLeanOutput),
        inputBudgetForOtherSixWithObservedSingletonAndOutputs: inputBudgetWithObservedLeanOutput - singleton.inputTokens,
        minimumOutputReductionPercentEvenWithZeroInput: Math.max(0, percent(lean.outputTokens, maxCompleteTokens)),
        candidateMeetsTarget: null,
      };
    });
    return [contract, {
      native, historicalLean: lean, singletonIncluded: true,
      observedInputSaved: native.inputTokens - lean.inputTokens,
      observedOutputSaved: native.outputTokens - lean.outputTokens,
      observedCompleteReductionPercent: percent(native.primaryTokens, lean.primaryTokens),
      observedInputReductionPercent: percent(native.inputTokens, lean.inputTokens),
      observedLeanOutputSharePercent: 100 * lean.outputTokens / lean.primaryTokens,
      maxReductionIfAllInputVanishedPercent: percent(native.primaryTokens, lean.outputTokens),
      maxReductionWithZeroInputForOtherSixAndObservedSingletonPercent: percent(native.primaryTokens, lean.outputTokens + singleton.inputTokens),
      targets,
    }];
  }));
  return {
    schema: "named-fields-historical-token-budget-1",
    inputBaseCommit: INPUT_BASE_COMMIT,
    historicalCampaign: accounting.campaignID,
    executionCommit: accounting.executionCommit,
    metric: "Complete observed SDK input plus output tokens; each contract compared separately",
    thresholds: { minimumReductionPercent: 40, targetReductionPercent: [70, 90] },
    historicalProtocolThresholdPercent: 20,
    thresholdMeaning: "The user's 40% floor and 70–90% target govern future acceptance; P13's frozen historical gate is not rewritten.",
    measured, contracts,
    candidate: {
      completeProviderTokens: null, inputProviderTokens: null, outputProviderTokens: null,
      semanticAcceptance: null, meetsMinimum: null, meetsTarget: null,
      meaning: "No new provider execution is included. Byte sizes or a separate local tokenizer do not establish complete new provider usage or semantic quality.",
    },
    limits: [
      "Budgets use the retained P13 Native baselines and all eight workflows per contract, including singleton controls.",
      "A future changed task, contract, answer schema or request count requires an equivalent fresh baseline; these budgets are not its measured result.",
      "Cached input and reasoning details are inclusive subsets and must not be subtracted or added twice.",
      "Unknown P11/P12 usage remains unknown. No combined P11/P12/P13 total or independently billed amount is inferred.",
      "No bytes-to-tokens conversion, proxy tokenizer, semantic score or model-quality claim is produced by this arithmetic.",
    ],
  };
}

export async function historicalBudget(root = ROOT) {
  const inputs = await Promise.all(BUDGET_INPUTS.map(async pin => {
    const bytes = await readFile(path.join(root, pin.file));
    assert.equal(hash(bytes), pin.sha256, `Changed historical input: ${pin.file}`);
    return { pin: { ...pin, bytes: bytes.length }, data: JSON.parse(bytes) };
  }));
  assert.equal(inputs[0].data.slotLedgerSHA256, BUDGET_INPUTS[1].sha256);
  return { ...budgetFromAccounting(inputs[0].data, inputs[1].data), sourceFiles: inputs.map(input => input.pin) };
}

async function main() {
  const { values } = parseArgs({ options: { root: { type: "string" }, out: { type: "string" }, help: { type: "boolean" } } });
  if (values.help) {
    console.log("node scripts/observed-output/named-fields/budget.mjs [--root REPO] [--out NEW_FILE]\nOffline historical arithmetic only; no provider or tokenizer calls.");
    return;
  }
  const root = path.resolve(values.root ?? ROOT), report = await historicalBudget(root);
  const text = `${JSON.stringify(report, null, 2)}\n`;
  if (values.out) {
    const out = path.resolve(values.out), historical = path.join(root, "fixtures/observed-output") + path.sep;
    assert(!out.startsWith(historical) || out.startsWith(path.join(root, "fixtures/observed-output/named-fields") + path.sep), "Do not write into historical evidence directories");
    await writeFile(out, text, { flag: "wx" });
  } else process.stdout.write(text);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
