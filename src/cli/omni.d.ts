// Only the protocol used by the optional CLI command. No external types are
// required to compile Lean or to consume its public declarations.
declare module "hugr-omni" {
  export interface Exit {
    readonly exitCode: number | null;
    readonly signal: string | null;
    readonly success: boolean;
  }
  export interface PipeChild<T> {
    readonly output: AsyncIterable<{ stream: "stdout" | "stderr"; data: T; lostBefore: number }>;
    readonly droppedBytes: { stdout: number; stderr: number };
    wait(): Promise<Exit>;
    stop(): Promise<Exit>;
  }
  export function spawn(program: string, args: string[], options: {
    text: false; stdin: "closed"; backpressure: true; signal: AbortSignal;
  }): PipeChild<Uint8Array>;
}
