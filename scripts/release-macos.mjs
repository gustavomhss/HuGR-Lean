import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

// Only a previous hosted allocation failure can select Intel. A fresh
// dispatch on the same tag can recover without moving or replacing it.
export function capacityFallback(api, current) {
  const previous = api("actions/workflows/release.yml/runs?per_page=5")
    .workflow_runs.find(run => run.run_number === current - 1);
  if (previous?.conclusion !== "failure" || !/^v\d+\.\d+\.\d+$/.test(previous.head_branch)) return false;
  const { jobs, total_count } = api(`actions/runs/${previous.id}/jobs?per_page=100`);
  if (jobs.length !== total_count) return false;
  const blocked = jobs.filter(job => !["success", "skipped"].includes(job.conclusion));
  const [mac] = blocked;
  if (blocked.length !== 1 || mac.name !== "check / general (macos-latest)" ||
      mac.conclusion !== "cancelled" || mac.runner_name !== "" || mac.steps?.length !== 0 ||
      mac.labels?.length !== 1 || mac.labels[0] !== "macos-latest") return false;
  const notes = api(`check-runs/${mac.id}/annotations`);
  return notes.some(n => n.message.includes("not acquired by Runner of type hosted")) &&
    notes.some(n => n.message.includes("capacity constraints") && n.message.includes("macOS arm64"));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const api = path => JSON.parse(execFileSync("gh", ["api", "repos/" + process.env.GITHUB_REPOSITORY + "/" + path],
    { encoding: "utf8", timeout: 30000 }));
  let intel = false;
  try {
    intel = capacityFallback(api, Number(process.env.GITHUB_RUN_NUMBER));
  } catch {
    console.error("Missing allocation evidence. Keeping macos-latest.");
  }
  console.error("macOS release runner:", intel ? "macos-15-intel" : "macos-latest");
  console.log("intel=" + intel);
}
