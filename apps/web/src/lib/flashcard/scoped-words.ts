// apps/web/src/lib/flashcard/scoped-words.ts
//
// 워크스페이스 "카드" pill → /flashcard/play?set=… | ?text=… 진입 시
// 현재 자료의 단어를 FlashcardWord[] 로 변환 (mock 대체).
// 쿼리는 lib/workspace/scoped-words.fetchScopedWords 단일 출처 — 여기선 adapt 만.

import type { SupabaseClient } from '@supabase/supabase-js'

import { rowToCard, type VocabularyRow } from '@/lib/srs/supabase-adapter'
import { createInitialSRS } from '@/lib/srs/sm2'
import { fetchScopedWords } from '@/lib/workspace/scoped-words'
import { blankSurface } from '@/lib/text/surface-match'
import { fetchDictExtras, exampleKey } from '@/lib/flashcard/dict-extras'
import type { FlashcardWord } from '@/types/flashcard'

export interface ScopedFlashcardResult {
  words: FlashcardWord[]
  title: string
  subtitle: string
}

/** 예문에서 학습 단어를 ___ 로 치환 (사전 굴절형 + 규칙 인식 · 첫 1회). */
function withBlank(example: string, word: string, forms?: string[]): string {
  if (!example || !word) return example
  // 예문이 원문 문장이라 굴절형(running·was·went 등)이 올 수 있어 inflection-aware 치환.
  return blankSurface(example, word, forms)
}

export async function fetchScopedFlashcardWords(
  client: SupabaseClient,
  scope: { set?: string; text?: string; chapter?: number | null; userId: string | null },
): Promise<ScopedFlashcardResult | null> {
  const res = await fetchScopedWords(client, scope)
  if (!res) return null

  // 사전 부가정보(연어+다의어+어원) 배치 보강 — hub-words 와 공용 헬퍼. 실패해도 렌더 무영향.
  // 조회 키는 **표면형이 아니라 lemma** 다 — 발행 단어장에는 abated·leaves 같은 표면형이
  // 그대로 들어 있어(3,005종) 표면형으로 찾으면 연어·니모닉이 조용히 빈다.
  const extras = await fetchDictExtras(
    client,
    res.words.map((w) => w.lemma),
  )

  // FSRS 카드는 **본인 단어장(vocabularies)에 있는 단어만** 만든다. 서버 flush 는 (user_id, word)로 카드를 찾고
  //   없는 단어는 건너뛰면서도 ACK 하므로, 담지 않은 세트 단어에 빈 카드를 붙이면 완주 화면이 「모두 저장됐어요 ·
  //   간격에 맞춰 다시 만나요」라고 말하지만 기록도 복습 일정도 생기지 않는다. 찾은 행의 실제 FSRS 상태로 hydrate 하고
  //   평가는 그 행의 word(구독 시 원형)로 보낸다. 없는 단어는 srsV2 없이 연습만 — 저장 확인이 미확인으로 정직하게 남는다.
  const owned = await fetchOwnedRows(client, scope.userId, res.words)

  const words: FlashcardWord[] = res.words.map((w) => {
    const ex = extras.get(w.lemma)
    const row = owned.get(w.word.toLowerCase()) ?? owned.get(w.lemma)
    return {
      id: w.id,
      text: w.word,
      meaning: w.meaning,
      pronunciation: w.pronunciation,
      pos: w.pos,
      exampleSentence: w.example,
      exampleSentenceWithBlank: withBlank(w.example, w.word, w.inflectedForms),
      inflectedForms: w.inflectedForms,
      collocations: ex?.collocations,
      derived: ex?.derived,
      synonyms: ex?.synonyms,
      antonyms: ex?.antonyms,
      senses: ex?.senses,
      exampleTranslation: ex?.exampleTranslations?.[exampleKey(w.example ?? '')],
      roots: ex?.roots,
      mnemonic: ex?.mnemonic,
      textId: w.id,
      textTitle: res.title,
      textChapter: res.chapterLabel,
      ...(w.illustrationUrl ? { illustrationUrl: w.illustrationUrl } : {}),
      srs: createInitialSRS(),
      ...(row ? { srsV2: rowToCard(row), srsWord: row.word } : {}),
    }
  })

  return { words, title: res.title, subtitle: res.subtitle }
}

const VOCAB_COLS =
  'id, user_id, text_id, word, meaning, example_sentence, pronunciation, difficulty, stability, last_review_at, next_review_at, module_history, review_count, created_at'

/** 본인 vocabularies 에서 표면형·원형으로 찾은 행(소문자 word 키). 비로그인 · 조회 실패는 빈 맵 — 카드를 만들지 않는다. */
async function fetchOwnedRows(
  client: SupabaseClient,
  userId: string | null,
  words: ReadonlyArray<{ word: string; lemma: string }>,
): Promise<Map<string, VocabularyRow>> {
  const out = new Map<string, VocabularyRow>()
  if (!userId || words.length === 0) return out
  const keys = [...new Set(words.flatMap((w) => [w.word.toLowerCase(), w.lemma]).filter(Boolean))]
  try {
    const { data, error } = await client.from('vocabularies').select(VOCAB_COLS).eq('user_id', userId).in('word', keys)
    if (error || !Array.isArray(data)) return out
    for (const r of data as VocabularyRow[]) if (typeof r.word === 'string') out.set(r.word.toLowerCase(), r)
  } catch {
    return out
  }
  return out
}
