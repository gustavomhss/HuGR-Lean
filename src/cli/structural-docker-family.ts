// Command metadata only. Never rewrite the producer invocation or relax
// native capture admission. Missing tokenizer must not enable old TSV.
import { tokenizeCommand } from "../core/command.js";
import { dockerPsProfile } from "../profiles/docker-ps.js";
export function dockerHybridCommand(command:string):string|undefined {
  const argv=tokenizeCommand(command);
  return argv&&dockerPsProfile.match(argv)?argv.join(" "):undefined;
}
