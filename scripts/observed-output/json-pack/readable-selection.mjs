// Closed campaign selection guard; no I/O, credentials, model or producer calls.
// MIT donor: HuGR-Lean 54b317de6e4137e100a25add570a3b53f364dd00.
// Pins independently transcribed from the immutable qualification archive
// e76231d00709d1576e0f8dddd02f1daed5a6d928f197680bcdf3de7a7a289e49.
// Native bodies are unchanged; Pack body pins replace only result with pack-7.
export const READABLE_CAMPAIGN = "JSON-PACK-20261207-readable-defaultfull-1";
export const READABLE_BASE = "54b317de6e4137e100a25add570a3b53f364dd00";
const need = (value, code) => { if (!value) throw new Error(code); };
const equal = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const freeze = value => { if (value && typeof value === "object") { for (const child of Object.values(value)) freeze(child); Object.freeze(value); } return value; };
export const READABLE_PINS = freeze({
  "case-1-versions": {
    "bytes": 4044,
    "sha256": "cb9c05b17d1ef8906ad14be30bee07f7247929f249589ddb70a9caba875207c5",
    "nativeResultSHA256": "cd472c56aa104a09859d4e1140594e8ff660a7091bc10c9c89cba0f41949b182",
    "contracts": {
      "current": {
        "nativeRequestSHA256": "88e4a94c92c448b33fdfe01b5d75b8cdfa4b2cd9f100450c4dc08e76880d8ea1",
        "packRequestSHA256": "515ee096b92a50858a8ab5964f3cf6929ff7b1b5c0f4df659cd9a029d64ee645",
        "nativeInputTokens": 6569,
        "packInputTokens": 1939
      },
      "explicit": {
        "nativeRequestSHA256": "bf1876563ba22d8f350da5ca6dec432f3b869893d0a62e5aae5ef97e30c09456",
        "packRequestSHA256": "6b590dd0e5f4f47b89ee55d1b7df67aca165903c263d6a9a957c9153b26ef77a",
        "nativeInputTokens": 6679,
        "packInputTokens": 2049
      }
    }
  },
  "case-2-partial-fanout": {
    "bytes": 3146,
    "sha256": "cd33a8aa97fb820d49c7d624a4d47cf0375d213fa3d317fa48b194ed3a7535c1",
    "nativeResultSHA256": "992d545a09184a342ee396a2bfe0ddcfe2ab79375726525c904a0f54c8efbac6",
    "contracts": {
      "current": {
        "nativeRequestSHA256": "97c0d9ed7320e8007e2810d22556ac51e2383ef44b614c014c61162a6d66fbb3",
        "packRequestSHA256": "058500523ce0aa16979eb63d79b5011fa8198fb507f95de0a7db40d2da6b9bef",
        "nativeInputTokens": 2129,
        "packInputTokens": 1424
      },
      "explicit": {
        "nativeRequestSHA256": "6b5305b94f82ab8b8fc34db77ae56f199c51f5eb0710a3d3f064b713635fdb8d",
        "packRequestSHA256": "e1660f7d9e466482b5bfd119e730ed505f29798f7434cbaf7c99986c1b9d943e",
        "nativeInputTokens": 2239,
        "packInputTokens": 1534
      }
    }
  },
  "case-3-unrelated-equal": {
    "bytes": 3339,
    "sha256": "cba828ef70ebf34b099fea5764bd489541036a60930bc09c227182aa77d59be0",
    "nativeResultSHA256": "b5fa6658e2e92c29c13702582f38cb69290c94ce0f1728c908c3fabf729bf5c8",
    "contracts": {
      "current": {
        "nativeRequestSHA256": "9617a4afcfa243f6c4974aa4601f614e560e9cc1b8ded56b80a4e88c86fe9a59",
        "packRequestSHA256": "8b7a28984ee7a97446126b8ef194bd2d32ac84930a5e55b9dd2af63010d4ff24",
        "nativeInputTokens": 2715,
        "packInputTokens": 1462
      },
      "explicit": {
        "nativeRequestSHA256": "7da2d1a691fda0c2a6548cbb39f5322f09c6f6ec4fc3a7347b58c24234b47d08",
        "packRequestSHA256": "7187d5880839adf5cd8b00d78219bec5f86a4624e10469e2428cd61c065eec64",
        "nativeInputTokens": 2825,
        "packInputTokens": 1572
      }
    }
  },
  "case-4-no-gain": {
    "bytes": 2101,
    "sha256": "b358c4ce8db955b90c3986198d88c2d6317f81515170e5592a4c5d79c6f1197d",
    "nativeResultSHA256": "592c92cd86a9d01e99d0d2c7732d8fef14f6a96cb9132b12dab715d0bfd22e60",
    "contracts": {
      "current": {
        "nativeRequestSHA256": "57bad7ef1a31a5244e8aec2c25a1038450fc750d287c006946d8673953670946",
        "packRequestSHA256": "dc935678cf4ec583bd5f8458e995b5d0671c90dd2aa9e305062b6b6df6d103eb",
        "nativeInputTokens": 1140,
        "packInputTokens": 1017
      },
      "explicit": {
        "nativeRequestSHA256": "2d255f51ceb174f1befc6bd1f996196775caa38ff55f53ce9f96d4f0cf95e4a9",
        "packRequestSHA256": "c76a37e3f50adf0f5398389bcd4be9ca406091612223ac8c53634d016e8af09f",
        "nativeInputTokens": 1250,
        "packInputTokens": 1127
      }
    }
  }
});

/** Require the already-qualified fixed presentation, including full request bodies. */
export function assertReadableSelection(plan, benchmark) {
  need(plan.campaignID === READABLE_CAMPAIGN, "readable_campaign");
  need(plan.policy?.selection === "defaultFull" && plan.policy.scope === "result-only", "readable_selection");
  need(benchmark.defaultMode === "pack-7" && Array.isArray(benchmark.cases), "readable_benchmark_mode");
  const cases = benchmark.cases.filter(row => row.family === "p13-copy");
  need(cases.length === 4 && new Set(cases.map(row => row.caseID)).size === 4, "readable_case_inventory");
  for (const [caseID, pin] of Object.entries(READABLE_PINS)) {
    const row = cases.find(item => item.caseID === caseID), view = row?.result?.views?.["pack-7"];
    need(row?.result?.defaultMode === "pack-7" && view?.status === "reduced", "readable_case_mode");
    need(view.bytes === pin.bytes && view.sha256 === pin.sha256 &&
      row.result.views.native.sha256 === pin.nativeResultSHA256, "readable_view_pin");
    need(equal(Object.keys(view.options ?? {}).sort(), ["factorStrings", "openJsonStrings", "shareEqualSlots"]) &&
      Object.values(view.options).every(value => value === true), "readable_view_options");
    need(view.preservation?.method === "independent-lexical-reconstruction" && view.preservation.byteExact === true &&
      view.preservation.reconstructedSHA256 === pin.nativeResultSHA256, "readable_view_preservation");
  }
  need(Array.isArray(plan.slots) && plan.slots.length === 32, "readable_slot_inventory");
  for (const slot of plan.slots) {
    const pin = READABLE_PINS[slot.caseID], contract = pin?.contracts?.[slot.contract];
    need(contract && ["native", "pack"].includes(slot.representation) && [1, 2].includes(slot.trial) &&
      slot.id === `jpr1-${slot.caseID}-${slot.representation}-${slot.contract}-${slot.trial}`, "readable_slot_identity");
    const native = slot.representation === "native";
    need(slot.resultVariant === (native ? "native" : "pack-7") &&
      slot.resultSHA256 === (native ? pin.nativeResultSHA256 : pin.sha256), "readable_result_pin");
    need(slot.request?.sha256 === (native ? contract.nativeRequestSHA256 : contract.packRequestSHA256) &&
      slot.historicalNativeRequestSHA256 === contract.nativeRequestSHA256, "readable_full_body_pin");
    need(slot.expectedInputTokens === (native ? contract.nativeInputTokens : contract.packInputTokens), "readable_input_pin");
  }
}
