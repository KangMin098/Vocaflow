// scripts/play/open-books/solo-from-aloud-r30.mts
// 열리는 책 30차 ⑤ — 게시판 §67 답 ①: 열린 바다 후보 가운데 「낭독만」 막힌 책(질문·글그림·미리 만남·쓰임은 이미 두 AI 로 채움)을
//   혼자 읽기(계약 판 19 §46)로 연다. 새 판정 없이 지금 read_aloud 층을 옮긴다:
//   solo_read.questions·question_judges·text_picture_judges = read_aloud 그대로(두 AI · sha 그대로) · point_only = 미리 만나기 낱말 전부
//   (이미 클립 또는 가리키기만으로 통과한 낱말 — 혼자 읽기는 클립 없이 가리키기만) ·
//   usage_judges = 카탈로그 play_usage.ai_agreement 의 판정자(두 AI · 열린 바다 쓰임 · sha = 쪽 해시로 묶음) · bands ['open'] · sound 'waiting'.
//   계획만(쓰기 0) · --commit --confirm-sha <sha> --actor <uid> --backup <파일> 일 때만 새 revision(draft) 저장. 삭제 없음.
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/open-books/solo-from-aloud-r30.mts --out <plan.json> [--commit …]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadStockBooks } from '../../../apps/web/src/lib/play-factory/band-stock-server'
import { isWordless, unmet, usesOpenSea } from '../../../apps/web/src/lib/play-factory/band-stock'
import { checkBundleAgainstBook, savePlayBundle } from '../../../apps/web/src/lib/play-factory/book-shelf-server'
import type { PlayBookBundleElements } from '../../../apps/web/src/lib/play-factory/book-bundle'
import { bundleSha256 } from '../../../apps/web/src/lib/play-factory/book-bundle-hash'
import { evalOpenBook, sortedIlls } from '../../../apps/web/src/lib/play-factory/open-book-eval'
import { bookPagesSha } from '../../../apps/web/src/lib/play-factory/open-book-sha'
import { readReadAloudLayer, type AiJudge, type SoloReadLayer } from '../../../apps/web/src/lib/play-factory/open-book-gate'
import { openBookRightsOk } from '../../../apps/web/src/lib/play-factory/play-license'
import { readPremeet } from '../../../apps/web/src/lib/play-factory/story-words'
import { readPlayUsage } from '../../../apps/web/src/lib/play-content/storyweaver-usage'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v

const stock = await loadStockBooks(db)
const only = stock.filter((b) => usesOpenSea(b.usage) && !isWordless(b) && b.open?.kind === 'read_aloud').filter((b) => {
  const u = unmet(b, 'dev').filter((c) => c !== 'gate')
  return u.length === 1 && u[0] === 'narration'
})
const plan: { bundles: { bookId: string; title: string; seaStage: number | null; expectedRevision: number; before_sha: string; after_sha: string; elements: Record<string, unknown> }[] } = { bundles: [] }
const rows: Record<string, unknown>[] = []
for (const s of only) {
  const why: string[] = []
  const { data: rws } = await db.from('play_book_bundles').select('revision,status,elements,elements_sha256').eq('book_id', s.bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  const cur = rws![0] as { revision: number; status: string; elements: Record<string, unknown>; elements_sha256: string }
  if (!['draft', 'in_review'].includes(cur.status) || cur.elements.release !== undefined) why.push(`bundle_state(${cur.status})`)
  const { data: b } = await db.from('library_books').select('id,source,license,age_band,illustrations').eq('id', s.bookId).single()
  const ills = sortedIlls(b.illustrations)
  const pagesSha = bookPagesSha(ills.map((i) => ({ text: i.alt ?? '', url: i.url ?? '' })))
  const ra = readReadAloudLayer(cur.elements)
  if (!ra) why.push('read_aloud_none')
  const ag = s.usage?.ai_agreement
  if (!ag || ag.judges.length < 1) why.push('usage_agreement_none')
  if (why.length) { rows.push({ bookId: s.bookId, title: s.title, stage: s.seaStage, pass: false, why }); continue }
  const usageJudges: AiJudge[] = ag!.judges.map((j, i) => ({ kind: 'ai_review', model: j.model, actor: `usage-agreement-${i + 1}`, at: j.at, verdict: 'agree', sha: pagesSha, note: 'play_usage.ai_agreement 판정자(열린 바다 쓰임 포함)를 쪽 해시에 묶어 옮김 · 30차' }))
  const layer: SoloReadLayer = {
    version: 1, bands: ['open'], questions: ra!.questions, question_judges: ra!.question_judges, text_picture_judges: ra!.text_picture_judges,
    usage_judges: usageJudges, point_only: readPremeet(cur.elements).words.map((w) => w.word), sound: 'waiting',
  }
  const elements = { ...cur.elements, solo_read: layer } as unknown as PlayBookBundleElements & Record<string, unknown>
  const check = await checkBundleAgainstBook(s.bookId, elements, db)
  const gate = evalOpenBook(elements, { license_ok: openBookRightsOk(b.source, b.license), age_band: b.age_band, illustrations: b.illustrations }, true)
  if (!check.passed) why.push(...check.issues)
  if (gate.kind !== 'solo_read' || !gate.ok) why.push(`gate:${gate.kind}:${gate.reasons.join('/')}`)
  if (why.length) { rows.push({ bookId: s.bookId, title: s.title, stage: s.seaStage, pass: false, why }); continue }
  plan.bundles.push({ bookId: s.bookId, title: s.title, seaStage: s.seaStage, expectedRevision: cur.revision, before_sha: cur.elements_sha256, after_sha: bundleSha256(elements), elements })
  rows.push({ bookId: s.bookId, title: s.title, stage: s.seaStage, pass: true })
}
void readPlayUsage
const planSha = createHash('sha256').update(JSON.stringify(canon(plan))).digest('hex')
const summary = { candidates: only.length, pass: plan.bundles.length, byStage: Object.fromEntries([0, 1, 2, 3, 4].map((k) => [k, rows.filter((r) => r.pass && (r.stage ?? 0) === k).length])), plan_sha: planSha }
fs.writeFileSync(need('out'), JSON.stringify({ summary, rows, plan }, null, 1) + '\n')
console.log(JSON.stringify(summary))
for (const r of rows.filter((x) => !x.pass).slice(0, 10)) console.log(`✗ ${r.title}: ${(r.why as string[]).join(' | ')}`)
if (!args.includes('--commit')) process.exit(0)
if (need('confirm-sha') !== planSha) { console.error(`계획 sha 가 다르다: 지금 ${planSha}`); process.exit(2) }
const actor = need('actor')
fs.writeFileSync(need('backup'), JSON.stringify({ plan_sha: planSha, at: new Date().toISOString(), bundles: plan.bundles.map((b) => ({ bookId: b.bookId, revision: b.expectedRevision, elements_sha256: b.before_sha })) }, null, 1) + '\n')
let n = 0
for (const b of plan.bundles) {
  const { data: top } = await db.from('play_book_bundles').select('revision,elements_sha256').eq('book_id', b.bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  if (top?.[0]?.revision !== b.expectedRevision || top[0].elements_sha256 !== b.before_sha) throw new Error(`계획 뒤 꾸러미가 바뀜 ${b.title} — 멈춤(${n}권 씀)`)
  const r = await savePlayBundle(actor, b.bookId, b.expectedRevision, b.elements as unknown as PlayBookBundleElements, false, db)
  if (!r.bundle || r.bundle.elements_sha256 !== b.after_sha) throw new Error(`저장 거절·어긋남 ${b.title} — 멈춤(${n}권 씀)`)
  n++
}
console.log(JSON.stringify({ written: n, plan_sha: planSha }))
