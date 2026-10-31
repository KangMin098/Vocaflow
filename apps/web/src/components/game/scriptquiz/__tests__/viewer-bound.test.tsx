// apps/web/src/components/game/scriptquiz/__tests__/viewer-bound.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(), usePathname: () => '/scriptquiz/play' }))
vi.mock('@/lib/recommend/use-next-action', () => ({ useNextAction: () => null }))
import { StoryAuthSourceContext, type StoryAuthSource } from '@/components/library/story/use-story-auth-guard'
import { ScriptQuiz } from '../ScriptQuiz'
const source = (id: string | null | undefined): StoryAuthSource => ({ subscribe: () => () => {}, currentUserId: async () => id ?? null, testOnlyKnownUserId: () => id })
describe('explicit ScriptQuiz viewer initial visibility', () => {
  it('missing viewer remains unverified even if an anonymous source is known', () => {
    const html = renderToStaticMarkup(<StoryAuthSourceContext.Provider value={source(null)}><ScriptQuiz /></StoryAuthSourceContext.Provider>)
    expect(html).toContain('data-game-private="checking"'); expect(html).not.toContain('The Great Gatsby')
  })
  it('unknown baseline hides material and actions rather than treating it as anonymous', () => {
    const html = renderToStaticMarkup(<StoryAuthSourceContext.Provider value={source(undefined)}><ScriptQuiz viewerId="learner-A" /></StoryAuthSourceContext.Provider>)
    expect(html).toContain('data-game-private="checking"'); expect(html).not.toContain('시작하기'); expect(html).not.toContain('learner-A')
  })
  it('confirmed explicit null retains the sample start behavior', () => {
    const html = renderToStaticMarkup(<StoryAuthSourceContext.Provider value={source(null)}><ScriptQuiz viewerId={null} /></StoryAuthSourceContext.Provider>)
    expect(html).toContain('시작하기'); expect(html).toContain('The Great Gatsby')
  })
  it('changed source shows only a fixed safe reopen, never old material or identity', () => {
    const html = renderToStaticMarkup(<StoryAuthSourceContext.Provider value={source('learner-B')}><ScriptQuiz viewerId="learner-A" /></StoryAuthSourceContext.Provider>)
    expect(html).toContain('data-game-private="changed"'); expect(html).toContain('href="/scriptquiz"'); expect(html).not.toContain('The Great Gatsby'); expect(html).not.toMatch(/learner-[AB]/)
  })
})
