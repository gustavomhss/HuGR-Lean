// Isolated report/recovery candidate. Not registered in the shell or CLI.
import { dirname, join } from "node:path";
import { RawStore, defaultRawDirectory } from "../raw/index.js";
import { decodeSqliteBytecode } from "../profiles/sqlite-bytecode.js";
import { selectSqliteBytecode, sqliteBytecodeSelectionCost } from "../profiles/sqlite-bytecode-selection.js";
import { recognizeSqliteBytecodeCommand } from "./sqlite-bytecode-admission.js";
import type { TerminalDocumentReport } from "./foreground-terminal.js";

export const sqliteBytecodeDocumentLimit = 1024 * 1024;
const idPattern = /^[a-f0-9]{32}$/u;
const footer = (id: string): string => "[full output: hugr-lean recall sqlite-bytecode:"+id+"]\n";
type Recovery = Pick<RawStore,"put"|"get">;

export function sqliteBytecodeRawDirectory(): string {
  return join(dirname(defaultRawDirectory()),"sqlite-bytecode");
}
export function sqliteBytecodeRecallId(receipt: string): string | undefined {
  const m=/^sqlite-bytecode:([a-f0-9]{32})$/u.exec(receipt);
  return m?.[0]===receipt?m[1]:undefined;
}

/** Full-document inverse. The last line is a separately validated local recall receipt;
 * the codec's original length and digest still validate all original bytes.
 */
export function recoverSqliteBytecodeDocument(document: string): string | undefined {
  if(Buffer.byteLength(document,"utf8")>sqliteBytecodeDocumentLimit||!document.endsWith("\n"))return;
  const last=document.lastIndexOf("\n",document.length-2);
  if(last<0)return;
  const tail=document.slice(last+1);
  const m=/^\[full output: hugr-lean recall sqlite-bytecode:([a-f0-9]{32})\]\n$/u.exec(tail);
  if(!m||m[0]!==tail)return;
  return decodeSqliteBytecode(document.slice(0,last+1));
}

/** Candidate only. A matching literal is NOT authorization to capture.
 * Future shared relay must independently prove producer identity, termination,
 * EOF, empty stderr, descriptor/transport ownership and cancellation.
 */
export function sqliteBytecodeShellReport(command: string, recovery?: Recovery): TerminalDocumentReport | undefined {
  const admission=recognizeSqliteBytecodeCommand(command);
  if(!admission)return;
  return {
    document:{maxBytes:sqliteBytecodeDocumentLimit,idleMs:2000,replyMs:12000},
    async reduce(original){
      try {
        if(Buffer.byteLength(original,"utf8")>sqliteBytecodeDocumentLimit)return;
        const selected=selectSqliteBytecode(original,admission.format);
        if(selected===undefined||decodeSqliteBytecode(selected)!==original)return;
        const bytes=Buffer.from(original,"utf8");
        const sourceCost=sqliteBytecodeSelectionCost(original);
        // A same-width placeholder permits a cheap byte-only rejection before storage.
        if(Buffer.byteLength(selected+footer("0".repeat(32)),"utf8")>=bytes.length)return;
        const store=recovery??new RawStore({directory:sqliteBytecodeRawDirectory()});
        const id=await store.put(original);
        if(!idPattern.test(id)||id.length!==32)return;
        const restored=await store.get(id);
        if(restored!==original||!Buffer.from(restored,"utf8").equals(bytes))return;
        const document=selected+footer(id);
        if(Buffer.byteLength(document,"utf8")>=bytes.length||
          sqliteBytecodeSelectionCost(document)>=sourceCost||
          recoverSqliteBytecodeDocument(document)!==original)return;
        return document;
      }catch{
        // No partial view or unavailable receipt can replace original output.
      }
    }
  };
}
