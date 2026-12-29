// scripts/play/bundle/kidfit-apply-r32.mts
// 32차 ① — 슬레이트 밖 책의 아이 적합 판정(chunk-NN.kidfit.json · Claude 한 번)을 library_books 에 적는다.
//   verdict kids 인 책: age_band 가 kids 가 아니면 'kids' 로 · curation_metadata.kid_fit_r32 = 판정(키 하나만 더함 · 다른 키 그대로).
//   verdict not_kids 인 책: age_band 는 그대로 두고 curation_metadata.kid_fit_r32 만 적는다(열린 바다 후보에서 빠진 까닭이 남게).
//   계획만(쓰기 0) → plan sha. --commit --confirm-sha <sha> 일 때만 쓴다. 삭제 없음.
//   되돌리기: 계획 파일의 before(age_band · kid_fit_r32 없음)로 되쓴다.
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --tsconfig tsconfig.json ../../scripts/play/bundle/kidfit-apply-r32.mts --dirs <d1,d2> --out <plan.json> [--commit --confirm-sha <sha>]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'

type Verdict = { bookId: string; title?: string; verdict: 'kids' | 'not_kids'; why: string }
type File = { model: string; actor: string; at: string; kind: string; items: Verdict[] }
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v
const sha = (v: unknown) => createHash('sha256').update(JSON.stringify(canon(v))).digest('hex')

const judged: (Verdict & { judge: Omit<File, 'items'> })[] = []
for (const dir of need('dirs').split(',')) {
  for (const f of fs.readdirSync(dir).filter((x) => /^chunk-\d+\.kidfit\.json$/.test(x)).sort()) {
    const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as File
    const { items, ...meta } = j
    for (const it of items) {
      if (it.verdict !== 'kids' && it.verdict !== 'not_kids') throw new Error(`판정 값이 이상하다 ${it.bookId}: ${it.verdict}`)
      judged.push({ ...it, judge: meta })
    }
  }
}
if (new Set(judged.map((j) => j.bookId)).size !== judged.length) throw new Error('같은 책 판정이 둘')
const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const { data, error } = await db.from('library_books').select('id,title,age_band,curation_metadata').in('id', judged.map((j) => j.bookId))
if (error) throw new Error(error.message)
const rows = new Map((data ?? []).map((r: { id: string }) => [r.id, r as { id: string; title: string; age_band: string | null; curation_metadata: Record<string, unknown> | null }]))
const plan = judged.map((j) => {
  const r = rows.get(j.bookId)
  if (!r) throw new Error(`책 없음 ${j.bookId}`)
  const mark = { verdict: j.verdict, why: j.why, model: j.judge.model, actor: j.judge.actor, kind: j.judge.kind, at: j.judge.at }
  return { bookId: j.bookId, title: r.title, verdict: j.verdict, before: { age_band: r.age_band, had_mark: !!r.curation_metadata?.kid_fit_r32 }, after: { age_band: j.verdict === 'kids' ? 'kids' : r.age_band }, mark }
})
const planSha = sha(plan)
const summary = { books: plan.length, kids: plan.filter((p) => p.verdict === 'kids').length, not_kids: plan.filter((p) => p.verdict === 'not_kids').length, age_band_changes: plan.filter((p) => p.before.age_band !== p.after.age_band).length, plan_sha: planSha }
fs.writeFileSync(need('out'), JSON.stringify({ summary, plan }, null, 1) + '\n')
console.log(JSON.stringify(summary))
if (!args.includes('--commit')) process.exit(0)
if (need('confirm-sha') !== planSha) { console.error(`계획 sha 가 다르다: 지금 ${planSha}`); process.exit(2) }
for (const p of plan) {
  const { data: cur, error: e1 } = await db.from('library_books').select('age_band,curation_metadata').eq('id', p.bookId).single()
  if (e1) throw new Error(e1.message)
  if (cur.age_band !== p.before.age_band) throw new Error(`계획 뒤 age_band 가 바뀜 ${p.bookId}`)
  const { error: e2 } = await db.from('library_books').update({ age_band: p.after.age_band, curation_metadata: { ...(cur.curation_metadata ?? {}), kid_fit_r32: p.mark } }).eq('id', p.bookId)
  if (e2) throw new Error(e2.message)
}
console.log(JSON.stringify({ written: plan.length, plan_sha: planSha }))
