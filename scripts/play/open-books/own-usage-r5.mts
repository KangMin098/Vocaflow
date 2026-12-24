// scripts/play/open-books/own-usage-r5.mts
// 열리는 책 5차 — 자체 이야기(source manual) 쓰임 판정을 책 행 library_books.curation_metadata.play_usage 에 둔다.
// 카탈로그(library_seed_catalog)는 source 검사 제약에 manual 이 없어 받지 않는다 → 관문은 usageMetaOf 로 책 행을 읽는다.
// 내용 = build-r5 와 같은 두 AI 일치(aloud 1-2 · 글·그림 대조 판정자). play_usage 키 하나만 바꾼다(다른 키 그대로).
// 기본은 계획만. 쓰기: --commit --confirm-sha <sha> --backup <앞 모습 파일>.
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --tsconfig tsconfig.json ../../scripts/play/open-books/own-usage-r5.mts --decisions <r5/decisions.json>
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { readPlayUsage, usageHasDevUse, withPlayUsage, type PlayUsage } from '../../../apps/web/src/lib/play-content/storyweaver-usage'
import { loadLocalRows, withLocalBooks } from './local-books-overlay.mts'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const realDb = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
// 13차: --local-books <rows.json,…> — 아직 넣지 않은 책 행을 읽기 전용으로 덧씌워 계획만(--commit 금지).
const LOCAL = val('local-books')
if (LOCAL && args.includes('--commit')) throw new Error('--local-books 는 계획 전용(--commit 금지)')
const db = LOCAL ? withLocalBooks(realDb, loadLocalRows(LOCAL.split(','))) : realDb

type Judge = { model: string; at: string }
const dec = JSON.parse(fs.readFileSync(need('decisions'), 'utf8')) as { made_at: string; round?: string; read_aloud: { group: string; bookId: string; title: string; text_picture_judges: Judge[] }[] }
const AT = dec.made_at
const own = dec.read_aloud.filter((d) => d.group === 'own')
const usageFor = (judges: Judge[]): PlayUsage => ({
  aloud: { bands: ['1-2'], status: 'draft', reason: `${dec.round ?? '열리는 책 5차'} 두 AI 일치(ai_review) — 운영 확정 아님` },
  drafted_at: AT,
  ai_agreement: { kind: 'ai_review', judges: judges.map((j) => ({ model: j.model, at: j.at })), entries: { aloud: { bands: ['1-2'] } }, drafted_at: AT, at: AT },
})

const { data, error } = await db.from('library_books').select('id,title,source,curation_metadata').in('id', own.map((d) => d.bookId))
if (error || !data) throw new Error(error?.message)
const plan: { book_id: string; title: string; play_usage: PlayUsage }[] = []
for (const d of own) {
  const b = data.find((x: { id: string }) => x.id === d.bookId) as { id: string; title: string; source: string; curation_metadata: Record<string, unknown> | null } | undefined
  if (!b || b.source !== 'manual') throw new Error(`자체 이야기가 아니다 ${d.bookId}`)
  if (readPlayUsage(b.curation_metadata)) throw new Error(`이미 play_usage 있음 ${b.title} — 덮지 않음`)
  const u = usageFor(d.text_picture_judges)
  if (!usageHasDevUse(u)) throw new Error(`쓰임 두 AI 일치가 아님 ${b.title}`)
  plan.push({ book_id: b.id, title: b.title, play_usage: u })
}
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v
const sha = createHash('sha256').update(JSON.stringify(canon(plan))).digest('hex')
console.log(JSON.stringify({ books: plan.length, judges: [...new Set(plan.flatMap((p) => p.play_usage.ai_agreement!.judges.map((j) => j.model)))], plan_sha: sha }))

if (args.includes('--commit')) {
  if (val('confirm-sha') !== sha) { console.error(`계획 sha 가 다르다: 지금 ${sha}`); process.exit(2) }
  fs.writeFileSync(need('backup'), JSON.stringify({ plan_sha: sha, at: new Date().toISOString(), rows: data.map((b: { id: string; curation_metadata: unknown }) => ({ id: b.id, curation_metadata: b.curation_metadata })) }, null, 1) + '\n')
  for (const p of plan) {
    const b = data.find((x: { id: string }) => x.id === p.book_id) as { curation_metadata: unknown }
    const { error: e } = await db.from('library_books').update({ curation_metadata: withPlayUsage(b.curation_metadata, p.play_usage) }).eq('id', p.book_id).eq('source', 'manual')
    if (e) throw new Error(`쓰기 ${p.title}: ${e.message} — 멈춤`)
    console.log(`쓰임 ${p.book_id.slice(0, 8)} ${p.title}`)
  }
}
