// apps/web/src/app/api/csat/imprint/route.ts
//
// **각인판 읽기 전용 경로**(seq 12 A4) — 로그인한 본인 것만. 쓰기는 없다(각인 기록은 `/api/csat/state` 사본 길로 간다).
//   GET                     → { ok, owner, transfer: 유형 id[], recallable: 유형 id[] } — 막대 ② : 전이 문항을 독립 첫 시도에 맞힌 유형(`item-answer` 기록).
//                             recallable = 원장 한 줄에 채우기 재료(fill)가 있는 유형 — 글자는 싣지 않고 id 만(빈 곳 없는 줄은 떠올리기를 열 수 없다).
//                             문항 id · 선지 · 정오 목록은 내보내지 않는다(유형 id 만). 정답 공개를 보류한 시험의 문항은 막대에도 세지 않는다.
//   GET ?type=<유형 id>      → { ok, takeaway: { core, method, line, fill } } — 다시 떠올리기에 쓸 한 줄 하나.
//                             서버 사본 기록이 그 유형의 한 줄을 이미 채웠다고 말할 때만 준다(`filledTypes`) — 아니면 403.
//                             홈 화면 묶음에 26줄을 싣지 않으려는 자리다(한 줄은 판단 뒤에만 보인다 · §1 원칙 2).
// 로그인 확인은 쿠키 클라이언트, 읽기는 서버(service role)로 — state 경로와 같은 까닭(학습자 직접 권한 회수).
import type { SupabaseClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

import { loadItemAnswers } from '@/lib/csat/attempts/item-answer'
import type { DissectionRecord } from '@/lib/csat/dissect'
import { embargoedItemIds } from '@/lib/csat/embargo-gate'
import { filledTypes, transferCorrectTypes } from '@/lib/csat/imprint/board'
import { itemTypeMap } from '@/lib/csat/rail-data'
import { TAKEAWAYS } from '@/lib/csat/takeaway'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'cache-control': 'no-store' }
const RECALLABLE = Object.keys(TAKEAWAYS).filter((k) => TAKEAWAYS[k].fill).sort()

async function session() {
  const auth = await createClient()
  const {
    data: { user },
  } = await auth.auth.getUser()
  return { db: user ? (createAdminClient() as unknown as SupabaseClient) : null, user }
}

function recordShape(v: unknown): v is Pick<DissectionRecord, 'formulas' | 'imprint'> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false
  const r = v as Record<string, unknown>
  return Array.isArray(r.formulas) && (r.imprint === undefined || (typeof r.imprint === 'object' && r.imprint !== null && !Array.isArray(r.imprint)))
}

export async function GET(req: Request) {
  const { db, user } = await session()
  if (!user || !db) return NextResponse.json({ ok: false, error: 'unauthenticated' }, { status: 401, headers: NO_STORE })
  const type = new URL(req.url).searchParams.get('type')

  if (type !== null) {
    const t = Object.hasOwn(TAKEAWAYS, type) ? TAKEAWAYS[type] : null
    if (!t?.fill) return NextResponse.json({ ok: false, error: 'no-line' }, { status: 404, headers: NO_STORE })
    const { data, error } = await db.from('csat_learner_state').select('record').eq('user_id', user.id).maybeSingle()
    if (error) return NextResponse.json({ ok: false, error: 'unavailable' }, { status: 503, headers: NO_STORE })
    const record = (data as { record: unknown } | null)?.record
    if (!recordShape(record) || !filledTypes({ formulas: record.formulas.filter((f) => f && typeof f === 'object'), imprint: record.imprint }).has(type)) {
      return NextResponse.json({ ok: false, error: 'not-filled' }, { status: 403, headers: NO_STORE })
    }
    return NextResponse.json({ ok: true, takeaway: { core: t.core, method: t.method, line: t.line, fill: t.fill } }, { headers: NO_STORE })
  }

  try {
    const [answers, itemTypes] = await Promise.all([loadItemAnswers(db, user.id), itemTypeMap()])
    if (answers.status !== 'ok') return NextResponse.json({ ok: false, error: 'unavailable' }, { status: 503, headers: NO_STORE })
    // 정답 공개를 보류한 시험의 문항은 뺀다 — 막대 하나로도 그 문항의 정오가 드러난다(판정 실패 = 보류)
    const held = await embargoedItemIds(answers.answers.filter((a) => a.phase === 'transfer').map((a) => a.itemRef))
    const open = answers.answers.filter((a) => !held.has(a.itemRef))
    return NextResponse.json({ ok: true, owner: user.id, transfer: transferCorrectTypes(open, (ref) => itemTypes[ref]), recallable: RECALLABLE }, { headers: NO_STORE })
  } catch (e) {
    console.error('[csat-imprint]', e)
    return NextResponse.json({ ok: false, error: 'unavailable' }, { status: 503, headers: NO_STORE })
  }
}
