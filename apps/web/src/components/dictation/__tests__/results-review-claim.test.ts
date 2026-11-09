// apps/web/src/components/dictation/__tests__/results-review-claim.test.ts
// 받아쓰기 결과 화면은 FSRS 반영 ACK 를 받지 않는다(persist.complete 의 flush 결과는 화면에 오지 않고, 단어장에 없는 단어는 서버가 적용 없이 건너뛴다).
// 그래서 「복습에 반영됐다 · 간격이 늘었다」고 단정하지 않는다 — 보낸 사실과 반영 조건만 말한다.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const src = fs.readFileSync(path.resolve(__dirname, '../DictationResultsClient.tsx'), 'utf8')

describe('받아쓰기 결과 — 복습 반영 단정 금지', () => {
  it('확인 없는 저장 완료 문구를 쓰지 않는다', () => {
    expect(src).not.toContain('복습에 반영된 단어')
    expect(src).not.toContain('복습 간격이 늘었고')
  })
  it('반영 조건(저장 확인 · 내 단어장)을 말한다', () => {
    expect(src).toContain('복습으로 보낸 단어')
    expect(src).toContain('저장이 확인된 내 단어장 단어만 다음 복습 간격에 반영돼요.')
  })
})
