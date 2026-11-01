// apps/web/src/components/wordvault/study-material-scope.ts
import type { WordItem } from './types'
import { isValidContentRef } from '@/lib/content/content-ref'

/** Only verified article membership supplies these sentences; personal examples stay separate. */
export interface ArticleRecallContext {
  readonly setId: string
  readonly articleId: string
  readonly sentences: Readonly<Record<string, string>>
}

/** Resolve exact selected-word own keys only. Unknown/blank values never become source evidence. */
export function resolveArticleRecallContext(words: WordItem[], context: ArticleRecallContext | null | undefined): ArticleRecallContext | null {
  if (!context || !isValidContentRef({ type: 'set', id: context.setId }) || !isValidContentRef({ type: 'article', id: context.articleId })) return null
  if (!context.sentences || typeof context.sentences !== 'object' || Array.isArray(context.sentences)) return null
  const entries: Array<[string, string]> = []
  for (const { word } of words) {
    if (!Object.prototype.hasOwnProperty.call(context.sentences, word)) continue
    const sentence = context.sentences[word]
    if (typeof sentence === 'string' && sentence.trim()) entries.push([word, sentence])
  }
  return entries.length ? { setId: context.setId, articleId: context.articleId, sentences: Object.fromEntries(entries) } : null
}

/** Ordered resolved values bind a lifetime; map insertion order and unrelated keys do not. */
export function articleRecallMaterialScope(words: WordItem[], context: ArticleRecallContext | null): readonly unknown[] | null {
  return context ? [context.setId, context.articleId, words.map(({ word }) => Object.prototype.hasOwnProperty.call(context.sentences, word) ? context.sentences[word] : null)] : null
}

/** Ordered recall material only; mutable SRS statistics do not create a new attempt. */
export function studyMaterialScope(words: WordItem[], context: readonly unknown[] = []): string {
  return JSON.stringify([context, words.map(({ id, word, meaning, exampleEn, pos }) => [id, word, meaning, exampleEn, pos])])
}
