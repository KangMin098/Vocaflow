// apps/web/src/components/wordvault/__tests__/article-recall-context.test.tsx
import { describe, expect, it } from 'vitest'
import { StudyMode } from '../StudyMode'
import { WordVaultStudyClient } from '../WordVaultStudyClient'
import { articleRecallMaterialScope, resolveArticleRecallContext, type ArticleRecallContext } from '../study-material-scope'
import type { WordItem } from '../types'

const setId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const articleId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const otherId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const word: WordItem = { id: 1, word: 'harbor', pos: 'n.', meaning: '항구', exampleEn: 'My own harbor example.', level: 'B1', levelClass: 'b', mastery: 1, lastDays: 0, nextDays: 0 }
const apple: WordItem = { ...word, id: 2, word: 'apple' }
const context: ArticleRecallContext = { setId, articleId, sentences: { harbor: 'Ships entered the harbor.', apple: 'An apple fell.' } }
const resolved = (c: ArticleRecallContext = context) => resolveArticleRecallContext([word, apple], c)

describe('verified recall sentence resolution', () => {
  it('keeps exact current-word own keys and original bytes, without overwriting the private example', () => {
    const result = resolveArticleRecallContext([word], { ...context, sentences: { Harbor: 'Wrong case.', harbor: '  Ships entered the harbor.  ', apple: 'Unselected.' } })
    expect(result?.sentences).toEqual({ harbor: '  Ships entered the harbor.  ' })
    expect(word.exampleEn).toBe('My own harbor example.')
  })
  it('does not infer lemma/case or accept inherited properties', () => {
    expect(resolveArticleRecallContext([word], { ...context, sentences: { Harbor: 'Wrong case.', harbors: 'Wrong inflection.' } })).toBeNull()
    const inherited = Object.create({ harbor: 'Inherited.' }) as Record<string, string>
    expect(resolveArticleRecallContext([word], { ...context, sentences: inherited })).toBeNull()
  })
  it.each([undefined, null, '', '   ', 3, {}, []])('rejects missing/blank/non-string sentence %j', sentence => {
    expect(resolveArticleRecallContext([word], { ...context, sentences: { harbor: sentence } as Record<string, string> })).toBeNull()
  })
  it.each([
    null, undefined, { ...context, setId: 'bad' }, { ...context, articleId: 'bad' },
    { ...context, sentences: null }, { ...context, sentences: [] },
  ])('unknown or malformed context fails closed: %j', value => {
    expect(resolveArticleRecallContext([word], value as ArticleRecallContext)).toBeNull()
  })
  it('prototype-looking word keys remain exact own data, not prototype text', () => {
    const words = [{ ...word, word: '__proto__' }, { ...apple, word: 'constructor' }]
    const c = resolveArticleRecallContext(words, { ...context, sentences: Object.fromEntries([['__proto__', 'A literal source sentence.']]) })
    expect(articleRecallMaterialScope(words, c)).toEqual([setId, articleId, ['A literal source sentence.', null]])
  })
})

describe('both real recall component lifetime keys', () => {
  const mode = { words: [word, apple], viewerId: 'viewer-a', onExit: () => {}, articleRecallContext: context }
  const client = { words: mode.words, viewerId: 'viewer-a', source: { total: 2, conditions: '이 목록' }, articleContext: { setId, articleId }, articleRecallContext: context }
  const modeKey = (p = mode) => StudyMode(p).key
  const clientKey = (p = client) => WordVaultStudyClient(p).key
  it('same-ID changed sentence starts new direct Mode and Client lifetimes', () => {
    const changed = { ...context, sentences: { ...context.sentences, harbor: 'The harbor changed.' } }
    expect(modeKey({ ...mode, articleRecallContext: changed })).not.toBe(modeKey())
    expect(clientKey({ ...client, articleRecallContext: changed })).not.toBe(clientKey())
  })
  it('equal copies, map insertion order/unrelated keys and SRS refresh retain both lifetimes', () => {
    const same = { ...context, sentences: { unused: 'Not selected.', apple: context.sentences.apple, harbor: context.sentences.harbor } }
    const words: WordItem[] = [{ ...word, mastery: 4, lastDays: 10 }, { ...apple, nextDays: 2 }]
    expect(modeKey({ ...mode, words, articleRecallContext: same })).toBe(modeKey())
    expect(clientKey({ ...client, words, articleRecallContext: same })).toBe(clientKey())
  })
  it('set/article replacement resets even when selected sentences remain equal', () => {
    for (const changed of [{ ...context, setId: otherId }, { ...context, articleId: otherId }]) {
      expect(modeKey({ ...mode, articleRecallContext: changed })).not.toBe(modeKey())
      expect(clientKey({ ...client, articleContext: changed, articleRecallContext: changed })).not.toBe(clientKey())
    }
  })
  it('Client forwards only a successful source with matching verified article metadata', () => {
    expect(WordVaultStudyClient(client).props.articleRecallContext).toEqual(resolved())
    for (const changes of [
      { source: null }, { source: { ...client.source, error: 'load' as const } }, { loadFailed: true },
      { articleContext: null }, { articleContext: { ...client.articleContext, articleId: otherId } },
    ]) expect(WordVaultStudyClient({ ...client, ...changes }).props.articleRecallContext).toBeNull()
  })
})
