// scripts/play/open-books/solo-q-fix-r35.mts
// 35차 ④ (12-28 07:55 조율 4) — 열린 바다 혼자 읽기 'open' 가운데 물음 근거 문장(evidence.quote)이 비어 화면에서 빠진 4권(구현 §79)의 물음을 고친다.
//   물음 = r35/solo-q-fix-4.json(콘텐츠 세션 Claude 가 정답·보기 쪽 그림을 모두 열어 보고 씀) · quote 는 정답 쪽 글에 그대로 · 160자 이하.
//   꾸러미: 최신 revision 의 elements 그대로 + solo_read.questions 만 바꾸고 question_judges 를 새 물음 sha 에 묶은 판정 하나로 바꾼다(text_picture·usage 판정은 쪽 해시라 그대로).
//   release:'dev' · dev_gates 는 그대로 두어 개발 발행이 이어진다. 저장 = savePlayBundle(play_book_bundle_save · 앞 revision 조건 · 삭제 없음).
// 기본은 계획만(쓰기 0) — 계획 sha 를 낸다. 쓰기: --commit --confirm-sha <계획 sha> --actor <uuid> --backup <파일>
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/open-books/solo-q-fix-r35.mts --in <solo-q-fix-4.json> --out <plan.json>
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { savePlayBundle } from '../../../apps/web/src/lib/play-factory/book-shelf-server'
import type { PlayBookBundleElements } from '../../../apps/web/src/lib/play-factory/book-bundle'
import { bundleSha256 } from '../../../apps/web/src/lib/play-factory/book-bundle-hash'
import { evalOpenBook } from '../../../apps/web/src/lib/play-factory/open-book-eval'
import { readAloudQuestionsSha } from '../../../apps/web/src/lib/play-factory/open-book-sha'
import type { AiJudge, ReadAloudQuestion, SoloReadLayer } from '../../../apps/web/src/lib/play-factory/open-book-gate'
import { openBookRightsOk } from '../../../apps/web/src/lib/play-factory/play-license'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v
const norm = (s: string) => s.replace(/\s+/g, ' ').trim()

type Fix = { bookId: string; title: string; question: ReadAloudQuestion; note: string }
const input = JSON.parse(fs.readFileSync(need('in'), 'utf8')) as { model: string; actor: string; at: string; items: Fix[] }
const plan: { bundles: { bookId: string; title: string; expectedRevision: number; before_sha: string; after_sha: string; elements: Record<string, unknown> }[] } = { bundles: [] }
const rows: Record<string, unknown>[] = []
for (const f of input.items) {
  const why: string[] = []
  const { data: rws } = await db.from('play_book_bundles').select('id,revision,status,elements,elements_sha256').eq('book_id', f.bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  const cur = rws![0] as { id: string; revision: number; status: string; elements: Record<string, unknown>; elements_sha256: string }
  const { data: b } = await db.from('library_books').select('id,source,license,age_band,illustrations').eq('id', f.bookId).single()
  const ills = ((b?.illustrations ?? []) as { alt?: string }[])
  const q = f.question
  const ansPage = ills[q.choices[q.answer]]
  const quote = String((q.evidence as { quote?: string }).quote ?? '')
  if (!quote || quote.length > 160 || !norm(ansPage?.alt ?? '').includes(norm(quote))) why.push('quote_not_on_answer_page')
  const old = cur.elements.solo_read as SoloReadLayer | undefined
  if (!old) why.push('no_solo_read')
  const judge: AiJudge = { kind: 'ai_review', model: input.model, actor: input.actor, at: input.at, verdict: 'agree', sha: readAloudQuestionsSha([q]), note: f.note.slice(0, 300) }
  const layer = { ...old, questions: [q], question_judges: [judge] } as SoloReadLayer
  const elements = { ...cur.elements, solo_read: layer } as unknown as PlayBookBundleElements & Record<string, unknown>
  const gate = evalOpenBook(elements, { license_ok: openBookRightsOk(b!.source, b!.license), age_band: b!.age_band, illustrations: b!.illustrations }, false)
  const before = evalOpenBook(cur.elements as unknown as PlayBookBundleElements, { license_ok: openBookRightsOk(b!.source, b!.license), age_band: b!.age_band, illustrations: b!.illustrations }, false)
  // 36차: --gate-same — 섬 이야기 책(열린 바다 관문으로 열리지 않음)은 「고친 뒤 관문 사유가 고치기 전보다 늘지 않음」으로 본다.
  const sameOk = args.includes('--gate-same') && gate.kind === before.kind && gate.reasons.every((r) => before.reasons.includes(r))
  if ((gate.kind !== 'solo_read' || !gate.ok) && !sameOk) why.push(`gate:${gate.kind}:${gate.reasons.join('/')}`)
  rows.push({ bookId: f.bookId, title: f.title, revision: cur.revision, before_gate: `${before.kind}:${before.ok}:${before.reasons.join('/')}`, after_gate: `${gate.kind}:${gate.ok}`, pass: !why.length, why })
  if (!why.length) plan.bundles.push({ bookId: f.bookId, title: f.title, expectedRevision: cur.revision, before_sha: cur.elements_sha256, after_sha: bundleSha256(elements), elements })
}
const planSha = createHash('sha256').update(JSON.stringify(canon(plan))).digest('hex')
fs.writeFileSync(need('out'), JSON.stringify({ plan_sha: planSha, rows, plan }, null, 1) + '\n')
console.log(JSON.stringify({ plan_sha: planSha, rows }, null, 1))
if (!args.includes('--commit')) process.exit(0)

if (need('confirm-sha') !== planSha) { console.error(`계획 sha 가 다르다: 지금 ${planSha}`); process.exit(2) }
const ids = plan.bundles.map((b) => b.bookId)
const { data: pre, error } = await db.from('play_book_bundles').select('id,book_id,revision,status,elements,elements_sha256').in('book_id', ids).is('edition_id', null)
if (error) throw new Error(`앞 모습을 읽지 못함: ${error.message}`)
fs.writeFileSync(need('backup'), JSON.stringify({ plan_sha: planSha, at: new Date().toISOString(), bundles: pre }, null, 1) + '\n')
let n = 0
for (const b of plan.bundles) {
  const { data: top } = await db.from('play_book_bundles').select('revision,elements_sha256').eq('book_id', b.bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  if (top?.[0]?.revision !== b.expectedRevision || top[0].elements_sha256 !== b.before_sha) throw new Error(`계획 뒤 꾸러미가 바뀜 ${b.title} — 멈춤(${n}권 씀)`)
  const r = await savePlayBundle(need('actor'), b.bookId, b.expectedRevision, b.elements as unknown as PlayBookBundleElements, false, db)
  if (!r.bundle) throw new Error(`저장 거절 ${b.title}: ${r.check.issues.join(' | ')} — 멈춤(${n}권 씀)`)
  if (r.bundle.elements_sha256 !== b.after_sha) throw new Error(`저장된 내용이 계획과 다름 ${b.title} — 멈춤`)
  n++
}
console.log(JSON.stringify({ written: n, plan_sha: planSha }))
