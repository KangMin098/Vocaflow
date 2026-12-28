// scripts/play/open-books/isl3-usage-r18.mts
// 열리는 책 18차 ① — 섬 3 유닛 자체 이야기 27편의 쓰임을 고친다(2026-12-25 사용자 결정: 읽어 주기는 섬 3까지 · 혼자 읽기 98%를 채운 편은 혼자 읽기도 섬 3에).
//   쓰임 자리 = library_books.curation_metadata.play_usage(source manual · 카탈로그 행 없음 — usageMetaOf). play_usage 키 하나만 바꾸고 다른 curation_metadata 키는 그대로.
//   읽어 주기(aloud): bands 1-2 → 1-2 + 3-4(칸과 ai_agreement.entries 둘 다) · 혼자 읽기(read · mode alone · 3-4): course-fit-isl23 --stories 결과에서
//   첫 혼자 코스(bookCoverage ≥ COVERAGE.independent)가 섬 3 안인 편만. 두 AI 판정자·drafted_at 은 그대로 두고 flags 에 r18-user-isl3 를 남긴다(구간 규칙은 사용자 결정 · AI 판정 아님).
// 기본 = 계획만(쓰기 0). 쓰기 = --commit --confirm-sha <계획 sha> --backup <파일>(쓰기 전 play_usage 가 계획 때와 다르면 멈춤).
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --tsconfig tsconfig.json ../../scripts/play/open-books/isl3-usage-r18.mts --list <isl3-27.json> --fit <course-fit.json> --out <plan.json> [--commit …]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'

const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const AT = '2026-12-25T00:00:00.000Z'
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v
const sha = (v: unknown) => createHash('sha256').update(JSON.stringify(canon(v))).digest('hex')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const list = JSON.parse(fs.readFileSync(need('list'), 'utf8')) as { id: string; title: string; unit: string }[]
const fit = JSON.parse(fs.readFileSync(need('fit'), 'utf8')) as { rows: { id: string; alone: { island: number; unitInIsland: number; day: number } | null; aloud: { island: number } | null }[] }
if (list.length !== 27) throw new Error(`27편이 아니다: ${list.length}`)
const { data: books, error } = await db.from('library_books').select('id,title,source,curation_metadata').in('id', list.map((x) => x.id))
if (error) throw new Error(error.message)
const rows = []
for (const x of list) {
  const b = books!.find((y: { id: string }) => y.id === x.id)
  if (!b || b.source !== 'manual') throw new Error(`자체 이야기 행이 아니다 ${x.title}`)
  const u0 = b.curation_metadata?.play_usage
  if (!u0?.aloud || JSON.stringify(u0.aloud.bands) !== '["1-2"]' || JSON.stringify(u0.ai_agreement?.entries?.aloud?.bands) !== '["1-2"]') throw new Error(`지금 쓰임이 예상(aloud 1-2)과 다르다 ${x.title}`)
  const f = fit.rows.find((r) => r.id === x.id)
  const alone = !!f?.alone && f.alone.island <= 3
  const rule = '열리는 책 18차 사용자 결정(2026-12-25) — 읽어 주기는 섬 3까지'
  const u1 = {
    ...u0,
    aloud: { ...u0.aloud, bands: ['1-2', '3-4'], reason: `${u0.aloud.reason ?? ''} · ${rule}`.replace(/^ · /, '') },
    ...(alone ? { read: { bands: ['3-4'], mode: 'alone', status: 'draft', reason: `열리는 책 18차 사용자 결정 — 섬 3 코스 안 혼자 읽기 98%(첫 혼자 코스 섬 ${f!.alone!.island}-${f!.alone!.unitInIsland} ${f!.alone!.day}일)` } } : {}),
    flags: [...new Set([...(u0.flags ?? []), 'r18-user-isl3'])],
    ai_agreement: { ...u0.ai_agreement, entries: { ...u0.ai_agreement.entries, aloud: { ...u0.ai_agreement.entries.aloud, bands: ['1-2', '3-4'] }, ...(alone ? { read: { bands: ['3-4'], mode: 'alone' } } : {}) } },
  }
  rows.push({ id: x.id, title: x.title, unit: x.unit, alone, before_sha: sha(u0), play_usage: u1 })
}
const planSha = sha(rows)
const out = { at: AT, books: rows.length, aloud_3_4: rows.length, read_alone_3_4: rows.filter((r) => r.alone).length, plan_sha: planSha, rows }
fs.writeFileSync(need('out'), JSON.stringify(out, null, 1) + '\n')
console.log(JSON.stringify({ books: out.books, aloud_3_4: out.aloud_3_4, read_alone_3_4: out.read_alone_3_4, plan_sha: planSha }))

if (args.includes('--commit')) {
  if (need('confirm-sha') !== planSha) { console.error(`계획 sha 가 다르다: ${planSha}`); process.exit(2) }
  fs.writeFileSync(need('backup'), JSON.stringify({ plan_sha: planSha, at: new Date().toISOString(), books: books!.map((b: { id: string; curation_metadata: unknown }) => ({ id: b.id, curation_metadata: b.curation_metadata })) }, null, 1) + '\n')
  let n = 0
  for (const r of rows) {
    const { data: now, error: e1 } = await db.from('library_books').select('curation_metadata').eq('id', r.id).single()
    if (e1 || sha(now.curation_metadata?.play_usage) !== r.before_sha) throw new Error(`계획 뒤 쓰임이 바뀜 ${r.title} — 멈춤(${n}편 씀)`)
    const { error: e2 } = await db.from('library_books').update({ curation_metadata: { ...now.curation_metadata, play_usage: r.play_usage } }).eq('id', r.id)
    if (e2) throw new Error(`쓰기 ${r.title}: ${e2.message}`)
    n++
  }
  console.log(JSON.stringify({ written: n }))
}
