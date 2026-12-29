// scripts/play/open-books/solo-unit-stories-r56.mts
// 56차 — 게시판 §69 물음 답: 섬 4~6 자체 유닛 맞춤 이야기 90편(docs/vocaflow-2.0/PLAY_UNIT_STORY_BOOKS_ISL4-6.json)을
//   소리가 오기 전 개발에서만 혼자 읽기(계약 판 19 §46 · 쓰임 구간 = 그 섬 구간)로 연다. 운영은 이 관문으로 열리지 않는다(낭독 조건 그대로).
//   새 revision(draft)에 solo_read 층을 얹는다: questions·question_judges·text_picture_judges = read_aloud 층 그대로(sha 그대로) ·
//   point_only = 미리 만나기 낱말 전부 · bands = [그 섬 구간] · sound 'waiting' ·
//   usage_judges = AI 한 번(이 세션 · 쪽 해시에 묶음 · 까닭: 그 섬 유닛에 맞춰 쓴 글 — decide-unit-fit · 게시판 §70 됨됨이 다시 봄).
//   그 뒤 setDevRelease(release) — 관문(solo_read)을 다시 돌려 통과한 것만 release 'dev' · dev_gates ['solo_read'].
//   계획만(쓰기 0) · --commit --confirm-sha <sha> --actor <uid> --backup <파일> 일 때만 쓴다. 삭제 없음.
//   되돌리기: 책마다 setDevRelease(unrelease) — 앞 revision 은 그대로 남아 있다(이 스크립트는 행을 지우지 않는다).
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/open-books/solo-unit-stories-r56.mts --out <plan.json> [--commit …]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { checkBundleAgainstBook, savePlayBundle } from '../../../apps/web/src/lib/play-factory/book-shelf-server'
import type { PlayBookBundleElements } from '../../../apps/web/src/lib/play-factory/book-bundle'
import { bundleSha256 } from '../../../apps/web/src/lib/play-factory/book-bundle-hash'
import { evalOpenBook, sortedIlls } from '../../../apps/web/src/lib/play-factory/open-book-eval'
import { bookPagesSha } from '../../../apps/web/src/lib/play-factory/open-book-sha'
import { readReadAloudLayer, type AiJudge, type SoloReadLayer } from '../../../apps/web/src/lib/play-factory/open-book-gate'
import { openBookRightsOk } from '../../../apps/web/src/lib/play-factory/play-license'
import { readPremeet } from '../../../apps/web/src/lib/play-factory/story-words'
import { setDevRelease } from '../../../apps/web/src/lib/play-factory/dev-release-server'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v

const BAND: Record<number, string> = { 4: '3-4', 5: '5-6', 6: '5-6' }
const JUDGE = { model: 'claude-opus-5-5', actor: 'claude-play-integration-r56' }
const list = JSON.parse(fs.readFileSync(path.resolve('../../docs/vocaflow-2.0/PLAY_UNIT_STORY_BOOKS_ISL4-6.json'), 'utf8')) as { books: { island: number; unit: string; title: string; book_id: string; source_id: string }[] }
if (list.books.length !== 90) throw new Error(`목록이 90편이 아니다: ${list.books.length}`)

type Plan = { bookId: string; title: string; island: number; expectedRevision: number; before_sha: string; after_sha: string; elements: Record<string, unknown> }
const plan: { bundles: Plan[] } = { bundles: [] }
const rows: Record<string, unknown>[] = []
for (const item of list.books) {
  const why: string[] = []
  const { data: b } = await db.from('library_books').select('id,source,source_id,license,age_band,illustrations').eq('id', item.book_id).single()
  if (!b || b.source !== 'manual' || b.source_id !== item.source_id) { rows.push({ ...item, pass: false, why: ['book_mismatch'] }); continue }
  const { data: rws } = await db.from('play_book_bundles').select('revision,status,elements,elements_sha256').eq('book_id', item.book_id).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  const cur = rws?.[0] as { revision: number; status: string; elements: Record<string, unknown>; elements_sha256: string } | undefined
  if (!cur) { rows.push({ ...item, pass: false, why: ['bundle_none'] }); continue }
  if (!['draft', 'in_review'].includes(cur.status) || cur.elements.release !== undefined) why.push(`bundle_state(${cur.status}/${String(cur.elements.release)})`)
  if (Number(cur.elements.level) !== item.island) why.push(`level(${String(cur.elements.level)})`)
  if (cur.elements.solo_read !== undefined) why.push('solo_exists')
  const ra = readReadAloudLayer(cur.elements)
  if (!ra) why.push('read_aloud_none')
  if (why.length) { rows.push({ ...item, pass: false, why }); continue }
  const ills = sortedIlls(b.illustrations)
  const pagesSha = bookPagesSha(ills.map((i) => ({ text: i.alt ?? '', url: i.url ?? '' })))
  const usage: AiJudge = { kind: 'ai_review', model: JUDGE.model, actor: JUDGE.actor, at: new Date().toISOString().slice(0, 10), verdict: 'agree', sha: pagesSha,
    note: `섬 ${item.island} 유닛 ${item.unit} 에 맞춰 쓴 자체 이야기 — 쓰임 = 그 섬 구간 ${BAND[item.island]}(decide-unit-fit · 게시판 §70 됨됨이 다시 봄). 소리 전 개발 혼자 읽기만.` }
  const layer: SoloReadLayer = {
    version: 1, bands: [BAND[item.island]], questions: ra!.questions, question_judges: ra!.question_judges, text_picture_judges: ra!.text_picture_judges,
    usage_judges: [usage], point_only: readPremeet(cur.elements).words.map((w) => w.word), sound: 'waiting',
  }
  const elements = { ...cur.elements, solo_read: layer } as unknown as PlayBookBundleElements & Record<string, unknown>
  const check = await checkBundleAgainstBook(item.book_id, elements, db)
  const gate = evalOpenBook(elements, { license_ok: openBookRightsOk(b.source, b.license), age_band: b.age_band, illustrations: b.illustrations }, false)
  if (!check.passed) why.push(...check.issues)
  if (gate.kind !== 'solo_read' || !gate.ok) why.push(`gate:${gate.kind}:${gate.reasons.join('/')}`)
  if (why.length) { rows.push({ ...item, pass: false, why }); continue }
  plan.bundles.push({ bookId: item.book_id, title: item.title, island: item.island, expectedRevision: cur.revision, before_sha: cur.elements_sha256, after_sha: bundleSha256(elements), elements })
  rows.push({ ...item, pass: true })
}
// at(날짜)은 계획 sha 밖 — 같은 날 다시 돌려도 같은 sha
const planSha = createHash('sha256').update(JSON.stringify(canon(plan.bundles.map((b) => [b.bookId, b.expectedRevision, b.before_sha])))).digest('hex')
const summary = { books: list.books.length, pass: plan.bundles.length, byIsland: Object.fromEntries([4, 5, 6].map((k) => [k, plan.bundles.filter((b) => b.island === k).length])), plan_sha: planSha }
fs.writeFileSync(need('out'), JSON.stringify({ summary, rows, plan }, null, 1) + '\n')
console.log(JSON.stringify(summary))
for (const r of rows.filter((x) => !x.pass).slice(0, 12)) console.log(`✗ ${String(r.title)}: ${(r.why as string[]).join(' | ')}`)
if (!args.includes('--commit')) process.exit(0)
if (need('confirm-sha') !== planSha) { console.error(`계획 sha 가 다르다: 지금 ${planSha}`); process.exit(2) }
const actor = need('actor')
fs.writeFileSync(need('backup'), JSON.stringify({ plan_sha: planSha, at: new Date().toISOString(), bundles: plan.bundles.map((b) => ({ bookId: b.bookId, revision: b.expectedRevision, elements_sha256: b.before_sha })) }, null, 1) + '\n')
let saved = 0, released = 0
const refused: string[] = []
for (const b of plan.bundles) {
  const { data: top } = await db.from('play_book_bundles').select('revision,elements_sha256').eq('book_id', b.bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  if (top?.[0]?.revision !== b.expectedRevision || top[0].elements_sha256 !== b.before_sha) throw new Error(`계획 뒤 꾸러미가 바뀜 ${b.title} — 멈춤(${saved}권 씀)`)
  const r = await savePlayBundle(actor, b.bookId, b.expectedRevision, b.elements as unknown as PlayBookBundleElements, false, db)
  if (!r.bundle || r.bundle.elements_sha256 !== b.after_sha) throw new Error(`저장 거절·어긋남 ${b.title} — 멈춤(${saved}권 씀)`)
  saved++
  try { await setDevRelease(r.bundle.id, r.bundle.elements_sha256, 'release', db); released++ } catch (e) { refused.push(`${b.title}: ${(e as Error).message}`) }
}
console.log(JSON.stringify({ saved, released, refused, plan_sha: planSha }))
