import { decodeJsonReferences } from "./kubectl-pods-json-codec.js";
import { buildKubectlPodsJson } from "./kubectl-pods-json-view.js";
import { safeJsonText } from "./kubectl-pods-json-model.js";

export { kubectlPodsJsonRecoveryLimit } from "./kubectl-pods-json-model.js";

/** No I/O: validate all reconstructed bytes and the complete visible index before return. */
export function decodeKubectlPodsJson(document: string): string | undefined {
  if (!safeJsonText(document)) return;
  // A terminal may translate every display LF to CRLF. The display contains no
  // literal newlines inside JSON strings; the original's independent layout tag
  // retains its exact LF/CRLF bytes. Reject mixed or stray display CR bytes.
  if (document.includes("\r")) {
    if (/\r(?!\n)|(?<!\r)\n/u.test(document)) return;
    document = document.replace(/\r\n/gu, "\n");
  }
  const original = decodeJsonReferences(document);
  if (original === undefined || buildKubectlPodsJson(original)?.text !== document) return;
  return original;
}
