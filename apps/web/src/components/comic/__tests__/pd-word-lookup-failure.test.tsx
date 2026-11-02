// apps/web/src/components/comic/__tests__/pd-word-lookup-failure.test.tsx
// T-0500 — 뜻 조회를 읽지 못한 것을 「사전에 없는 단어」로 말하지 않는다.
// 판정은 실제 readWordLookup 으로, 배선(효과 · 다시 찾기 · 문구)은 소스로 고정한다(vitest 는 node · DOM 없음).
// 실제 시트 전환 · 키보드 · 44px 는 Chromium 하네스(output/claude-team/pd-comic-word-lookup/capture)가 잰다.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({}) }))

import { readWordLookup } from '../PdModernReader'

const src = readFileSync(join(__dirname, '../PdModernReader.tsx'), 'utf8').replace(/\r\n/g, '\n')

describe('readWordLookup', () => {
  it('rpc { error } → failed (사전에 없음 아님)', () => {
    expect(readWordLookup({ data: null, error: { message: 'timeout' } })).toEqual({ kind: 'failed', info: null })
  })
  it('error 가 있으면 data 가 있어도 failed', () => {
    expect(readWordLookup({ data: [{ meaning_ko: '항구' }], error: { message: 'x' } }).kind).toBe('failed')
  })
  it('응답 자체가 없음 → failed', () => {
    expect(readWordLookup(undefined).kind).toBe('failed')
  })
  it('정상 null · 빈 배열 → none(진짜 사전에 없음)', () => {
    expect(readWordLookup({ data: null, error: null })).toEqual({ kind: 'none', info: null })
    expect(readWordLookup({ data: [], error: null })).toEqual({ kind: 'none', info: null })
  })
  it('정상 뜻 → found(배열 첫 행 · 단일 객체 모두)', () => {
    expect(readWordLookup({ data: [{ meaning_ko: '항구' }], error: null })).toEqual({ kind: 'found', info: { meaning_ko: '항구' } })
    expect(readWordLookup({ data: { meaning_ko: '항구' }, error: null }).kind).toBe('found')
  })
})

describe('시트 배선', () => {
  const effect = src.slice(src.indexOf("rpc('lookup_word_meaning'"), src.indexOf('}, [vocab, lookupNonce])'))
  it('응답은 readWordLookup 으로 판정 · 거부도 failed · 늦은 응답(alive=false)은 버린다', () => {
    expect(effect).toMatch(/if \(!alive\) return\s+const got = readWordLookup\(res\)/)
    expect(effect).toMatch(/setVocabFailed\(got\.kind === 'failed'\)/)
    expect(effect).toMatch(/\.then\(undefined, \(\) => \{ if \(alive\) \{ setVocabInfo\(null\); setVocabFailed\(true\) \} \}\)/)
    expect(effect).not.toMatch(/\(\{ data \}: \{ data: unknown \}\)/)
  })
  it('다시 찾기는 같은 낱말을 다시 묻는다(lookupNonce 가 효과 의존성) · 자동 재시도 없음', () => {
    expect(src).toContain('}, [vocab, lookupNonce])')
    expect((src.match(/setLookupNonce\(/g) ?? []).length).toBe(1)
    expect(src).toMatch(/onClick=\{\(\) => setLookupNonce\(\(n\) => n \+ 1\)\}/)
  })
  it('실패 문구는 「사전에 없는」 문구보다 먼저 갈리고, 진짜 없음 문구는 그대로', () => {
    const failed = src.indexOf('vocabFailed ? (')
    const none = src.indexOf('사전에 없는 단어예요. 문맥으로 뜻을 추측해 보세요.')
    expect(failed).toBeGreaterThan(0)
    expect(failed).toBeLessThan(none)
    expect(src).toContain('뜻을 지금 불러오지 못했어요. 사전에 없는 게 아니에요.')
    const retryTag = src.slice(src.indexOf('data-testid="pd-word-lookup-retry"'), src.indexOf('다시 찾기', src.indexOf('data-testid="pd-word-lookup-retry"')))
    expect(retryTag).toContain('min-h-[44px]')
    expect(retryTag).toContain('focus-visible:outline-2')
  })
})
