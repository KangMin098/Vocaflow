// apps/web/src/lib/flashcard/hub-words.ts
//
// /flashcard hub 일반 진입 (set/text 스코프 없음) → 사용자 SRS 큐의 due 단어를
// FlashcardWord[] 로 변환 (mock 대체). 워크스페이스 스코프 진입(scoped-words)과 짝.
//
// 쿼리는 lib/wordvault/study-queries.fetchStudyVocabularies(due 우선 + cap) 단일 출처 재사용,
// FSRS 상태는 rowToCard 로 실제 vocabularies row 에서 hydrate (세션 인터벌 미리보기 정합).
// 영속화는 FlashcardSession 이 pushPendingResult → flushPendingSession 으로 처리(서버 권위 재계산).

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@vocaflow/types'

import { createInitialSRS } from '@/lib/srs/sm2'
import { rowToCard, type VocabularyRow } from '@/lib/srs/supabase-adapter'
import { blankSurface } from '@/lib/text/surface-match'
import { STUDY_SESSION_CAP } from '@/lib/wordvault/study-queries'
import type { VocabRow } from '@/lib/wordvault/browse-queries'
import { fetchDictExtras, exampleKey } from '@/lib/flashcard/dict-extras'
import type { FlashcardWord } from '@/types/flashcard'

/** 한 hub 세션에 섞는 새 카드(next_review_at NULL) 상한 — due 복습이 새 카드에 밀리지 않게. */
export const HUB_NEW_CARD_CAP = 10

const HUB_COLUMNS =
  'id, word, meaning, example_sentence, pronunciation, pos, cefr_level, difficulty, stability, last_review_at, next_review_at, module_history, review_count, text_id, shared_set_id, created_at'

/**
 * hub 큐 조립 — ① due(next_review_at ≤ now, 임박순) → ② 새 카드(상한 newCap) →
 * ③ 둘 다 없을 때만 아직 때가 안 된 카드. 전체 상한 cap.
 * (예전에는 next_review_at NULLS FIRST 한 줄 정렬이라 새 카드가 50장을 다 차지해 due 복습이 영영 안 왔다.)
 */
export function composeHubQueue(
  due: readonly VocabRow[],
  fresh: readonly VocabRow[],
  notYetDue: readonly VocabRow[],
  cap: number = STUDY_SESSION_CAP,
  newCap: number = HUB_NEW_CARD_CAP,
): VocabRow[] {
  const head = due.slice(0, cap)
  const out = [...head, ...fresh.slice(0, Math.max(0, Math.min(newCap, cap - head.length)))]
  return out.length > 0 ? out : notYetDue.slice(0, cap)
}

/**
 * hub 진입 학습 단어 — due 복습 먼저, 새 카드는 상한만큼, 나머지가 없을 때만 미래 카드.
 * 빈 배열이면 호출부에서 빈 상태 안내(mock 으로 폴백 금지).
 */
export async function fetchDueFlashcardWords(
  client: SupabaseClient<Database>,
  userId: string,
  now: Date = new Date(),
): Promise<FlashcardWord[]> {
  const iso = now.toISOString()
  const base = () => client.from('vocabularies').select(HUB_COLUMNS).eq('user_id', userId)
  const [dueRes, newRes] = await Promise.all([
    base()
      .not('next_review_at', 'is', null)
      .lte('next_review_at', iso)
      .order('next_review_at', { ascending: true })
      .order('created_at', { ascending: true })
      .limit(STUDY_SESSION_CAP),
    base().is('next_review_at', null).order('created_at', { ascending: true }).limit(HUB_NEW_CARD_CAP),
  ])
  if (dueRes.error) throw dueRes.error
  if (newRes.error) throw newRes.error
  const due = (dueRes.data ?? []) as unknown as VocabRow[]
  const fresh = (newRes.data ?? []) as unknown as VocabRow[]
  let later: VocabRow[] = []
  if (due.length === 0 && fresh.length === 0) {
    const laterRes = await base()
      .gt('next_review_at', iso)
      .order('next_review_at', { ascending: true })
      .order('created_at', { ascending: true })
      .limit(STUDY_SESSION_CAP)
    if (laterRes.error) throw laterRes.error
    later = (laterRes.data ?? []) as unknown as VocabRow[]
  }
  return adaptPersonalFlashcardRows(client, composeHubQueue(due, fresh, later))
}

/** 개인 단어 행의 ID·뜻·FSRS를 유지한다. 범위와 상한은 호출부가 먼저 확정한다. */
export async function adaptPersonalFlashcardRows(
  client: SupabaseClient<Database>,
  rows: readonly VocabRow[],
): Promise<FlashcardWord[]> {
  // 사전 부가정보(연어+다의어+어원)는 vocabularies 가 아닌 shared_dictionary/word_root_links 소유
  // → 단어 배치로 보강(scoped-words 공용 헬퍼). 정답면 절제 노출(Progressive Disclosure). 실패해도 카드 렌더 그대로.
  const extras = await fetchDictExtras(
    client,
    rows.map((r) => r.word),
  )

  return rows.map((r) => {
    const example = r.example_sentence ?? ''
    const ex = extras.get(r.word.toLowerCase())
    return {
      id: r.id,
      text: r.word,
      meaning: r.meaning ?? '',
      pronunciation: r.pronunciation ?? '',
      pos: r.pos ?? '',
      exampleSentence: example,
      // hub 단어는 사전 inflected_forms 미보유 → 규칙 기반 빈칸 fallback
      exampleSentenceWithBlank: example ? blankSurface(example, r.word) : '',
      collocations: ex?.collocations,
      derived: ex?.derived,
      synonyms: ex?.synonyms,
      antonyms: ex?.antonyms,
      senses: ex?.senses,
      exampleTranslation: ex?.exampleTranslations?.[exampleKey(example ?? '')],
      roots: ex?.roots,
      mnemonic: ex?.mnemonic,
      textId: r.text_id ?? r.id,
      textTitle: '내 단어장',
      textChapter: '',
      srs: createInitialSRS(),
      // 실제 FSRS 상태 hydrate — VocabRow 는 rowToCard 가 쓰는 FSRS 컬럼을 모두 포함
      srsV2: rowToCard(r as unknown as VocabularyRow),
    } satisfies FlashcardWord
  })
}
