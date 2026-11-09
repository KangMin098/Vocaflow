// apps/web/src/lib/articles/start-learning.ts
//
// 스크립트(아티클) 학습 시작 — published 아티클 본문으로 학습용 texts 행 생성.
// books 의 enroll_library_book(챕터 N개) 과 달리 아티클은 단일 텍스트라 texts 1행.
//
// 재학습 시 중복 생성 방지: texts.source_url 에 'article:{id}' 마커를 저장하고
// 동일 마커가 있으면 기존 행 재사용 (마이그레이션 없이 멱등).
// ⚠️ SELECT→INSERT 두 단계라 UNIQUE 제약 없이는 동시 호출(두 탭 · 서버 리졸버 동시 요청)이 같은 마커 행을 둘 만들 수 있다.
//    그래서 마커 조회는 maybeSingle 이 아니라 **가장 오래된 행 하나**를 고른다 — 중복이 이미 있어도 다시 열 수 있어야 한다
//    (article-practice-actions · set-membership-query 의 같은 조회와 같은 규칙). 경합 자체를 막는 제약은 DB 승인 대상이라 여기서 하지 않는다.
// 완화(DB 제약과 같은 보장이 **아니다**): ① 같은 서버 프로세스 안 동시 호출은 진행 중 Promise 를 공유한다
//    ② INSERT 뒤 마커 행을 다시 읽어 정본(가장 오래된 행)이 따로 있으면 그쪽 id 를 돌려준다 — 두 탭이 같은 행으로 모인다.
//    새로 만든 중복 행은 지우지 않는다(삭제 금지). 목록(useTexts)도 같은 규칙으로 정본 하나만 보여 준다.

'use server'

import { createClient } from '@/lib/supabase/server'
import { pickCanonical, type MarkerRow } from './canonical-text'

type Result = { ok: true; textId: string } | { ok: false; error: string }

// 같은 프로세스 안 진행 중인 시작 요청(사용자·기사 단위). 끝나면 지운다 — 결과를 캐시하지 않는다.
const inFlight = new Map<string, Promise<Result>>()

export async function startArticleLearning(articleId: string): Promise<Result> {
  if (!articleId) return { ok: false, error: '잘못된 요청이에요' }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: '로그인이 필요해요' }

  const key = `${user.id}:${articleId}`
  const running = inFlight.get(key)
  if (running) return running
  const p = startForUser(supabase, user.id, articleId).finally(() => {
    if (inFlight.get(key) === p) inFlight.delete(key)
  })
  inFlight.set(key, p)
  return p
}

async function startForUser(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  articleId: string,
): Promise<Result> {
  const user = { id: userId }
  const marker = `article:${articleId}`

  // 글 단어장 구독 + vocabularies 시드 (책 _enroll_book_subscribe_word_sets 미러).
  //   subscribe_article_word_set 는 auth.uid() 사용 SECURITY DEFINER · 멱등(ON CONFLICT).
  //   단어장 미발행/미생성이어도 무해(0행) — 발행 트리거가 생성하면 다음 진입에 반영.
  const subscribeWordSet = async (): Promise<void> => {
    await (
      supabase as unknown as {
        rpc: (n: string, p: Record<string, unknown>) => Promise<{ error: unknown }>
      }
    ).rpc('subscribe_article_word_set', { p_article_id: articleId })
  }

  // 1) 이미 학습 텍스트가 있으면 재사용 (멱등) — 중복 행이 있으면 가장 오래된 것(정본)을 쓴다
  const { data: existingRows, error: existingErr } = await supabase
    .from('texts')
    .select('id')
    .eq('user_id', user.id)
    .eq('source_url', marker)
    .order('created_at', { ascending: true })
    .limit(1)
  if (existingErr) return { ok: false, error: '학습 시작 여부를 확인할 수 없어요. 잠시 뒤 다시 시도해 주세요.' }
  const existing = Array.isArray(existingRows) ? (existingRows[0] as { id?: unknown } | undefined) : undefined
  if (existing && typeof existing.id === 'string' && existing.id) {
    await subscribeWordSet()
    return { ok: true, textId: existing.id }
  }

  // 2) 아티클 본문 로드 (RLS: published + copyright_safe 만 조회 가능)
  const { data: art, error: artErr } = await supabase
    .from('library_articles')
    .select('title, author, content, cefr_level, status, copyright_safe_in_kr')
    .eq('id', articleId)
    .maybeSingle()
  if (artErr || !art) return { ok: false, error: '스크립트를 찾을 수 없어요' }
  const a = art as {
    title: string
    author: string | null
    content: string | null
    cefr_level: string | null
    status: string
    copyright_safe_in_kr: boolean
  }
  if (a.status !== 'published' || !a.copyright_safe_in_kr || !a.content) {
    return { ok: false, error: '아직 학습할 수 없는 스크립트예요' }
  }

  // 3) 학습용 texts 생성 (source='direct-script' · cyan 커버로 도서와 시각 구분)
  const { data: inserted, error: insErr } = await supabase
    .from('texts')
    .insert({
      user_id: user.id,
      title: a.title,
      content: a.content,
      author: a.author,
      source: 'direct-script',
      source_url: marker,
      cefr_level: a.cefr_level,
      progress_percent: 0,
      cover_from: '#38BDF8',
      cover_to: '#0E7490',
      last_opened: new Date().toISOString(),
    })
    .select('id')
    .single()
  if (insErr || !inserted) {
    return { ok: false, error: '학습 시작 중 오류가 발생했어요' }
  }
  const insertedId = (inserted as { id: string }).id

  // 4) 경합 확인 — 다른 탭이 같은 순간 행을 만들었으면 정본(가장 오래된 행)으로 모은다.
  //    다시 읽기가 실패해도 방금 만든 행은 유효하므로 그대로 쓴다.
  let textId = insertedId
  const { data: after, error: afterErr } = await supabase
    .from('texts')
    .select('id, created_at')
    .eq('user_id', user.id)
    .eq('source_url', marker)
    .order('created_at', { ascending: true })
  if (!afterErr && Array.isArray(after)) {
    const canonical = pickCanonical(
      (after as MarkerRow[]).filter((r) => r && typeof r.id === 'string' && r.id),
    )
    if (canonical) textId = canonical.id
  }
  await subscribeWordSet()
  return { ok: true, textId }
}
