// scripts/play/open-books/cover-scan-r36.mts
// 36차 ③ (12-28 08:30 조율 3 · 게시판 §82) — 섬 3~6 이야기 책 117권의 홈 표지가 무엇으로 정해지는지 센다. 읽기만.
//   앱 규칙(지금): cover = library_books.cover_image_url || 첫 쪽 그림(today-book-shelf.ts · picture-walk.ts).
//   첫 쪽 그림이 낱말 그림 모음(4×4 시트 · /words-NN.webp · /sheet) 이거나 없으면 표지가 백지·시트가 된다.
//   새 규칙(제안 · 이 스크립트가 고른다): cover_image_url 이 있으면 그것 · 없으면 「첫 그림 쪽」 = 글이 있고 그림이
//   이야기 쪽 그림(story/<id>/pN)인 첫 쪽 · 그것도 없으면 null(표지 없음 표시 — 시트를 표지로 쓰지 않는다).
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/open-books/cover-scan-r36.mts --out <json>
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const out = args[args.indexOf('--out') + 1]
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const ART = JSON.parse(fs.readFileSync('D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/docs/vocaflow-2.0/PLAY_PAGE_ART_REQUEST_ISL2-6.json', 'utf8'))
const stories = (ART.stories as { island: number; story_id: string; book_id: string; title: string }[]).filter((s) => s.island >= 3)

type Ill = { src?: string; url?: string; image?: string; alt?: string }
const srcOf = (i: Ill | undefined) => i?.src ?? i?.url ?? i?.image ?? ''
const kindOf = (s: string) => !s ? 'none' : /\/words-\d+\.webp|sheet|\/pics\//.test(s) ? 'word_sheet' : /\/story\/[^/]+\/p\d+\.webp/.test(s) ? 'story_page' : 'other'

const rows: Record<string, unknown>[] = []
for (let i = 0; i < stories.length; i += 40) {
  const part = stories.slice(i, i + 40)
  const { data, error } = await db.from('library_books').select('id,title,cover_image_url,illustrations').in('id', part.map((s) => s.book_id))
  if (error) throw new Error(error.message)
  const by = new Map((data ?? []).map((b: { id: string }) => [b.id, b]))
  for (const s of part) {
    const b = by.get(s.book_id) as { title: string; cover_image_url: string | null; illustrations: Ill[] | null } | undefined
    const ills = b?.illustrations ?? []
    const first = srcOf(ills[0])
    const now = b?.cover_image_url || first
    const pick = b?.cover_image_url || srcOf(ills.find((x) => kindOf(srcOf(x)) === 'story_page' && (x.alt ?? '').trim())) || null
    rows.push({ island: s.island, story_id: s.story_id, book_id: s.book_id, in_db: !!b, cover_image_url: b?.cover_image_url ?? null,
      first_page: first, first_kind: kindOf(first), cover_now: now, cover_now_kind: kindOf(now), cover_rule: pick,
      first_story_page: pick ? ills.findIndex((x) => srcOf(x) === pick) + 1 : null })
  }
}
const count = (f: (r: Record<string, unknown>) => boolean) => Object.fromEntries([3, 4, 5, 6].map((n) => [n, rows.filter((r) => r.island === n && f(r)).length]))
const summary = {
  books: count(() => true),
  cover_now_not_story_page: count((r) => r.cover_now_kind !== 'story_page'),
  cover_now_word_sheet: count((r) => r.cover_now_kind === 'word_sheet'),
  cover_now_none: count((r) => r.cover_now_kind === 'none'),
  rule_fixes: count((r) => r.cover_now_kind !== 'story_page' && !!r.cover_rule),
  rule_still_none: count((r) => !r.cover_rule),
}
fs.writeFileSync(out, JSON.stringify({ made: '2026-12-28 36차 ③', rule: '표지 = cover_image_url 이 있으면 그것 · 없으면 글이 있는 첫 이야기 쪽 그림 · 없으면 null(시트를 표지로 쓰지 않음)', summary, rows }, null, 1) + '\n')
console.log(JSON.stringify(summary, null, 1))
console.log(JSON.stringify(rows.filter((r) => r.cover_now_kind !== 'story_page').slice(0, 6), null, 1))
