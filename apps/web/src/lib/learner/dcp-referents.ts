// apps/web/src/lib/learner/dcp-referents.ts
//
// 교재(은행) 지칭 · 문장 넣기 문항을 시험지 꼴로 보이게 하는 순수 함수(client/server 공용).
//
// 지칭(long_reference · 은행 판 · 2026-11-21 개발 DB 실측): payload `{passage, choices[5], stem_ko, referents:[{label:'(a)'…, expression}×5]}`
//   — choices 는 지문에서 그대로 따온 **구절**이고 그 안에 지칭어(expression)가 있다. answer_key `{answer:1..5, referents[5], rationale_ko}`.
//   묻는 말이 「밑줄 친 (a)~(e)」 인데 지문에 표시가 없으면 학습자가 구절을 눈으로 찾아야 한다(시험지보다 어렵다) →
//   지문 속 그 구절의 지칭어에 (a)~(e) 와 밑줄을 붙이고, 선택지는 「(a) her」 꼴로 보인다. 채점은 그대로 {choice} = answer.
// 문장 넣기(insert · 원장 길 문단 번호 900): 정답 자리는 1~5 뿐(bank-insert-drain · checkLedgerInsertItem) — 시험지처럼 ①~⑤ 다섯 자리만 연다.

export interface ReferentMark {
  label: string
  /** 지문에서 찾을 구절(선택지 원문) */
  phrase: string
  /** 구절 안에서 밑줄을 칠 지칭어 */
  expression: string
}

/** 원장 길 문장 넣기의 문단 번호(packages/library-pipeline ledger-line.LEDGER_INSERT_PARAGRAPH_IDX 와 같은 값) */
export const LEDGER_INSERT_PARAGRAPH_IDX = 900
export const INSERT_SLOT_LABELS = ['①', '②', '③', '④', '⑤'] as const

/** 원장 길 넣기 문항이 여는 자리 — 1..min(5, 남은 문장 수). 그 밖의 문항은 null(모든 자리) */
export function ledgerInsertSlots(paragraphIdx: number, remainingCount: number): number[] | null {
  if (paragraphIdx !== LEDGER_INSERT_PARAGRAPH_IDX || remainingCount < 1) return null
  return Array.from({ length: Math.min(5, remainingCount) }, (_, i) => i + 1)
}

const wordAt = (text: string, word: string): number => {
  const esc = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const m = new RegExp(`(^|[^A-Za-z])(${esc})(?=[^A-Za-z]|$)`).exec(text)
  return m ? m.index + m[1]!.length : -1
}

/**
 * 지칭 payload → 표시. 다섯이 다 성립할 때만(라벨 (a)~(e) 차례 · 구절이 지문에 차례대로 있음 · 지칭어가 구절 안에 낱말로 있음) 돌려준다.
 * 하나라도 어긋나면 null — 화면은 예전처럼 지문 · 선택지를 그대로 그린다(문항을 잃지 않는다).
 */
export function parseReferentMarks(passage: string, choices: string[], raw: unknown): ReferentMark[] | null {
  if (!Array.isArray(raw) || raw.length !== 5 || choices.length !== 5) return null
  const marks: ReferentMark[] = []
  let from = 0
  for (const [i, r] of (raw as Record<string, unknown>[]).entries()) {
    const label = typeof r?.label === 'string' ? r.label : ''
    const expression = typeof r?.expression === 'string' ? r.expression.trim() : ''
    const phrase = choices[i]!.trim()
    if (label !== `(${'abcde'[i]})` || !expression || !phrase) return null
    if (wordAt(phrase, expression) < 0) return null
    const at = passage.indexOf(phrase, from)
    if (at < 0) return null
    from = at + phrase.length
    marks.push({ label, phrase, expression })
  }
  return marks
}

export type MarkSegment = { text: string; mark: ReferentMark | null }

/**
 * 한 문단을 [평문 · 지칭어] 조각으로 — marks[start] 부터 차례로 찾는다. 찾은 개수를 함께 돌려줘 다음 문단이 이어 찾는다.
 * 지칭어만 밑줄 대상이고 구절의 나머지는 평문이다.
 */
export function splitByMarks(body: string, marks: readonly ReferentMark[], start: number): { segments: MarkSegment[]; next: number } {
  const segments: MarkSegment[] = []
  let cursor = 0
  let k = start
  while (k < marks.length) {
    const m = marks[k]!
    const at = body.indexOf(m.phrase, cursor)
    if (at < 0) break
    const off = wordAt(m.phrase, m.expression)
    const exprAt = at + off
    if (exprAt > cursor) segments.push({ text: body.slice(cursor, exprAt), mark: null })
    segments.push({ text: body.slice(exprAt, exprAt + m.expression.length), mark: m })
    cursor = exprAt + m.expression.length
    // 같은 구절 안에서 다음 구절을 찾지 않게 구절 끝까지 평문으로 넘긴다
    const phraseEnd = at + m.phrase.length
    if (phraseEnd > cursor) {
      segments.push({ text: body.slice(cursor, phraseEnd), mark: null })
      cursor = phraseEnd
    }
    k++
  }
  if (cursor < body.length) segments.push({ text: body.slice(cursor), mark: null })
  return { segments, next: k }
}
