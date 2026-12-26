export type TapReport = {
  output: string; header: string; footer: string; blocks: string[]; failureBlocks: string[];
  passBlocks: string[]; passNames: string[]; omitted: string;
};
export type TapReportOptions = {
  count?: number; failures?: number[]; stem?: string; diagnosticPadding?: string;
  firstPassDurationPadding?: string; newline?: string; finalNewline?: boolean;
};
export type TapCase = Partial<TapReport> & {
  id: string; output: string; exit: number | undefined; expected: "unchanged" | "summarized";
  metadata?: Record<string, unknown>;
};
export function utf8Bytes(text: string): number;
export function makeTapReport(options?: TapReportOptions): TapReport;
export function expandPinnedCapture(raw: string, extraPasses?: number): string;
export function tapEconomicsCases(raw: string): TapCase[];
export function compactPassIdentities(raw: string): string;
