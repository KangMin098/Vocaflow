// apps/web/src/app/(main)/wordvault/study/__tests__/article-recall-context-page.test.tsx
import type { ReactElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ membership: null as unknown, fail: false, allReads: 0, membershipReads: 0 }))
vi.mock('next/navigation', () => ({ redirect: (href: string) => { throw Error(href) } }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'controlled-owner' } } }) } }) }))
vi.mock('@/components/wordvault/WordVaultBrowseClient', () => ({ WordVaultViewerGate: ({ children }: { children: ReactElement }) => children }))
vi.mock('@/components/wordvault/WordVaultStudyClient', () => ({ WordVaultStudyClient: () => null }))
vi.mock('@/lib/wordvault/study-queries', async original => ({
  ...(await original<typeof import('@/lib/wordvault/study-queries')>()),
  fetchAllStudyVocabulariesOrdered: async () => {
    h.allReads++
    if (h.fail) throw Error('controlled load failure')
    return rows
  },
  fetchStudyVocabularies: async () => [],
  fetchDueFirstVocabularies: async () => [],
}))
vi.mock('@/lib/wordvault/set-membership-query', () => ({ loadArticleSetMembership: async () => { h.membershipReads++; return h.membership } }))

import Page from '../page'
import type { WordVaultStudyClient } from '@/components/wordvault/WordVaultStudyClient'

const setId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const articleId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const otherId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const rows = ['harbor', 'apple'].map((word, i) => ({ id: `own-${i}`, word, meaning: `${word} 뜻`, example_sentence: `Private ${word}.`, pos: 'n', cefr_level: 'B1', difficulty: null, stability: null, last_review_at: null, next_review_at: null, module_history: [], review_count: 0, shared_set_id: setId, text_id: null, created_at: '2026-01-01' }))
const props = async (filter = `set:${setId}`) => {
  const tree = await Page({ searchParams: { filter } })
  return (tree.props as { children: ReactElement<Parameters<typeof WordVaultStudyClient>[0]> }).children.props
}
beforeEach(() => { h.membership = { setId, articleId, words: ['harbor', 'apple'], contexts: { harbor: 'Ships entered the harbor.', apple: ' ', unselected: 'Do not serialize.' } }; h.fail = false; h.allReads = 0; h.membershipReads = 0 })

describe('same verified RSC membership forwards selected recall context', () => {
  it('forwards exact selected nonblank sentence with no extra query or personal-example rewrite', async () => {
    const p = await props()
    expect(p.articleRecallContext).toEqual({ setId, articleId, sentences: { harbor: 'Ships entered the harbor.' } })
    expect(p.words.map(word => word.exampleEn)).toEqual(['Private harbor.', 'Private apple.'])
    expect([h.allReads, h.membershipReads]).toEqual([1, 1])
  })
  it.each([
    null, { setId, error: true }, { setId: otherId, articleId, words: ['harbor'], contexts: { harbor: 'Wrong set.' } },
    { setId, articleId: 'bad-id', words: ['harbor'], contexts: { harbor: 'Wrong article.' } },
    { setId, words: ['harbor'], contexts: { harbor: 'No article.' } },
    { setId, articleId, words: ['harbor'], contexts: { Harbor: 'Wrong exact key.' } },
  ])('missing/error/mismatched metadata or key stays absent: %j', async membership => {
    h.membership = membership
    expect((await props()).articleRecallContext).toBeNull()
  })
  it('load failure never forwards valid-looking membership context', async () => {
    h.fail = true
    const p = await props()
    expect(p.source?.error).toBe('load')
    expect(p.articleRecallContext).toBeNull()
  })
  it.each(['all', 'state:new', `text:${otherId}`])('non-set caller %s keeps context absent', async filter => {
    expect((await props(filter)).articleRecallContext ?? null).toBeNull()
  })
})
