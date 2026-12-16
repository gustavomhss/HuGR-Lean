import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

// Qualification consumers must never fill or purge the user's recovery store.
// Give each timed call an empty store. Include store creation and verification
// in the timed path, but remove the temporary parent outside the measurement.
export function withRecoverySamples(createAfterHook, measure) {
  return withRecovery(({ raw }) => {
    let index = 0;
    return measure((input, output) =>
      createAfterHook({ raw: { directory: path.join(raw.directory, String(index++)) } })(input, output));
  });
}

export async function withRecovery(run) {
  const directory = await mkdtemp(path.join(tmpdir(), "lean-recovery-"));
  try { return await run({ raw: { directory } }); }
  finally { await rm(directory, { recursive: true, force: true }); }
}
