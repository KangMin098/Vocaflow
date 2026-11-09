// apps/web/src/components/text-extract/__tests__/extraction-failure-messages.test.ts
// 단어 추출 패널의 실패 안내 — RPC · DB 오류 원문(error.message)을 학습자 화면(role=alert)에 싣지 않는다.
//   브라우저 마운트는 ExtractionPanel.context.test.tsx(Playwright)가 맡는다 — 여기서는 문구 계약과 결선만 본다.
// @vitest-environment node
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { EXTRACT_FAILED_MESSAGE, SAVE_FAILED_MESSAGE } from '@/lib/text-extract/messages'

const SRC = readFileSync(path.resolve(__dirname, '../ExtractionPanel.tsx'), 'utf8').replace(/\r\n/g, '\n')

describe('단어 추출 패널 — 실패 문구', () => {
  it('두 문구는 고정 한국어 한 줄이며 영문 오류 어휘가 없다', () => {
    for (const m of [EXTRACT_FAILED_MESSAGE, SAVE_FAILED_MESSAGE]) {
      expect(m).toMatch(/[가-힣]/)
      expect(m).not.toMatch(/failed|error|permission|constraint|violates|rpc/i)
    }
    expect(EXTRACT_FAILED_MESSAGE).not.toBe(SAVE_FAILED_MESSAGE)
  })

  it('추출 RPC 실패와 단어장 upsert 실패 모두 고정 문구를 쓰고 원문은 콘솔에만 남긴다', () => {
    const extract = SRC.slice(SRC.indexOf('if (rpcErr) {'), SRC.indexOf('// 원문에서 단어별 출현 문장 부착'))
    expect(extract).toContain('setError(EXTRACT_FAILED_MESSAGE)')
    expect(extract).toContain('console.error(')
    expect(extract).not.toContain('setError(rpcErr.message)')

    const save = SRC.slice(SRC.indexOf('if (insertErr) {'), SRC.indexOf('setSavedCount(count ?? rows.length)'))
    expect(save).toContain('setError(SAVE_FAILED_MESSAGE)')
    expect(save).toContain('console.error(')
    expect(save).not.toContain('setError(insertErr.message)')

    // 화면 어디서도 오류 객체의 message 를 안내 문구로 쓰지 않는다
    expect(SRC).not.toMatch(/setError\(\s*\w+(Err|Error)\.message\s*\)/)
  })
})
