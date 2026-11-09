// apps/web/src/components/comic/__tests__/comic-vocab-save-target.test.ts
// 만화 리더 「단어장 추가」 — 사전이 **이 낱말**을 찾고 뜻이 있을 때만 담는다.
//   전에는 lookup 결과를 그대로 저장했다: 조회 전 · 실패 · 없음이면 빈 뜻 낱말이 「추가됨」으로 기록되고,
//   suggestion(다른 낱말 추정)이면 다른 낱말의 뜻이 이 낱말 아래 저장됐다. 저장 실패는 idle 로 되돌아가 아무 일도 없던 것처럼 보였다.
//   판정은 실제 comicVocabSaveTarget 으로, 배선(단추 비활성 · 저장 인자 · 실패 표시)은 소스로 고정한다(vitest 는 node · DOM 없음).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({}) }))
vi.mock('@/lib/wordvault/add-word', () => ({ addWordToVault: async () => ({ ok: true, alreadyExists: false }) }))

import { comicVocabSaveTarget } from '../ComicReader'

const src = readFileSync(join(__dirname, '../ComicReader.tsx'), 'utf8').replace(/\r\n/g, '\n')

const DIRECT = { found: true, resolved_word: 'harbor', meaning_ko: '항구', pos: 'n.', cefr_level: 'B1', example_en: 'The ship left the harbor.', match_via: 'direct' }

describe('comicVocabSaveTarget', () => {
  it('조회 전 · 실패(null) → 담지 않는다', () => {
    expect(comicVocabSaveTarget('harbor', null)).toBeNull()
    expect(comicVocabSaveTarget('harbor', undefined)).toBeNull()
  })
  it('found ≠ true(없음 · invalid) → 담지 않는다', () => {
    expect(comicVocabSaveTarget('zzzz', { found: false, match_via: 'invalid' })).toBeNull()
    expect(comicVocabSaveTarget('harbor', { meaning_ko: '항구' })).toBeNull()
  })
  it('suggestion(다른 낱말 추정) · proper_noun → 다른 낱말의 뜻을 이 낱말로 저장하지 않는다', () => {
    expect(comicVocabSaveTarget('harbour', { ...DIRECT, match_via: 'suggestion' })).toBeNull()
    expect(comicVocabSaveTarget('Scrooge', { found: false, match_via: 'proper_noun' })).toBeNull()
  })
  it('뜻이 비면 담지 않는다(빈 뜻 낱말 기록 금지)', () => {
    expect(comicVocabSaveTarget('harbor', { ...DIRECT, meaning_ko: '  ' })).toBeNull()
    expect(comicVocabSaveTarget('harbor', { ...DIRECT, meaning_ko: undefined })).toBeNull()
  })
  it('직접 · 굴절 매칭 → 사전 원형(resolved_word) 소문자 + 뜻 · 품사 · CEFR · 예문', () => {
    expect(comicVocabSaveTarget('Harbors', { ...DIRECT, resolved_word: 'Harbor', match_via: 'inflection' })).toEqual({
      word: 'harbor',
      meaning: '항구',
      pos: 'n.',
      cefrLevel: 'B1',
      exampleSentence: 'The ship left the harbor.',
    })
  })
  it('resolved_word 가 없으면 표면형 · 빈 품사/CEFR/예문은 null', () => {
    expect(comicVocabSaveTarget('Harbor', { found: true, meaning_ko: '항구', pos: '', cefr_level: '', example_en: '' })).toEqual({
      word: 'harbor',
      meaning: '항구',
      pos: null,
      cefrLevel: null,
      exampleSentence: null,
    })
  })
})

describe('ComicReader 배선 — 확정 항목만 담고, 실패는 사실대로', () => {
  it('저장 인자는 saveTarget 에서만 온다(lookup 원본 · 표면형 직접 저장 없음)', () => {
    expect(src).toContain('const saveTarget = vocab && !vocabBusy ? comicVocabSaveTarget(vocab, vocabInfo) : null')
    expect(src).toContain('word: saveTarget.word, meaning: saveTarget.meaning')
    expect(src).not.toContain('word: vocab, meaning: vocabInfo?.meaning_ko')
  })
  it('담기 단추는 확정 항목이 없으면 비활성', () => {
    expect(src).toContain("disabled={!saveTarget || added === 'adding' || added === 'done' || added === 'exists'}")
  })
  it('저장 실패 · 예외는 error 상태 + role=status 안내 + 「다시 시도」(idle 로 조용히 되돌리지 않는다)', () => {
    expect(src).toContain("setAdded(res.ok ? (res.alreadyExists ? 'exists' : 'done') : 'error')")
    expect(src).toContain("res = { ok: false, error: 'network' }")
    expect(src).toMatch(/added === 'error' && \(\s*<p role="status" data-comic-vocab-save-error/)
    expect(src).toContain("added === 'error' ? '다시 시도'")
  })
  it('뜻 표시도 확정 항목에서만(추정 낱말의 뜻을 이 낱말 아래 보이지 않는다)', () => {
    expect(src).toContain(') : saveTarget ? (')
    expect(src).not.toContain(') : vocabInfo?.meaning_ko ? (')
  })
})
