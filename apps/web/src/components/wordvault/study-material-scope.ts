// apps/web/src/components/wordvault/study-material-scope.ts
import type { WordItem } from './types'

/** Ordered recall material only; mutable SRS statistics do not create a new attempt. */
export function studyMaterialScope(words: WordItem[], context: readonly unknown[] = []): string {
  return JSON.stringify([context, words.map(({ id, word, meaning, exampleEn, pos }) => [id, word, meaning, exampleEn, pos])])
}
