// apps/web/src/components/csat/theater/judge-paper-pick.ts
//
// 2차 ③(2026-11-22) — 판단 단계에서 문제지(지문) 위 문장을 직접 눌러 근거 문장을 고른다.
// 문제지는 자기 문장 경계(splitSentences)로 단추를 만들고, 서버 문장 지도(골격)는 길이열만 있다.
// 누른 범위가 골격의 몇 번째 문장인지 `paperSentenceRanges` 의 역으로 찾는다 — 가장 많이 겹치는 골격 문장. 못 찾으면 null.
// 순수 함수 · 정답과 무관하다(정답 · 근거 번호는 제출 응답으로만 온다).
import { paperSentenceRanges } from '@/lib/csat/attempts/paper-ranges'

export function skeletonSentenceForRange(passage: string | null | undefined, skeletonChars: readonly number[], range: { start: number; end: number }): number | null {
  if (!passage || !skeletonChars.length) return null
  let best: number | null = null
  let bestOverlap = 0
  for (let i = 0; i < skeletonChars.length; i++) {
    for (const r of paperSentenceRanges(passage, skeletonChars, [i])) {
      const overlap = Math.min(r.end, range.end) - Math.max(r.start, range.start)
      if (overlap > bestOverlap) {
        bestOverlap = overlap
        best = i
      }
    }
  }
  return best
}

/** 판단 칸의 문장 고르기 방식 — 문제지 위(ready) · 여는 중(loading) · 막대(문제지 없음) */
export type JudgePickMode = 'paper' | 'loading' | 'bars'

export function judgePickMode(v2: boolean, paperStatus: 'loading' | 'missing' | 'unreadable' | 'ready' | null | undefined): JudgePickMode {
  if (!v2 || paperStatus == null) return 'bars'
  if (paperStatus === 'ready') return 'paper'
  if (paperStatus === 'loading') return 'loading'
  return 'bars'
}

/** 판단 칸에 넘길 문제지 상태 — 글자는 읽었어도 좁은 화면에서 접혀 안 보이면 문제지 위에서 고를 수 없으니 막대로(「문제지를 열면…」 한 줄) */
export function judgePaperStatus(status: 'loading' | 'missing' | 'unreadable' | 'ready', shown: boolean): 'loading' | 'missing' | 'unreadable' | 'ready' {
  return status === 'ready' && !shown ? 'missing' : status
}
