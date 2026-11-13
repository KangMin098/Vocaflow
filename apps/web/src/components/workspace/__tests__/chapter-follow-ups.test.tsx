// apps/web/src/components/workspace/__tests__/chapter-follow-ups.test.tsx
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))
vi.mock('@/lib/library/complete-chapter', () => ({ completeChapter: vi.fn() }))

import { ChapterFollowUpLinks, CompleteChapterButton } from '../CompleteChapterButton'

describe('장 완료 뒤 이어 갈 연습', () => {
  it('이 장 확인 문제와 만난 낱말 복습을 이 장 범위 링크로 보여 준다', () => {
    const html = renderToString(
      <ChapterFollowUpLinks
        followUps={{ quizHref: '/scriptquiz/play?book=b&ch=2&text=t', reviewHref: '/flashcard/play?set=s' }}
      />,
    )
    expect(html).toContain('href="/scriptquiz/play?book=b&amp;ch=2&amp;text=t"')
    expect(html).toContain('이 장 확인 문제')
    expect(html).toContain('href="/flashcard/play?set=s"')
    expect(html).toContain('만난 낱말 복습')
    expect(html).toContain('min-h-[44px]')
    expect(html).toContain('focus-visible:ring-2')
  })

  it('완료 뒤 새로 고쳐 다시 그려진(이미 완료) 장에서도 이어 갈 연습이 남는다', () => {
    const html = renderToString(
      <CompleteChapterButton
        textId="t"
        currentStatus="completed"
        followUps={{ quizHref: '/scriptquiz/play?text=t', reviewHref: '/flashcard/play?set=s' }}
      />,
    )
    expect(html).toContain('완료됨')
    expect(html).toContain('이 장 확인 문제')
    expect(html).toContain('만난 낱말 복습')
    expect(html).not.toContain('이 장 완료')
  })

  it('있는 목적지만 보이고, 없으면 아무것도 그리지 않는다', () => {
    expect(renderToString(<ChapterFollowUpLinks followUps={{ quizHref: '/scriptquiz/play?text=t' }} />)).not.toContain('만난 낱말 복습')
    expect(renderToString(<ChapterFollowUpLinks followUps={{}} />)).toBe('')
    expect(renderToString(<ChapterFollowUpLinks />)).toBe('')
  })
})
