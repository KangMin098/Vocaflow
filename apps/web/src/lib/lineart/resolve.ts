// apps/web/src/lib/lineart/resolve.ts
// 작업 L — 라인아트 스펙 줄(DB 문장 인덱스) → 읽기 화면 문장 id.
//
// 스펙의 lines[].sentence 는 library_chapters_master.sentence_offsets 의 순번(DB 문장)이다. 읽기 화면은 같은 본문을
// text-content-helpers 의 분할로 다시 나눠 0부터 번호를 매기므로(장 표식 문단 제외) 둘이 다르다.
// 규칙: DB 문장 k 의 시작 오프셋을 품은 화면 문장. 시작이 장 표식 · 공백 등 화면 문장 밖이면 [off_k, off_k+1) 안에서
//       처음 시작하는 화면 문장. 각 줄의 anchor(문장 첫머리)가 그 화면 문장 첫머리와 맞는지 확인한다 — 어긋나면 문제로 돌려준다.
// 순수 함수 — 서버 API 가 쓰고, lineForSentence 는 화면이 쓴다.

export type ReaderSpan = { id: number; start: number; end: number; text: string }
type ReaderParagraph = { sentences: Array<{ id: number; parts: Array<{ text: string }> }> }

/** 화면 문장들이 본문 어디에 있는지 — 문장은 읽는 순서라 앞에서부터 차례로 찾는다. 못 찾으면 그 문장은 빠진다. */
export function locateReaderSentences(content: string, paragraphs: ReadonlyArray<ReaderParagraph>): ReaderSpan[] {
  const spans: ReaderSpan[] = []
  let cursor = 0
  for (const p of paragraphs) {
    for (const s of p.sentences) {
      const text = s.parts.map((pt) => pt.text).join('')
      if (!text) continue
      const at = content.indexOf(text, cursor)
      if (at < 0) continue
      spans.push({ id: s.id, start: at, end: at + text.length, text })
      cursor = at + text.length
    }
  }
  return spans
}

/** 첫머리 비교용 — 여는 따옴표 · 공백 제거, 공백 하나로, 소문자 */
export function normalizeHead(s: string): string {
  return s.replace(/^[\s"'“‘(\[]+/, '').replace(/\s+/g, ' ').toLowerCase()
}

export type ResolveResult = { lineStarts: number[]; problems: string[] }

/**
 * 스펙 줄마다 화면 문장 id. problems 가 비어 있어야 화면에 쓴다(하나라도 있으면 그림이 엉뚱한 문장을 따라간다).
 */
export function resolveLineStarts(
  lines: ReadonlyArray<{ sentence: number; anchor?: string }>,
  content: string,
  sentenceOffsets: ReadonlyArray<number>,
  spans: ReadonlyArray<ReaderSpan>,
): ResolveResult {
  const problems: string[] = []
  const lineStarts: number[] = []
  let prev = -1
  lines.forEach((ln, i) => {
    const off = sentenceOffsets[ln.sentence]
    if (off === undefined) { problems.push(`줄 ${i}: DB 문장 ${ln.sentence} 없음(문장 ${sentenceOffsets.length}개)`); lineStarts.push(-1); return }
    const next = sentenceOffsets[ln.sentence + 1] ?? content.length
    const span = spans.find((s) => s.start <= off && off < s.end) ?? spans.find((s) => s.start >= off && s.start < next)
    if (!span) { problems.push(`줄 ${i}: DB 문장 ${ln.sentence}(오프셋 ${off})에 맞는 화면 문장 없음`); lineStarts.push(-1); return }
    if (ln.anchor && !normalizeHead(span.text).startsWith(normalizeHead(ln.anchor))) {
      problems.push(`줄 ${i}: anchor 「${ln.anchor}」 ≠ 화면 문장 ${span.id} 「${span.text.slice(0, 40)}」`)
    }
    if (span.id <= prev) problems.push(`줄 ${i}: 화면 문장 ${span.id} 가 앞 줄(${prev})보다 뒤가 아님`)
    prev = Math.max(prev, span.id)
    lineStarts.push(span.id)
  })
  return { lineStarts, problems }
}

/** 화면 문장 id → 스펙 줄. 그 문장 이전에 시작한 마지막 줄(첫 줄 앞이면 0). lineStarts 는 증가 순. */
export function lineForSentence(lineStarts: ReadonlyArray<number>, sentenceId: number): number {
  let lo = 0, hi = lineStarts.length - 1, ans = 0
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (lineStarts[mid]! <= sentenceId) { ans = mid; lo = mid + 1 } else hi = mid - 1
  }
  return ans
}

/** 줄 → 그 줄이 시작하는 화면 문장 id(패널 이전/다음 단추가 본문을 같이 옮길 때) */
export function sentenceForLine(lineStarts: ReadonlyArray<number>, line: number): number {
  return lineStarts[Math.max(0, Math.min(lineStarts.length - 1, line))] ?? 0
}
