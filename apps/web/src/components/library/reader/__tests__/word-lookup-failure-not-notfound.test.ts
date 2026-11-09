// apps/web/src/components/library/reader/__tests__/word-lookup-failure-not-notfound.test.ts
// 낱말 뜻 조회 실패는 「사전에 없는 단어예요」가 아니다 — 창 폭(lg 미만) · 호출 화면(desktopLearner)과 무관하게 실패 안내 + 다시 불러오기.
//   브라우저 동작(초점 · 재시도)은 word-lookup-retry-focus.test.tsx(Playwright)가 맡는다 — 여기서는 분기 결선만 본다.
// @vitest-environment node
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

const SRC = readFileSync(path.resolve(__dirname, '../WordLookupPopover.tsx'), 'utf8').replace(/\r\n/g, '\n')

describe('WordLookupPopover — 조회 실패 분기', () => {
  it('실패 분기는 desktopLearner · 뷰포트 조건 없이 하나이며 NotFoundBody 를 그리지 않는다', () => {
    const failed = SRC.slice(SRC.indexOf(') : failed ? ('), SRC.indexOf(') : result?.found && isSuggestion ? ('))
    expect(failed.length).toBeGreaterThan(0)
    expect(failed).toContain('data-word-lookup="failed"')
    expect(failed).toContain('뜻을 불러오지 못했어요')
    expect(failed).toContain('뜻 다시 불러오기')
    expect(failed).not.toContain('<NotFoundBody')
    expect(failed).not.toContain('lg:hidden')
    expect(failed).not.toContain('hidden lg:block')
    expect(SRC).not.toContain('failed && desktopLearner')
  })

  it('「사전에 없는 단어예요」는 조회가 끝나고 결과가 없을 때(마지막 분기)만 그린다', () => {
    expect(SRC.match(/<NotFoundBody \/>/g)?.length).toBe(1)
    expect(SRC.indexOf('<NotFoundBody />')).toBeGreaterThan(SRC.indexOf(") : result?.matchVia === 'proper_noun' ? ("))
  })
})
