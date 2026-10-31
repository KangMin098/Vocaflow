// apps/web/src/components/practice/__tests__/answering-reference.test.tsx
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/learner/dcp-actions', () => ({ gradeDcpItem: vi.fn(), recordDcpErrorCause: vi.fn() }))
vi.mock('@/lib/learner/article-practice-actions', () => ({ submitArticlePractice: vi.fn() }))

import { StoryAuthSourceContext, type StoryAuthSource } from '@/components/library/story/use-story-auth-guard'
import type { DcpItem } from '@/lib/learner/dcp'
import { ArticlePracticeBridge } from '../ArticlePracticeBridge'
import { DcpPlayer } from '../DcpPlayer'

const item: DcpItem = {
  id: 'item-a',
  type: 'title',
  paragraphIdx: 0,
  payload: {
    passage: 'A cottage gave Lincoln a place to think. He returned to his work with a new perspective.',
    choices: ['A quiet place to reflect', 'A new railway', 'A busy market', 'A seaside holiday', 'A lost letter'],
    stemKo: '다음 글의 제목으로 가장 적절한 것은?',
    underline: null,
    summarySentence: null,
  },
}
const items = [item]
const original = 'Verified original <b>plain text</b>.\n\nA second paragraph.'

const known = (uid: string | null): StoryAuthSource => ({
  subscribe: () => () => {},
  currentUserId: async () => uid,
  testOnlyKnownUserId: () => uid,
})

function bridge(source: StoryAuthSource, readingText: string | null = original) {
  return renderToString(
    <StoryAuthSourceContext.Provider value={source}>
      <ArticlePracticeBridge
        articleId="article-a"
        textId="text-a"
        ownerId="private-owner-a"
        items={items}
        vocab={{ kind: 'text' }}
        readingText={readingText}
      />
    </StoryAuthSourceContext.Provider>,
  )
}

describe('answeringReference opt-in', () => {
  it('keeps callers without the slot unchanged', () => {
    expect(renderToString(<DcpPlayer items={items} />)).toBe(
      renderToString(<DcpPlayer items={items} answeringReference={undefined} />),
    )
  })

  it('renders the opt-in alongside the answer without grading or disclosing afterFeedback', () => {
    const grade = vi.fn()
    const recordCause = vi.fn()
    const html = renderToString(
      <DcpPlayer
        items={items}
        grade={grade}
        recordCause={recordCause}
        answeringReference={<aside>VERIFIED_REFERENCE_SLOT</aside>}
        afterFeedback={<aside>UNRELEASED_FEEDBACK_SLOT</aside>}
      />,
    )
    expect(html).toContain('VERIFIED_REFERENCE_SLOT')
    expect(html).toContain('A quiet place to reflect')
    expect(html).not.toContain('UNRELEASED_FEEDBACK_SLOT')
    expect(grade).not.toHaveBeenCalled()
    expect(recordCause).not.toHaveBeenCalled()
  })
})

describe('ArticlePracticeBridge verified reference boundary', () => {
  it('offers exactly one collapsed reference before grading for the confirmed owner', () => {
    const html = bridge(known('private-owner-a'))
    expect(html.match(/data-testid="reading-reference"/g)).toHaveLength(1)
    expect(html).toContain('aria-expanded="false"')
    expect(html).not.toContain('reading-reference-body')
    expect(html).not.toContain('Verified original')
    expect(html).not.toContain('private-owner-a')
  })

  it.each([null, '', '  \n\n  '])('does not manufacture an original for missing or blank text: %j', (text) => {
    expect(bridge(known('private-owner-a'), text)).not.toContain('reading-reference')
  })

  it('hides both question and reference while identity is being confirmed', () => {
    const checking: StoryAuthSource = { subscribe: () => () => {}, currentUserId: async () => 'private-owner-a' }
    const html = bridge(checking)
    expect(html).toContain('article-practice-identity')
    expect(html).not.toContain('reading-reference')
    expect(html).not.toContain('A cottage gave Lincoln')
    expect(html).not.toContain('Verified original')
  })

  it.each(['private-owner-b', null])('hides original and question for changed identity: %j', (uid) => {
    const html = bridge(known(uid))
    expect(html).toContain('article-practice-identity')
    expect(html).not.toContain('reading-reference')
    expect(html).not.toContain('A cottage gave Lincoln')
    expect(html).not.toContain('Verified original')
  })
})
