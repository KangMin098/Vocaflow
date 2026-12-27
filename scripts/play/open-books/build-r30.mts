// scripts/play/open-books/build-r30.mts
// 열리는 책 30차 ② — 열린 바다 「혼자 읽기」(계약 판 19 §46): Claude 한 번 판정(chunk-NN.claude.json) + 자동 검사로 꾸러미 쓰기 계획을 만들고,
//   --commit --confirm-sha <계획 sha> 일 때만 개발 DB 에 쓴다(상시 승인 — 계획·sha·복구를 APPROVAL_QUEUE.md 에 먼저 적는다).
//   통과 = Claude verdict pass · text_picture agree · usage agree · 질문 모양(questionIssues) · 근거 글이 정답 쪽 글에 그대로 · 쪽 해시 같음 · 그림 모두 봄.
//   꾸러미(지금 최신 draft/in_review 행 위에 새 revision · 제출 안 함):
//     elements.solo_read = { version 1 · bands ['open'] · questions · question_judges · text_picture_judges · usage_judges · point_only · sound 'waiting'(소리 대기) }
//     premeet.words = Claude 가 가리킬 쪽을 댄 낱말만(뺀 쪽 아님) · 나머지는 뺀다(혼자 읽기는 가리키기만).
//   같은 제목(다른 판)은 먼저 통과한 한 권만(same_title).
//   읽어 줄 책 층(read_aloud)·낭독(narration_v2)·카탈로그 쓰임은 건드리지 않는다. 관문 미리 돌리기 = evalOpenBook → kind solo_read 통과.
//   쓰기 차례: 앞 모습(꾸러미 행)을 --backup 에 남기고 → 책마다 before_sha·revision 이 계획과 같을 때만 savePlayBundle. 삭제 없음.
//   되돌리기: 새 revision 을 지우지 않고, 개발 발행 전이면 그대로 둬도 앱에 안 보인다(dev_gates 없음). 발행 뒤는 dev-unrelease.mts.
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/open-books/build-r30.mts
//   --export <폴더,…> --out <plan.json> [--commit --confirm-sha <sha> --actor <uid> --backup <파일>]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { checkBundleAgainstBook, savePlayBundle } from '../../../apps/web/src/lib/play-factory/book-shelf-server'
import type { PlayBookBundleElements } from '../../../apps/web/src/lib/play-factory/book-bundle'
import { bundleSha256 } from '../../../apps/web/src/lib/play-factory/book-bundle-hash'
import { evalOpenBook, sortedIlls } from '../../../apps/web/src/lib/play-factory/open-book-eval'
import { bookPagesSha, readAloudQuestionsSha } from '../../../apps/web/src/lib/play-factory/open-book-sha'
import { questionIssues, type AiJudge, type ReadAloudQuestion, type SoloReadLayer } from '../../../apps/web/src/lib/play-factory/open-book-gate'
import { openBookRightsOk } from '../../../apps/web/src/lib/play-factory/play-license'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const readJ = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'))
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v

type Page = { illustration: number; text: string; image: string | null }
type Inp = { bookId: string; title: string; seaStage: number | null; pagesSha: string; bundle: { revision: number; excluded: number[]; premeetWords: { word: string }[] }; pages: Page[] }
type Cl = { bookId: string; pagesSha: string; pages_seen: number; text_picture: { verdict: string; note: string }; usage: { verdict: string; note: string }; question: (ReadAloudQuestion & { evidence: { quote?: string } }) | null; question_note?: string; premeet: { word: string; point_illustration: number | null }[]; verdict: string }

const items: { inp: Inp; cl: Cl | null; meta: { model: string; actor: string; at: string } | null }[] = []
for (const dir of need('export').split(',')) {
  for (const f of fs.readdirSync(dir).filter((x) => /^chunk-\d+\.json$/.test(x)).sort()) {
    const clFile = path.join(dir, f.replace('.json', '.claude.json'))
    const out = fs.existsSync(clFile) ? readJ(clFile) : null
    for (const inp of readJ(path.join(dir, f)).items as Inp[]) {
      const cl = (out?.items as Cl[] | undefined)?.find((x) => x.bookId === inp.bookId) ?? null
      items.push({ inp, cl, meta: out ? { model: String(out.model), actor: String(out.actor ?? 'claude-solo-read-judge-r30'), at: String(out.at ?? out.reviewed_at) } : null })
    }
  }
}

const judge = (m: { model: string; actor: string; at: string }, sha: string, note?: string): AiJudge => ({ kind: 'ai_review', model: m.model, actor: m.actor, at: m.at, verdict: 'agree', sha, ...(note ? { note: note.slice(0, 300) } : {}) })
const norm = (s: string) => s.replace(/\s+/g, ' ').trim()
const plan: { bundles: { bookId: string; title: string; seaStage: number | null; expectedRevision: number; before_sha: string; after_sha: string; elements: Record<string, unknown> }[] } = { bundles: [] }
const rows: Record<string, unknown>[] = []
// 같은 책의 다른 판(제목이 같은 책)은 하나만 — 먼저 통과한 판을 쓴다.
const titleKey = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const passedTitles = new Set<string>()
// 이미 혼자 읽기 층이 있는 꾸러미(앞 묶음에서 썼거나 「낭독만」 옮김)의 제목도 같은 제목 막기에 넣는다 — 다시 돌려도 같은 책 두 판이 생기지 않게.
const already = new Set<string>()
{
  const { data } = await db.from('play_book_bundles').select('book_id').is('edition_id', null).not('elements->solo_read', 'is', null)
  for (const r of data ?? []) already.add(r.book_id)
  const ids = [...already]
  for (let i = 0; i < ids.length; i += 100) {
    const { data: bk } = await db.from('library_books').select('title').in('id', ids.slice(i, i + 100))
    for (const b of bk ?? []) passedTitles.add(titleKey(b.title))
  }
}
for (const { inp, cl, meta } of items) {
  if (already.has(inp.bookId)) { rows.push({ bookId: inp.bookId, title: inp.title, stage: inp.seaStage, pass: false, why: ['already_solo'] }); continue }
  const why: string[] = []
  if (passedTitles.has(titleKey(inp.title))) { rows.push({ bookId: inp.bookId, title: inp.title, stage: inp.seaStage, pass: false, why: ['same_title'] }); continue }
  if (!cl || !meta) { rows.push({ bookId: inp.bookId, title: inp.title, stage: inp.seaStage, pass: false, why: ['claude_none'] }); continue }
  if (cl.verdict !== 'pass') why.push('claude_fail')
  if (cl.text_picture.verdict !== 'agree') why.push('text_picture')
  if (cl.usage.verdict !== 'agree') why.push('usage')
  if (!cl.question) why.push('question.none')
  const { data: b } = await db.from('library_books').select('id,source,license,age_band,illustrations').eq('id', inp.bookId).single()
  const ills = sortedIlls(b.illustrations)
  const pagesSha = bookPagesSha(ills.map((i) => ({ text: i.alt ?? '', url: i.url ?? '' })))
  if (pagesSha !== inp.pagesSha || cl.pagesSha !== inp.pagesSha) why.push('pages_changed')
  if (cl.pages_seen < inp.pages.filter((p) => p.image).length) why.push('pages_not_all_seen')
  const gp = inp.pages.map((p) => ({ text: p.text, image: !!p.image }))
  const excluded = new Set(inp.bundle.excluded)
  if (cl.question) {
    const qi = questionIssues(cl.question, gp)
    if (qi.length) why.push(`question.shape:${qi.join('/')}`)
    else {
      const ev = cl.question.evidence
      if (cl.question.choices.some((c) => excluded.has(c))) why.push('question.on_excluded')
      if (!ev.quote || !norm(inp.pages[ev.illustration]?.text ?? '').includes(norm(ev.quote))) why.push('question.quote')
    }
  }
  if (why.length) { rows.push({ bookId: inp.bookId, title: inp.title, stage: inp.seaStage, pass: false, why, notes: { tp: cl.text_picture.note, usage: cl.usage.note, q: cl.question_note ?? '' } }); continue }

  const { data: rws } = await db.from('play_book_bundles').select('id,revision,status,elements,elements_sha256').eq('book_id', inp.bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  const cur = rws![0] as { revision: number; status: string; elements: Record<string, unknown>; elements_sha256: string }
  if (cur.revision !== inp.bundle.revision) why.push('bundle_changed')
  if (!['draft', 'in_review'].includes(cur.status) || cur.elements.release !== undefined || cur.elements.dev_gates !== undefined) why.push(`bundle_state(${cur.status})`)
  const pointed = new Set(cl.premeet.filter((p) => p.point_illustration != null && !excluded.has(p.point_illustration) && inp.pages[p.point_illustration]?.image).map((p) => p.word.toLowerCase()))
  const pmOld = (cur.elements.premeet ?? {}) as Record<string, unknown> & { words?: { word: string }[] }
  const words = (pmOld.words ?? []).filter((w) => pointed.has(w.word.toLowerCase()))
  const dropped = (pmOld.words ?? []).filter((w) => !pointed.has(w.word.toLowerCase())).map((w) => w.word)
  const q: ReadAloudQuestion = { prompt_ko: cl.question!.prompt_ko, choices: cl.question!.choices, answer: cl.question!.answer, evidence: cl.question!.evidence }
  const qSha = readAloudQuestionsSha([q])
  const layer: SoloReadLayer = {
    version: 1, bands: ['open'], questions: [q],
    question_judges: [judge(meta, qSha)], text_picture_judges: [judge(meta, pagesSha, cl.text_picture.note)], usage_judges: [judge(meta, pagesSha, cl.usage.note)],
    point_only: words.map((w) => w.word), sound: 'waiting',
  }
  const elements = { ...cur.elements, premeet: { ...pmOld, words }, solo_read: layer } as unknown as PlayBookBundleElements & Record<string, unknown>
  const check = await checkBundleAgainstBook(inp.bookId, elements, db)
  const gate = evalOpenBook(elements, { license_ok: openBookRightsOk(b.source, b.license), age_band: b.age_band, illustrations: b.illustrations }, false)
  if (!check.passed) why.push(...check.issues)
  if (gate.kind !== 'solo_read' || !gate.ok) why.push(`gate:${gate.kind}:${gate.reasons.join('/')}`)
  if (why.length) { rows.push({ bookId: inp.bookId, title: inp.title, stage: inp.seaStage, pass: false, why }); continue }
  plan.bundles.push({ bookId: inp.bookId, title: inp.title, seaStage: inp.seaStage, expectedRevision: cur.revision, before_sha: cur.elements_sha256, after_sha: bundleSha256(elements), elements })
  passedTitles.add(titleKey(inp.title))
  rows.push({ bookId: inp.bookId, title: inp.title, stage: inp.seaStage, pass: true, point_only: words.length, premeet_dropped: dropped })
}
const planSha = createHash('sha256').update(JSON.stringify(canon(plan))).digest('hex')
const byStage = (pass: boolean) => Object.fromEntries([1, 2, 3, 4].map((s) => [s, rows.filter((r) => r.stage === s && r.pass === pass).length]))
const why = new Map<string, number>()
for (const r of rows.filter((x) => !x.pass)) for (const w of r.why as string[]) { const k = w.split(/[(:]/)[0]; why.set(k, (why.get(k) ?? 0) + 1) }
const summary = { books: rows.length, pass: rows.filter((r) => r.pass).length, passByStage: byStage(true), failByStage: byStage(false), why: Object.fromEntries(why), plan_sha: planSha, bundles: plan.bundles.length }
fs.writeFileSync(need('out'), JSON.stringify({ summary, rows, plan }, null, 1) + '\n')
console.log(JSON.stringify(summary))
if (!args.includes('--commit')) process.exit(0)

if (need('confirm-sha') !== planSha) { console.error(`계획 sha 가 다르다: 지금 ${planSha}`); process.exit(2) }
const actor = need('actor')
const ids = plan.bundles.map((b) => b.bookId)
const pre: unknown[] = []
for (let i = 0; i < ids.length; i += 50) {
  const { data, error } = await db.from('play_book_bundles').select('id,book_id,revision,status,elements_sha256').in('book_id', ids.slice(i, i + 50)).is('edition_id', null)
  if (error) throw new Error(`앞 모습을 읽지 못함: ${error.message}`)
  pre.push(...(data ?? []))
}
fs.writeFileSync(need('backup'), JSON.stringify({ plan_sha: planSha, at: new Date().toISOString(), bundles: pre }, null, 1) + '\n')
let n = 0
for (const b of plan.bundles) {
  const { data: top } = await db.from('play_book_bundles').select('revision,elements_sha256').eq('book_id', b.bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  if (top?.[0]?.revision !== b.expectedRevision || top[0].elements_sha256 !== b.before_sha) throw new Error(`계획 뒤 꾸러미가 바뀜 ${b.title} — 멈춤(${n}권 씀)`)
  const r = await savePlayBundle(actor, b.bookId, b.expectedRevision, b.elements as unknown as PlayBookBundleElements, false, db)
  if (!r.bundle) throw new Error(`저장 거절 ${b.title}: ${r.check.issues.join(' | ')} — 멈춤(${n}권 씀)`)
  if (r.bundle.elements_sha256 !== b.after_sha) throw new Error(`저장된 내용이 계획과 다름 ${b.title} — 멈춤`)
  n++
}
console.log(JSON.stringify({ written: n, plan_sha: planSha }))
