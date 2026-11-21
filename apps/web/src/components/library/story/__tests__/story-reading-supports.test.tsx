// apps/web/src/components/library/story/__tests__/story-reading-supports.test.tsx
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }))
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
import type { StoryReaderPageState, StoryReadingSupportsView } from '@/lib/library/story/learner-types'
import { StoryReader } from '../StoryReader'
import { StoryReadingSupports } from '../StoryReadingSupports'
import { KEY_A, KEY_B, VIEWER, readyState, release, unitBody, guidanceView } from './fixtures'
import type { StoryAuthSource } from '../use-story-auth-guard'

const supports = (unitIndex: number): StoryReadingSupportsView => ({ status: 'ready', releaseKey: KEY_A, unitIndex, glosses: [{ id: 'g1', text: '  풀이 <b>있는 그대로</b>  ' }], contextNotes: [{ id: 'c1', text: '회차에 맞는 맥락 설명' }] })
const knownAuth = (id: string | null): StoryAuthSource => ({ subscribe: () => () => {}, currentUserId: () => new Promise(() => {}), testOnlyKnownUserId: () => id })
function html(state: StoryReaderPageState) {
 const actions = { recordPosition: vi.fn(), completeUnit: vi.fn() }, onEvent = vi.fn()
 const markup = renderToString(<StoryReader state={state} releaseKey={KEY_A} actions={actions} onEvent={onEvent} authGuard={knownAuth(state.status === 'ready' ? VIEWER : null)} />)
 expect(actions.recordPosition).not.toHaveBeenCalled(); expect(actions.completeUnit).not.toHaveBeenCalled(); expect(onEvent).not.toHaveBeenCalled()
 return markup
}
describe('reading support rendering', () => {
 it('shows collapsed glossary and context on the anonymous first-unit preview', () => {
  const markup = html({ status: 'preview', release: release(), unit: unitBody({ unitIndex: 0 }), loginHref: '/login', guidance: guidanceView(), readingSupports: supports(0) })
  expect(markup).toContain('data-story-reader="preview"'); expect(markup).toContain('data-story-glosses="1"'); expect(markup).toContain('data-story-context-notes="1"')
  expect(markup).toContain('풀이 &lt;b&gt;있는 그대로&lt;/b&gt;'); expect(markup).not.toMatch(/<details[^>]*\sopen(?:[=>\s])/)
 })
 it('shows signed-in supports while preserving the existing context tool entry', () => {
  const markup = html(readyState({ readingSupports: supports(1) }))
  expect(markup).toContain('data-story-gloss="g1"'); expect(markup).toContain('data-story-context-entry="1"'); expect(markup).toContain('회차에 맞는 맥락 설명')
 })
 it('does not show private supports before the account is positively verified', () => {
  const state = readyState({ readingSupports: supports(1) }), actions = { recordPosition: vi.fn(), completeUnit: vi.fn() }
  const markup = renderToString(<StoryReader state={state} releaseKey={KEY_A} actions={actions} authGuard={knownAuth(KEY_B)} />)
  expect(markup).not.toContain('있는 그대로'); expect(markup).not.toContain('회차에 맞는 맥락 설명')
 })
 it('does not treat unavailable data as empty and retains valid legacy context fallback', () => {
  const markup = renderToString(<StoryReadingSupports view={{ status: 'unavailable', reason: 'not_ready' }} fallback={{ status: 'ready', releaseKey: KEY_A, unitIndex: 1, notes: [{ id: 'old', text: '기존 맥락' }] }} releaseKey={KEY_A} unitIndex={1} />)
  expect(markup).toContain('data-story-reading-supports="unavailable"'); expect(markup).toContain('아직 준비되지'); expect(markup).toContain('기존 맥락')
 })
 it('hides mismatched results and renders no controls for verified empty arrays', () => {
  const mismatched = renderToString(<StoryReadingSupports view={supports(0)} releaseKey={KEY_A} unitIndex={1} />)
  expect(mismatched).toContain('data-story-reading-supports-reason="invalid"'); expect(mismatched).not.toContain('있는 그대로')
  expect(renderToString(<StoryReadingSupports view={{ status: 'ready', releaseKey: KEY_A, unitIndex: 0, glosses: [], contextNotes: [] }} releaseKey={KEY_A} unitIndex={0} />)).toBe('')
 })
})
