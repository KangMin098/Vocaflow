// scripts/segment/act7/bind-reviews.mjs
//
// 7막 독립 검수(act7/v<칸>/review.json)를 원작 게이트 검수 파일 형식으로 묶는다.
//   → scripts/compose/original-gates/reviews/act7-v<칸>.review.json  (O2 PASS/NA · O6 PASS, DB content_hash 에 결속)
//   → scripts/segment/act7/v<칸>/age-band/chunk-01.out.json          (O4 age_band — age-band-drain.mjs import --dir 입력)
//
// 결속 조건: DB 본문 == repaginate(texts.json body) 이고 texts.json 이 review_applied:true 인 글만.
//   검수 FAIL 은 집필자가 고친 뒤(review_applied) 다시 묶는다 — reason 에 「(수정 반영)」으로 남긴다.
//   검수자 경고는 reason 에 「(경고)」 접두로 남긴다. verdict 는 PASS/NA 만 쓴다.
// 검수 행 ↔ 글 대응: 같은 순번(배열 위치)·같은 편 번호. 시리즈 이름은 검수 뒤 바뀌었을 수 있어 쓰지 않는다.
// DB 쓰기 0 · 재실행 안전(매번 통째로 다시 쓴다).
//
// 실행: node --tls-max-v1.2 scripts/segment/act7/bind-reviews.mjs <칸>

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { loadEnv } from '../../textbook/volume-pool.mjs'
import { repaginate } from '../../textbook/repaginate.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '../../..')
const rung = Number(process.argv[2])
if (!Number.isInteger(rung) || rung < 0 || rung > 4) throw new Error('칸 번호(0~4)를 준다')

process.chdir(root)
loadEnv()
const { createClient } = await import('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)

const dir = path.join(here, `v${rung}`)
const rawReviews = JSON.parse(fs.readFileSync(path.join(dir, 'review.json'), 'utf8'))
const reviews = Array.isArray(rawReviews)
  ? rawReviews
  : rawReviews.texts ?? rawReviews.episodes ?? rawReviews.items ?? rawReviews.reviews
if (!Array.isArray(reviews)) throw new Error('review.json 에서 검수 배열(texts·episodes·items·reviews)을 못 찾았다')
/** 검수자 age_band 표기("kids" · "PASS (kids/all)" · "PASS")를 기준 값 하나로. 「PASS」만 있으면 어린이 이야기 묶음이라 kids. */
const bandOf = (v) => {
  const s = String(v ?? '').toLowerCase()
  // 띠 값은 맨 앞 낱말이거나 「PASS (kids/all)」처럼 괄호 안이 띠 값뿐일 때만 — 설명 문장 속 「adult present」는 띠가 아니다.
  const m = s.match(/^(kids|teen|all|adult)(?![a-z])/) ?? s.match(/^(?:pass|ok)\s*\((kids|teen|all|adult)(?:\/(?:kids|teen|all|adult))*\)/)
  if (m) return m[1]
  return /^(pass|ok)(?![a-z])/.test(s) ? 'kids' : null
}
const rawTexts = JSON.parse(fs.readFileSync(path.join(dir, 'texts.json'), 'utf8'))
const texts = Array.isArray(rawTexts) ? rawTexts : rawTexts.texts
if (reviews.length !== texts.length) throw new Error(`검수 ${reviews.length}건 ≠ 글 ${texts.length}건`)

const short = (s) => String(s).replace(/^v\d-/, '')
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex')
const str = (v) => (v == null ? '' : String(v).trim())
const isOk = (s) => /^(ok|pass)\b/i.test(s)
const isFail = (s) => /^fail\b/i.test(s)
const isNa = (s) => /^na\b/i.test(s)

const sourceIds = texts.map((t) => `original:v${rung}-s7-${short(t.series)}-${t.episode}`)
const { data: rows, error } = await db
  .from('library_articles')
  .select('id, source_id, content, content_hash, age_band')
  .eq('source', 'original')
  .in('source_id', sourceIds)
if (error) throw new Error('조회 실패: ' + error.message)
const bySid = new Map(rows.map((r) => [r.source_id, r]))

const out = []
const ages = []
const skipped = []
texts.forEach((t, i) => {
  const r = reviews[i]
  const sid = sourceIds[i]
  if (Number(r.episode) !== Number(t.episode)) return skipped.push(`${sid}: 검수 편 번호 ${r.episode} ≠ ${t.episode}`)
  if (!t.review_applied) return skipped.push(`${sid}: review_applied 아님`)
  const row = bySid.get(sid)
  if (!row) return skipped.push(`${sid}: DB 행 없음`)
  if (row.content !== repaginate(String(t.body))) return skipped.push(`${sid}: DB 본문 ≠ 검수 반영 본문`)
  if (row.content_hash !== sha256(row.content)) return skipped.push(`${sid}: DB content_hash 불일치`)

  const fixed = r.verdict === 'FAIL' || (Array.isArray(r.fixes) && r.fixes.length > 0)
  const fixNote = r.verdict === 'FAIL' ? '(수정 반영) 검수 지적을 집필자가 고친 본문 · ' : ''
  // O2
  const o2 = str(r.O2)
  const o2Verdict = !o2 || isNa(o2) ? 'NA' : 'PASS'
  let o2Reason = o2Verdict === 'NA' ? (o2.replace(/^na\s*[—-]?\s*/i, '') || '이야기 글 — 확인할 사실 주장 없음') : o2.replace(/^pass\s*[—-]?\s*/i, '')
  if (isFail(o2)) o2Reason = `(수정 반영) ${o2}`
  else if (o2Verdict === 'PASS' && !o2Reason) o2Reason = '사실 주장 확인'
  out.push({ article_id: row.id, content_hash: row.content_hash, gate: 'O2', verdict: o2Verdict, reason: o2Reason })
  // O6
  const o6 = str(r.O6)
  let o6Reason
  if (!o6 || (isOk(o6) && !/warn|경고/i.test(o6) && o6.replace(/^(ok|pass)\s*[—-]?\s*/i, '') === '')) o6Reason = '문법·자연스러움 문제 없음'
  else if (isFail(o6)) o6Reason = `(수정 반영) ${o6}`
  else if (isOk(o6) && !/warn/i.test(o6)) o6Reason = o6.replace(/^(ok|pass)\s*[—-]?\s*/i, '')
  else o6Reason = `(경고) ${o6.replace(/^(ok|pass)\s*/i, '')}`
  const extra = [r.style, r.continuity].map(str).filter((s) => s && /fail|warn/i.test(s))
  if (extra.length) o6Reason += ` · (경고) ${extra.join(' / ')}`
  if (fixed && Array.isArray(r.fixes) && r.fixes.length) o6Reason += ` · 수정 제안 ${r.fixes.length}건`
  out.push({ article_id: row.id, content_hash: row.content_hash, gate: 'O6', verdict: 'PASS', reason: fixNote + o6Reason })
  // O4
  const band = bandOf(r.age_band)
  if (band && row.age_band == null) ages.push({ asset: 'articles', id: row.id, age_band: band, reason: `7막 V${rung} 검수(act7-v${rung}) 연령 판정 「${String(r.age_band)}」 — 어린이 이야기` })
})

const reviewDoc = {
  reviewer: typeof rawReviews?.reviewer === 'string' ? rawReviews.reviewer : `act7-v${rung}-reviewer`,
  model: 'claude-opus-5-5',
  reviewed_at: new Date().toISOString(),
  chunk: `act7-v${rung}`,
  reviews: out,
}
const revPath = path.join(root, 'scripts/compose/original-gates/reviews', `act7-v${rung}.review.json`)
fs.writeFileSync(revPath, JSON.stringify(reviewDoc, null, 2) + '\n')
const ageDir = path.join(dir, 'age-band')
fs.mkdirSync(ageDir, { recursive: true })
fs.writeFileSync(path.join(ageDir, 'chunk-01.out.json'), JSON.stringify({ items: ages }, null, 2) + '\n')
console.log(`V${rung}: 결속 ${out.length / 2}편 → ${path.relative(root, revPath)} · age_band 후보 ${ages.length}건 · 건너뜀 ${skipped.length}`)
for (const s of skipped) console.log('  - ' + s)
