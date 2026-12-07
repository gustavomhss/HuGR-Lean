// Pure closed selection guard for the separately preregistered nominal-v2 study.
// MIT donor: HuGR-Lean 425e7d850ff18c7b027a8e9dd0a750a651561649,
// scripts/observed-output/json-pack/readable-selection.mjs (unchanged view pins).
// Changes: symmetric system revision, new full-body pins and current Native pairing.
import protocol from "./nominal-protocol.json" with { type: "json" };
import { READABLE_PINS } from "./readable-selection.mjs";

export const NOMINAL_CAMPAIGN = "JSON-PACK-20261207-nominal-contract-v2-1";
export const NOMINAL_BASE = "425e7d850ff18c7b027a8e9dd0a750a651561649";
const need = (value, code) => { if (!value) throw new Error(code); };
const equal = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const freeze = value => { if (value && typeof value === "object") { for (const child of Object.values(value)) freeze(child); Object.freeze(value); } return value; };

need(protocol.schema === "json-pack-nominal-contract-v2-offline-proposal-1" && protocol.candidate === "nominal_v2" &&
  protocol.sourceCommit === NOMINAL_BASE && protocol.bodyPins.length === 8, "nominal_protocol_identity");
export const NOMINAL_SYSTEMS = freeze(protocol.systems);
export const NOMINAL_TOTALS = freeze(protocol.inputTotals);
export const NOMINAL_PINS = freeze(Object.fromEntries(Object.entries(READABLE_PINS).map(([caseID, old]) => {
  const contracts = {};
  for (const contract of ["current", "explicit"]) {
    const matches = protocol.bodyPins.filter(row => row.caseID === caseID && row.contract === contract);
    need(matches.length === 1, "nominal_protocol_case_inventory");
    const pin = matches[0];
    need(pin.historicalNativeRequestSHA256 === old.contracts[contract].nativeRequestSHA256 &&
      pin.nativeResultSHA256 === old.nativeResultSHA256 && pin.packResultSHA256 === old.sha256 &&
      pin.nativeRequestSHA256 !== pin.historicalNativeRequestSHA256, "nominal_protocol_preservation");
    contracts[contract] = pin;
  }
  return [caseID, { bytes: old.bytes, sha256: old.sha256, nativeResultSHA256: old.nativeResultSHA256, contracts }];
})));

/** Closed values are source-pinned independently of any submitted plan. */
export function assertNominalSelection(plan, benchmark) {
  need(plan.campaignID === NOMINAL_CAMPAIGN, "nominal_campaign");
  need(plan.policy?.selection === "defaultFull" && plan.policy.scope === "symmetric-contract-plus-result" &&
    plan.symmetricContractRevision === "nominal-v2", "nominal_selection");
  need(benchmark.defaultMode === "pack-7" && Array.isArray(benchmark.cases), "nominal_benchmark_mode");
  const cases = benchmark.cases.filter(row => row.family === "p13-copy");
  need(cases.length === 4 && new Set(cases.map(row => row.caseID)).size === 4, "nominal_case_inventory");
  for (const [caseID, pin] of Object.entries(NOMINAL_PINS)) {
    const row = cases.find(item => item.caseID === caseID), view = row?.result?.views?.["pack-7"];
    need(row?.result?.defaultMode === "pack-7" && view?.status === "reduced", "nominal_case_mode");
    need(view.bytes === pin.bytes && view.sha256 === pin.sha256 &&
      row.result.views.native.sha256 === pin.nativeResultSHA256, "nominal_view_pin");
    need(equal(Object.keys(view.options ?? {}).sort(), ["factorStrings", "openJsonStrings", "shareEqualSlots"]) &&
      Object.values(view.options).every(value => value === true), "nominal_view_options");
    need(view.preservation?.method === "independent-lexical-reconstruction" && view.preservation.byteExact === true &&
      view.preservation.reconstructedSHA256 === pin.nativeResultSHA256, "nominal_view_preservation");
  }
  need(Array.isArray(plan.slots) && plan.slots.length === 32, "nominal_slot_inventory");
  const totals = {};
  for (const slot of plan.slots) {
    const pin = NOMINAL_PINS[slot.caseID], contract = pin?.contracts?.[slot.contract];
    need(contract && ["native", "pack"].includes(slot.representation) && [1, 2].includes(slot.trial) &&
      slot.id === `jpn1-${slot.caseID}-${slot.representation}-${slot.contract}-${slot.trial}`, "nominal_slot_identity");
    const native = slot.representation === "native", prefix = native ? "native" : "pack";
    need(slot.resultVariant === (native ? "native" : "pack-7") &&
      slot.resultSHA256 === (native ? pin.nativeResultSHA256 : pin.sha256), "nominal_result_pin");
    need(slot.request?.sha256 === contract[prefix + "RequestSHA256"] &&
      slot.request?.bytes === contract[prefix + "RequestBytes"] &&
      slot.historicalNativeRequestSHA256 === contract.historicalNativeRequestSHA256 &&
      slot.pairedNativeRequestSHA256 === contract.nativeRequestSHA256, "nominal_full_body_pin");
    need(slot.systemSHA256 === contract.systemSHA256 && slot.promptSHA256 === contract[prefix + "UserSHA256"] &&
      equal(slot.systemVariants, NOMINAL_SYSTEMS), "nominal_symmetric_protocol_pin");
    need(slot.expectedInputTokens === contract[prefix + "InputTokens"], "nominal_input_pin");
    totals[slot.condition] = (totals[slot.condition] ?? 0) + slot.expectedInputTokens;
  }
  need(equal(Object.keys(totals).sort(), Object.keys(NOMINAL_TOTALS).sort()) &&
    Object.entries(NOMINAL_TOTALS).every(([key, value]) => totals[key] === value), "nominal_total_input_pin");
}
