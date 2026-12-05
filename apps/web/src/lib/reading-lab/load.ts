// apps/web/src/lib/reading-lab/load.ts
//
// 구문독해 동작판의 서버 로더 — 학습자 칸에서 읽히는 발행 글(실측)에서 문장을 가져온다. 읽기 전용.
//   · 칸: 진단된 칸이 있으면 그 칸, 없으면 중등 구간 위 끝(V5).
//   · 글: library_articles status='published' · readable_from_v ≤ 칸 · age_band kids/all
//     (중등은 미성년 — 미판정·teen·adult 는 이 판에 싣지 않는다).
// 못 읽으면 null — 화면은 「준비 중」으로 정직하게 보인다(0 으로 접지 않는다).

import 'server-only'

import { loadMyPosition } from '@/lib/curriculum/my-position'
import { createClient } from '@/lib/supabase/server'

import { pickSentences } from './chunk'

export const DEFAULT_RUNG = 5
const MINOR_AGE_BANDS = ['kids', 'all'] as const

export interface LabSentence {
  text: string
  articleId: string
  articleTitle: string
  readableFrom: number
}

export interface ReadingLabData {
  rung: number
  diagnosed: boolean
  /** 조건에 맞는 발행 글 수(실측) */
  articleCount: number
  sentences: LabSentence[]
}

export async function loadReadingLab(maxSentences = 6): Promise<ReadingLabData | null> {
  try {
    const me = await loadMyPosition()
    const diagnosed = me?.level != null
    const rung = diagnosed ? (me!.level as number) : DEFAULT_RUNG
    const sb = await createClient()
    const { data, error, count } = await sb
      .from('library_articles')
      .select('id, title, content, readable_from_v', { count: 'exact' })
      .eq('status', 'published')
      .not('readable_from_v', 'is', null)
      .lte('readable_from_v', rung)
      .in('age_band', [...MINOR_AGE_BANDS])
      .order('readable_from_v', { ascending: false })
      .limit(20)
    if (error || !Array.isArray(data)) return null
    const sentences: LabSentence[] = []
    for (const row of data as { id: string; title: string | null; content: string | null; readable_from_v: number }[]) {
      if (sentences.length >= maxSentences) break
      for (const text of pickSentences(row.content ?? '', 2)) {
        if (sentences.length >= maxSentences) break
        sentences.push({ text, articleId: row.id, articleTitle: row.title ?? '', readableFrom: row.readable_from_v })
      }
    }
    return { rung, diagnosed, articleCount: count ?? data.length, sentences }
  } catch {
    return null
  }
}
