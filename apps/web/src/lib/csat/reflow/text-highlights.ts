// apps/web/src/lib/csat/reflow/text-highlights.ts
export interface TextRange { start: number; end: number }
/** Split without changing text or applying invalid/out-of-source positions. */
export function highlightParts(text: string, start: number, end: number, ranges: readonly TextRange[]): { start: number; text: string; marked: boolean }[] {
  const valid = ranges.filter(r => Number.isInteger(r.start) && Number.isInteger(r.end) && r.start >= 0 && r.end <= text.length && r.end > r.start && r.start < end && r.end > start)
  const cuts = [...new Set([start, end, ...valid.flatMap(r => [Math.max(start, r.start), Math.min(end, r.end)])])].sort((a, b) => a - b)
  return cuts.slice(0, -1).map((at, i) => ({ start: at, text: text.slice(at, cuts[i + 1]), marked: valid.some(r => r.start <= at && r.end >= cuts[i + 1]) }))
}
