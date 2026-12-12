// apps/web/src/components/csat/lecture/__tests__/guide-lines.test.ts
//
// 검수 묶음6 ③④ — 자막 한 줄이 12자 미만 조각으로 끊기지 않는다(글자는 그대로) · 화면에 나가는 자막은 높임으로 통일.
import { describe, expect, it } from 'vitest'

import { lectureL0, lectureL1, lectureL2, lectureL3, lectureL4, lectureL5, lectureL6, lectureL7 } from '@/lib/csat/lecture/guide-scripts'
import type { GuideLecture } from '@/lib/csat/lecture/types'
import { cueLines, MIN_LINE_CHARS } from '../GuideLecturePlayer'

const all: GuideLecture[] = [
  lectureL0(), lectureL1(3, 14), lectureL1(3, null), lectureL2(),
  lectureL3({ stable: 6, missing: 13, cellId: 'c', cellName: '빈칸 · 함축 추론 · 난도 3', sheets: 3, n: 5, correct: 1, short: false, points: 4, recentCorrect: 1 }),
  lectureL3({ stable: 6, missing: 1, cellId: 'c', cellName: '빈칸', sheets: 1, n: 2, correct: 2, short: true, points: null, recentCorrect: null }),
  lectureL4({ total: 2, correct: 1 }), lectureL5('insert', null)!,
  lectureL6({ cellId: 'c', cellName: '빈칸', weeksDone: 2, newN: 3, newCorrect: 1 }), lectureL7('two_in_row'), lectureL7(null),
]

describe('자막 줄', () => {
  it('짧은 조각은 다음 문장과 한 줄 — 글자는 그대로', () => {
    const cue = all[4].cues[3]
    const lines = cueLines(cue)
    expect(lines[0].startsWith('하나. ')).toBe(true)
    expect(lines.join(' ').replace(/\s+/g, '')).toBe(cue.segments.map((g) => g.text).join('').replace(/\s+/g, ''))
  })

  it('모든 강의의 모든 줄이 12자 이상(큐 전체가 짧은 경우만 예외)', () => {
    for (const lec of all) for (const c of lec.cues) {
      const lines = cueLines(c)
      if (lines.length > 1) for (const l of lines) expect(l.length, `${lec.id}: ${l}`).toBeGreaterThanOrEqual(MIN_LINE_CHARS)
    }
  })

  it('반말 말끝이 화면 자막에 없다(따옴표 안 속말은 제외)', () => {
    const BANMAL = /(아니야|거야|이야|해\.|돼\.|봐\.|몰라\.|달라\.|있어\.|맞아\?|커\.|그래\.|찍어\.|줘\.|간다\.|한다\?|봐 봐)/
    for (const lec of all) {
      for (const t of [...lec.cues.flatMap((c) => c.segments.map((g) => g.text)), lec.refrain]) {
        const spoken = t.replace(/「[^」]*」/g, '')
        expect(spoken, `${lec.id}: ${t}`).not.toMatch(BANMAL)
      }
    }
  })
})
