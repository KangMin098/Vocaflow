// apps/web/src/components/diagnostic/__tests__/diagnostic-unknown-words.test.tsx
// T-0332 — 진단 결과의 「내가 모른다고 답한 단어」. 순수 결합(question_id 정확 일치 · knew === false)과 실제 컴포넌트 렌더를 고정한다.
// vitest 는 node 환경이라 효과 · 클릭이 돌지 않는다 — 시작 → 제출 → 결과 → 펼침 · 새 진단 · 계정 전환은
// PC 하네스(output/claude-team/diagnostic-unknown-words)가 실제 DiagnosticClient 로 잰다.
import fs from 'node:fs'
import path from 'node:path'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { wordVaultSearchHref } from '@/lib/dictation/word-vault-link'

import { DiagnosticUnknownWords, UnknownWordList, selfReportedUnknownWords } from '../DiagnosticUnknownWords'

const q = (id: unknown, word: unknown) => ({ id, word, target_v_level: 1, target_track_level: null, display_order: 0 })
const r = (question_id: unknown, knew: unknown) => ({ question_id, knew })
const words = (qs: unknown, rs: unknown) => {
  const v = selfReportedUnknownWords(qs, rs)
  return v.ok ? v.words.map((w) => w.word) : null
}

/** 화면은 「확인 불가」 · 개수 없음 — 「없어요」라고 말하지 않는다 */
function unavailable(qs: unknown, rs: unknown) {
  const h = renderToString(<DiagnosticUnknownWords sourceKey={1} questions={qs} responses={rs} />)
  expect(h).toContain('응답 기록을 확인할 수 없어')
  expect(h).not.toContain('없어요')
  expect(h).not.toMatch(/\d+개/)
}

describe('selfReportedUnknownWords — 순수 결합', () => {
  it('문항 순서 · knew === false 만 · 응답 순서와 무관', () => {
    const qs = [q('a', 'alpha'), q('b', 'bravo'), q('c', 'charlie')]
    expect(words(qs, [r('c', false), r('b', true), r('a', false)])).toEqual(['alpha', 'charlie'])
  })
  it('검색 경로는 기존 helper 그대로(인코딩 포함)', () => {
    const v = selfReportedUnknownWords([q('a', ' well-being & co ')], [r('a', false)])
    expect(v).toEqual({ ok: true, words: [{ word: 'well-being & co', href: wordVaultSearchHref('well-being & co') }] })
  })
  it('빈 · 없는 ID, 빈 낱말, 문자열 아닌 knew 는 버린다', () => {
    const qs = [q('', 'empty'), q(undefined, 'none'), q('  ', 'blank'), q('w', '   '), q('n', 42), q('k', 'kilo')]
    const rs = [r('', false), r(undefined, false), r('  ', false), r('w', false), r('n', false), r('k', 'false'), r('k', 0)]
    expect(words(qs, rs)).toBeNull()
  })
  it('같은 ID 문항이 둘이면(모호) 그 ID 는 빠진다', () => {
    expect(words([q('a', 'alpha'), q('a', 'other'), q('b', 'bravo')], [r('a', false), r('b', false)])).toEqual(['bravo'])
  })
  it('서로 다른 중복 응답은 빠지고, 같은 값 중복은 하나', () => {
    const qs = [q('a', 'alpha'), q('b', 'bravo')]
    expect(words(qs, [r('a', false), r('a', true), r('b', false), r('b', false)])).toEqual(['bravo'])
  })
  it('보이는 표면이 같으면 처음 것 하나', () => {
    expect(words([q('a', 'void'), q('b', ' void '), q('c', 'Void')], [r('a', false), r('b', false), r('c', false)])).toEqual(['void', 'Void'])
  })
  it('없음 아님 — 답 없는 현재 문항', () => {
    expect(selfReportedUnknownWords([q('a', 'alpha'), q('b', 'bravo')], [r('a', true)])).toEqual({ ok: false })
    unavailable([q('a', 'alpha'), q('b', 'bravo')], [r('a', true)])
  })
  it('없음 아님 — 다른 진단 ID 응답뿐', () => {
    expect(selfReportedUnknownWords([q('a', 'alpha')], [r('zzz', false)])).toEqual({ ok: false })
    unavailable([q('a', 'alpha')], [r('zzz', false)])
  })
  it('없음 아님 — 깨진 knew', () => {
    expect(selfReportedUnknownWords([q('a', 'alpha')], [r('a', 'false')])).toEqual({ ok: false })
    unavailable([q('a', 'alpha')], [r('a', 'false')])
  })
  it('모두 알아요(정상 묶음) → ok · 빈 목록', () => {
    expect(selfReportedUnknownWords([q('a', 'alpha'), q('b', 'bravo')], [r('b', true), r('a', true), r('a', true)])).toEqual({ ok: true, words: [] })
    const h = renderToString(<DiagnosticUnknownWords sourceKey={1} questions={[q('a', 'alpha'), q('b', 'bravo')]} responses={[r('b', true), r('a', true)]} />)
    expect(h).toContain('「모릅니다」로 답한 단어가 없어요')
    expect(h).not.toContain('응답 기록을 확인할 수 없어')
  })
  it('묶음이 없거나 깨졌으면 ok:false(개수를 짐작하지 않는다)', () => {
    for (const [qs, rs] of [[null, []], [[], [r('a', false)]], [[q('a', 'alpha')], []], ['x', [r('a', false)]], [[q('a', 'alpha')], { 0: r('a', false) }]] as const)
      expect(selfReportedUnknownWords(qs, rs)).toEqual({ ok: false })
  })
  it('null · 원시값 항목이 섞여도 던지지 않는다', () => {
    expect(words([null, 3, q('a', 'alpha')], [null, 'x', r('a', false)])).toEqual(['alpha'])
  })
})

describe('DiagnosticUnknownWords — 실제 렌더', () => {
  const QS = [q('a', 'resilient'), q('b', 'void')]
  it('기본은 접힘 — 개수 · 이름 있는 펼침 단추 · 링크 없음 · 자기 응답 문구', () => {
    const h = renderToString(<DiagnosticUnknownWords sourceKey={1} questions={QS} responses={[r('a', false), r('b', false)]} />)
    expect(h).toContain('aria-expanded="false"')
    expect(h).toContain('aria-controls="diag-unknown-list-1"')
    expect(h).toContain('2개 단어 보기')
    expect(h).toContain('내 응답')
    expect(h).toContain('측정된 실력이 아니에요')
    expect(h).not.toContain('/wordvault/browse')
    expect(h).not.toMatch(/정답률|오답 단어|숙달/)
  })
  it('모두 앎 → 사실대로 없음 문구 · 단추 · 링크 없음', () => {
    const h = renderToString(<DiagnosticUnknownWords sourceKey={1} questions={QS} responses={[r('a', true), r('b', true)]} />)
    expect(h).toContain('「모릅니다」로 답한 단어가 없어요')
    expect(h).not.toContain('aria-expanded')
    expect(h).not.toContain('/wordvault/browse')
  })
  it('깨진 묶음 → 개수 없이 확인 불가 문구', () => {
    const h = renderToString(<DiagnosticUnknownWords sourceKey={1} questions={QS} responses={null} />)
    expect(h).toContain('응답 기록을 확인할 수 없어')
    expect(h).not.toMatch(/\d+개/)
  })
  it('펼친 목록 — 순서 · 이스케이프된 helper 경로 · 정직한 라벨 · 44px · 보이는 초점', () => {
    const v = selfReportedUnknownWords([q('a', '<b>x</b>"'), q('b', 'void')], [r('a', false), r('b', false)])
    if (!v.ok) throw new Error('unexpected')
    const h = renderToString(<UnknownWordList id="l" words={v.words} />)
    expect(h).not.toContain('<b>x</b>')
    expect(h).toContain('&lt;b&gt;x&lt;/b&gt;')
    expect(h.indexOf('x&lt;/b&gt;')).toBeLessThan(h.indexOf('>void<'))
    expect(h).toContain(`href="${wordVaultSearchHref('<b>x</b>"')!.replaceAll('&', '&amp;')}"`)
    expect(h.match(/내 단어장에서 찾기/g)).toHaveLength(2)
    expect(h).toContain('min-h-[44px]')
    expect(h).toContain('focus-visible:outline-2')
    expect(h).not.toMatch(/이미 (담|저장|있어요)|자동으로 담/)
  })
})

describe('DiagnosticClient 결선 — 결과 묶음만 넘긴다', () => {
  const src = fs.readFileSync(path.join(__dirname, '../DiagnosticClient.tsx'), 'utf8')
  it('결과로 넘어가기 직전 · authGone 뒤에만 제출 묶음(qs · finalResponses)을 고정한다', () => {
    expect(src).toMatch(/if \(authGone\(\)\) return\r?\n\s+setPhase\('results'\)\r?\n\s+\/\/[^\n]*\n\s+setResultSource\(\{ key: \+\+resultSeq\.current, questions: qs, responses: finalResponses \}\)\r?\n\s+\}/)
  })
  it('새 시작 · 재개가 받아들여지면 비운다', () => {
    expect(src.match(/setResultSource\(null\)/g)).toHaveLength(2)
  })
  it('결과 화면에서만 그린다(view 경계는 기존 personalOk)', () => {
    const at = src.indexOf('<DiagnosticUnknownWords')
    expect(at).toBeGreaterThan(src.indexOf("// phase === 'results'"))
    expect(src).toContain("const view: Phase = personalOk ? phase : 'start'")
  })
})
