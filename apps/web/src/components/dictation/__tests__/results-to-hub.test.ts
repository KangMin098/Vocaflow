// apps/web/src/components/dictation/__tests__/results-to-hub.test.ts
// 받아쓰기를 끝낸 뒤 오늘의 흐름(/hub)으로 가는 길이 결과 화면에 있다 — 받아쓰기 홈 · 통계만 있으면 계획의 다음 블록으로 못 간다.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

describe('DictationResultsClient — 오늘 학습으로', () => {
  it('/hub 링크가 결과 행동 묶음에 있다', () => {
    const c = readFileSync(join(__dirname, '../DictationResultsClient.tsx'), 'utf8').replace(/\r\n/g, '\n')
    expect(c).toMatch(/href="\/hub"\s*\n\s*data-testid="dictation-to-hub"/)
    expect(c).toContain('오늘 학습으로')
  })
})
