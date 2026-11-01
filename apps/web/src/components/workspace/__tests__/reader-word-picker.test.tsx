// apps/web/src/components/workspace/__tests__/reader-word-picker.test.tsx
// T-0331 — 키보드 낱말 고르기: 지금 그린 문단의 평범한 낱말만 · 읽는 순서 · 정확한 표면형 중복 제거 · 빈 단추 없음.
// node 환경(renderToString) — 클릭 · 초점 · 범위 변경은 격리 하네스(output/claude-team/reader-keyboard-wordpicker)가 실제 브라우저로 검증한다.
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import type { Word } from '@/types/library'
import { ReaderWordPicker, collectLookupSurfaces } from '../ReaderWordPicker'
import { ReadingUniverse } from '../ReadingUniverse'

const noop = () => {}
const tracked = { id: 'w1', text: 'lantern', meaning: '', pronunciation: '', pos: 'noun', status: 'new', exampleSentence: '' } as Word
const support = { category: 'foreign_word', form: 'monsieur', gloss: 'g' } as never
const para = (parts: Array<{ text: string; word?: Word; support?: never }>, id = 0) => ({ id, sentences: [{ id, parts }] })

describe('collectLookupSurfaces', () => {
  it('평범한 part 만 — 학습 대상 · 지원 토큰 제외, 처음 나온 순서, 대소문자 구분 정확 중복 제거', () => {
    const paragraphs = [
      para([{ text: 'The keeper saw the ' }, { text: 'lantern', word: tracked }, { text: ' and ' }, { text: 'Monsieur', support }, { text: '. The keeper' }]),
      para([{ text: 'keeper ran.' }], 1),
    ]
    expect(collectLookupSurfaces(paragraphs)).toEqual(['The', 'keeper', 'saw', 'the', 'and', 'ran'])
  })
  it('아포스트로피 · 굽은 따옴표 · 하이픈은 한 낱말(기존 토큰 정규식과 같다) · 표제어 추정 없음', () => {
    expect(collectLookupSurfaces([para([{ text: "didn't didn’t well-known keeper's keepers 42 x-ray" }])])).toEqual([
      "didn't",
      'didn’t',
      'well-known',
      "keeper's",
      'keepers',
      'x-ray',
    ])
  })
  it('장 표식 문단(그리지 않음)은 건너뛴다 · 자르지 않는다', () => {
    const many = Array.from({ length: 300 }, (_, i) => `w${'a'.repeat(i % 26)}${String.fromCharCode(97 + (i % 26))}${i}`).join(' ')
    const words = collectLookupSurfaces([{ sentences: [], chapterMarker: { title: 'x' } }, para([{ text: many }], 1)])
    // 숫자 앞에서 토큰이 끊기므로 고유 접두만 남는다 — 개수 상한(절단)이 없음을 본다
    expect(words.length).toBe(new Set(many.split(' ').map((w) => w.replace(/\d+$/, ''))).size)
  })
  it('학습 대상 · 지원 토큰만 있으면 빈 목록', () => {
    expect(collectLookupSurfaces([para([{ text: 'lantern', word: tracked }, { text: ' — ' }, { text: 'Monsieur', support }])])).toEqual([])
  })
})

describe('ReaderWordPicker 마크업', () => {
  it('낱말이 없으면 아무것도 그리지 않는다', () => {
    expect(renderToString(<ReaderWordPicker surfaces={[]} onLookup={noop} />)).toBe('')
  })
  it('접힌 단추(44px · 보이는 초점 · aria-expanded=false) + 숨은 패널에 이름표 붙은 select · 뜻 보기', () => {
    const html = renderToString(<ReaderWordPicker surfaces={['The', 'keeper']} onLookup={noop} />)
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('min-h-11')
    expect(html).toContain('focus-visible:outline-2')
    expect(html).toMatch(/<div id="[^"]+" hidden=""/)
    expect(html).toMatch(/<label for="([^"]+)"[^>]*>본문 낱말<\/label><select id="\1"/)
    expect(html.match(/<option /g)).toHaveLength(2)
    expect(html).toContain('뜻 보기')
    expect(html).toContain('break-keep')
  })
  it('렌더만으로 조회하지 않는다', () => {
    const onLookup = vi.fn()
    renderToString(<ReaderWordPicker surfaces={['The']} onLookup={onLookup} />)
    expect(onLookup).not.toHaveBeenCalled()
  })
})

describe('ReadingUniverse 배선', () => {
  const paragraphs = [para([{ text: 'The keeper saw the ' }, { text: 'lantern', word: tracked }, { text: '.' }])]
  const render = (extra: Record<string, unknown> = {}) =>
    renderToString(
      <ReadingUniverse paragraphs={paragraphs} isFocusMode={false} onWordHover={noop} onSentencePlay={noop} playingSentenceId={null} {...extra} />,
    )
  it('onWordLookup 이 없으면 고르기 단추 없음(빈 조작 없음)', () => {
    expect(render()).not.toContain('data-reader-word-picker')
  })
  it('onWordLookup 이 있으면 단추 하나 · 본문 낱말 스팬은 tabindex 없이 그대로', () => {
    const html = render({ onWordLookup: noop, lookupScope: 'T1' })
    expect(html.match(/data-reader-word-picker/g)).toHaveLength(1)
    expect(html).toContain('data-lookup="keeper"')
    expect(html).not.toMatch(/data-lookup="[^"]*"[^>]*tabindex|tabindex="0"[^>]*data-lookup/)
    expect(html).not.toContain('<option value="lantern"')
  })
  it('학습 대상만 있는 문단이면 단추 없음', () => {
    expect(
      renderToString(
        <ReadingUniverse paragraphs={[para([{ text: 'lantern', word: tracked }])]} isFocusMode={false} onWordHover={noop} onSentencePlay={noop} playingSentenceId={null} onWordLookup={noop} />,
      ),
    ).not.toContain('data-reader-word-picker')
  })
  it('showSupport=false 여도 지원 토큰은 목록에 넣지 않는다', () => {
    const html = renderToString(
      <ReadingUniverse paragraphs={[para([{ text: 'Monsieur', support }, { text: ' walked' }])]} isFocusMode={false} onWordHover={noop} onSentencePlay={noop} playingSentenceId={null} onWordLookup={noop} showSupport={false} />,
    )
    expect(html).toContain('<option value="walked"')
    expect(html).not.toContain('<option value="Monsieur"')
  })
})
