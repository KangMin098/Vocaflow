// apps/web/src/lib/play-kid/words.ts
//
// 서버 전용 — 소리 놀이 낱말 읽기(읽기만). `dictionary_kid_core` 0층 ∩ `shared_dictionary`
// 중 그릴 수 있는 것(`DRAWABLES`)만 돌려준다. 실패하면 빈 배열 — 화면이 「준비 중」을 보인다.

import { createClient } from '@/lib/supabase/server'

import { DRAWABLES, filterDrawable, type KidWord } from './drawables'

export async function loadKidWords(): Promise<KidWord[]> {
  const supabase = await createClient()
  const candidates = DRAWABLES.map((d) => d.word)
  // dictionary_kid_core 는 생성된 DB 타입에 아직 없다(2026-12-05 새 표) — 이 조회만 타입을 푼다.
  const untyped = supabase as unknown as {
    from: (t: string) => {
      select: (c: string) => {
        eq: (k: string, v: number) => {
          in: (k: string, v: string[]) => PromiseLike<{ data: Array<{ word: string }> | null; error: unknown }>
        }
      }
    }
  }
  const core = await untyped
    .from('dictionary_kid_core')
    .select('word')
    .eq('kid_v_level', 0)
    .in('word', candidates)
  if (core.error || !core.data?.length) return []
  const tier0 = core.data.map((r) => r.word)
  const dict = await supabase.from('shared_dictionary').select('word, meaning_ko').in('word', tier0)
  if (dict.error || !dict.data) return []
  return filterDrawable(dict.data as Array<{ word: string; meaning_ko: string | null }>)
}
