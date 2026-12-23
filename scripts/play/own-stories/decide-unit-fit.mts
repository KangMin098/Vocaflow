// scripts/play/own-stories/decide-unit-fit.mts
// 열리는 책 8차 ④ — 두 AI 판정(reviews/r8/unit-fit-r{1,2,3}-{claude,codex}.json)과 고정본(unit-fit-passed-20261223.json)으로
// build-r5.mts 가 읽는 선택표(decisions.json)를 만든다. 쓰기는 출력 파일 하나(DB 읽기만: 책 쪽 sha).
//   질문 = 이야기의 질문 · 판정자 = 그 이야기가 통과한 회차의 Claude·Codex(둘 다 pass 여야) · 판정 시각이 파일 시각보다 늦으면 파일 시각.
// 실행(apps/web):
//   node --env-file=<.env.local> --tls-max-v1.2 <tsx> --tsconfig tsconfig.json ../../scripts/play/own-stories/decide-unit-fit.mts --out <decisions.json>
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { bookPagesSha } from '../../../apps/web/src/lib/play-factory/open-book-sha'
import { sortedIlls } from '../../../apps/web/src/lib/play-factory/open-book-eval'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const out = args[args.indexOf('--out') + 1]
if (!args.includes('--out') || !out) throw new Error('--out 필요')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const ROOT = path.resolve('../..')
const R8 = path.join(ROOT, 'scripts/play/open-books/reviews/r8')

type Review = { model: string; reviewed_at: string; stories: { id: string; verdict: string; question_ok?: boolean; picture_match?: boolean }[]; at: string }
const review = (round: number, who: 'claude' | 'codex'): Review => {
  const p = path.join(R8, `unit-fit-r${round}-${who}.json`)
  const j = JSON.parse(fs.readFileSync(p, 'utf8')) as Review
  const m = fs.statSync(p).mtime
  const t = new Date(j.reviewed_at)
  // 판정자가 지어 쓴 시각(파일보다 늦거나 자정 고정값)은 파일 시각으로
  j.at = !Number.isFinite(t.getTime()) || t > m || /T00:00:00(\.000)?Z$/.test(j.reviewed_at) ? m.toISOString() : t.toISOString()
  return j
}
const passed = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/play/own-stories/unit-fit-passed-20261223.json'), 'utf8')) as {
  stories: { id: string; title: string; question: unknown; review: { round: number } }[]
}
const ids = new Map<string, string>() // story id → book id
const { data: rows, error } = await db.from('library_books').select('id,title,source_id,illustrations').like('source_id', 'own-unitfit-%')
if (error) throw new Error(error.message)
const byStory = new Map((rows ?? []).map((r) => [String(r.source_id).replace(/^own-unitfit-/, 'unit-fit-'), r]))

const read_aloud: unknown[] = []
const failed: string[] = []
for (const s of passed.stories) {
  const b = byStory.get(s.id)
  if (!b) { failed.push(`${s.id}: 책 행 없음`); continue }
  ids.set(s.id, b.id)
  const round = s.review.round
  const judges = (['claude', 'codex'] as const).map((who) => {
    const r = review(round, who)
    const v = r.stories.find((x) => x.id === s.id)
    if (!v || v.verdict !== 'pass' || v.question_ok === false || v.picture_match === false) return null
    return { who, model: r.model, actor: `${who}-r8-unitfit-r${round}`, at: r.at }
  })
  if (judges.some((j) => !j)) { failed.push(`${s.id}: ${round}회차 두 AI 통과 아님`); continue }
  const pagesSha = bookPagesSha(sortedIlls(b.illustrations).map((i) => ({ text: i.alt ?? '', url: i.url ?? '' })))
  read_aloud.push({
    group: 'own', bookId: b.id, title: b.title, pagesSha, usageDevOk: false, question: s.question,
    question_judges: judges.map((j) => ({ model: j!.model, actor: j!.actor, at: j!.at, note: `열리는 책 8차 ${round}회차 질문 판정(question_ok)` })),
    text_picture_judges: judges.map((j) => ({ model: j!.model, actor: j!.actor, at: j!.at })),
    title_pages: [],
  })
}
const made_at = '2026-12-23T12:00:00.000Z' // 계획 시각 고정 — 같은 입력이면 같은 sha
fs.writeFileSync(out, JSON.stringify({ made_at, round: '열리는 책 8차', read_aloud, walk: [], failed }, null, 1) + '\n')
console.log(JSON.stringify({ read_aloud: read_aloud.length, failed }))
