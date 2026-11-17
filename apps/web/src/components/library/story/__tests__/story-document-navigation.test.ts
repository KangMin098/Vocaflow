// apps/web/src/components/library/story/__tests__/story-document-navigation.test.ts
import { describe, expect, it, vi } from 'vitest'
import { navigateStoryDocument } from '../story-document-navigation'

const key = `lsr_${'a'.repeat(32)}`
describe('validated Story document navigation', () => {
 it('assigns only the exact internal reader route, preserving the target unit', () => {
  const assign = vi.fn()
  for (const unit of [0, 1, 9999]) {
   const href = `/library/stories/${key}?unit=${unit}`
   expect(navigateStoryDocument(href, assign)).toBe(true)
   expect(assign).toHaveBeenLastCalledWith(href)
  }
  expect(assign).toHaveBeenCalledTimes(3)
 })
 it('rejects external/protocol-relative URLs, scripts, malformed keys, extra query/fragment and noncanonical units', () => {
  const assign = vi.fn(), good = `/library/stories/${key}?unit=2`
  for (const value of [null, {}, undefined, '', 'https://evil.example/', `https://example.org${good}`, `//evil.example${good}`, 'javascript:alert(1)', 'data:text/html,ignored', '/library/stories/other?unit=2', `/library/stories/${key.toUpperCase()}?unit=2`, `/library/stories/${key}`, good + '&next=https://evil.example', good + '#fragment', good + '\n', ' ' + good, `/library/stories/${key}?unit=-1`, `/library/stories/${key}?unit=01`, `/library/stories/${key}?unit=1.5`, `/library/stories/${key}?unit=10000`]) {
   expect(navigateStoryDocument(value, assign)).toBe(false)
  }
  expect(assign).not.toHaveBeenCalled()
 })
})
