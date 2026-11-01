// output/claude-team/flashcard-difficult-recall/harness/doubles/record-score.ts
// 명시적 점수 기록 이중 — 실제 useRecordGameScore 와 같은 「마운트당 1회」 의미로 호출만 센다(네트워크·저장 없음).
import { useEffect, useRef } from 'react'

declare global { interface Window { __scoreCalls: unknown[] } }

export function useRecordGameScore(input: unknown): void {
  const done = useRef(false)
  useEffect(() => {
    if (done.current || !input) return
    done.current = true
    window.__scoreCalls.push(input)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input !== null])
}
