// apps/web/src/components/articles/__tests__/ArticleAttributionBlock.test.tsx
// 짧은 글 리더 하단 출처 표시 — 원문 링크·저자·라이선스(링크)·「변경함」·SA 문구, jsonb 해석.

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { parseArticleAttribution } from '@/lib/articles/attribution'
import { ArticleAttributionBlock } from '../ArticleAttributionBlock'

const SA = {
  source_url: 'https://scp-wiki.wikidot.com/scp-173',
  authors: ['Moto42'],
  license_name: 'CC BY-SA 3.0',
  license_url: 'https://creativecommons.org/licenses/by-sa/3.0/',
  modified: true,
  share_alike: true,
  derived_license: 'CC BY-SA 3.0',
}

describe('parseArticleAttribution', () => {
  it('정상 jsonb', () => {
    expect(parseArticleAttribution(SA)).toEqual(SA)
  })
  it('원문 URL·라이선스가 없거나 http 가 아니면 null(블록 없음)', () => {
    expect(parseArticleAttribution(null)).toBeNull()
    expect(parseArticleAttribution({ ...SA, source_url: 'javascript:alert(1)' })).toBeNull()
    expect(parseArticleAttribution({ ...SA, license_name: '' })).toBeNull()
    expect(parseArticleAttribution([SA])).toBeNull()
  })
  it('이상한 license_url·authors 원소는 버린다', () => {
    const a = parseArticleAttribution({ ...SA, license_url: 'ftp://x', authors: ['A', 3, ' '] })
    expect(a?.license_url).toBeNull()
    expect(a?.authors).toEqual(['A'])
  })
})

describe('ArticleAttributionBlock', () => {
  it('SA 개작본 — 원문·저자·라이선스 링크·변경함·동일조건 문구', () => {
    const html = renderToStaticMarkup(<ArticleAttributionBlock attribution={parseArticleAttribution(SA)!} />)
    expect(html).toContain('href="https://scp-wiki.wikidot.com/scp-173"')
    expect(html).toContain('원문 보기')
    expect(html).toContain('저자·기여자: Moto42')
    expect(html).toContain('href="https://creativecommons.org/licenses/by-sa/3.0/"')
    expect(html).toContain('CC BY-SA 3.0')
    expect(html).toContain('변경함')
    expect(html).toContain('CC BY-SA — 개작본도 같은 라이선스')
    expect(html).toContain('min-h-[44px]')
    expect(html).toContain('focus-visible:ring-2')
  })
  it('CC BY · 미변경 — SA 문구·변경함 없음, 라이선스 URL 없으면 글자만', () => {
    const html = renderToStaticMarkup(
      <ArticleAttributionBlock
        attribution={parseArticleAttribution({ ...SA, license_name: 'CC BY 4.0', license_url: null, modified: false, share_alike: false, derived_license: null, authors: [] })!}
      />,
    )
    expect(html).not.toContain('개작본도')
    expect(html).not.toContain('변경함')
    expect(html).not.toContain('저자·기여자')
    expect(html).toContain('CC BY 4.0')
  })
})
