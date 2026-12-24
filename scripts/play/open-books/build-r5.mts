// scripts/play/open-books/build-r5.mts
// 열리는 책 5차 §2·§3 — 두 AI 판정 선택표(decisions.json)로 꾸러미·쓰임 쓰기 계획을 만든다(계약 판 11).
//   읽어 줄 책: 자체 이야기(own)·새 본문(asb) 꾸러미 판 1 + level 1 + premeet + read_aloud 층(질문 하나·두 AI 기록)
//              + word_count(두 셈 일치) + series(자체 이야기만 · 섬 1 단원 차례). 쓰임: 카탈로그 play_usage 두 AI 일치(aloud 1-2).
//   그림 산책: 기존 꾸러미 새 revision 에 walk 층(쪽마다 가리킬 것 · 두 AI 기록) + 판권·제목 쪽 excluded → 관문 통과면 개발 발행.
// 기본은 계획만(쓰기 0) — 실제 검사(checkBundleAgainstBook · evalOpenBook)를 돌리고 계획 sha 를 낸다.
// 쓰기: --commit --confirm-sha <계획 sha> --actor <개발 제작자 uid> --backup <앞 모습 파일> (sha 가 같을 때만 · 산책은 그 draft 행 UPDATE — 앞 모습을 먼저 파일로 · 삭제 없음 · 어긋나면 멈춤).
// 실행(apps/web):
//   node --env-file=<.env.local> --tls-max-v1.2 <tsx> --tsconfig tsconfig.json ../../scripts/play/open-books/build-r5.mts \
//     --decisions <r5/decisions.json> --own <r5/bundle-own> --asb <r5/bundle-asb> [--plan-out <파일>]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { checkBundleAgainstBook, savePlayBundle } from '../../../apps/web/src/lib/play-factory/book-shelf-server'
import { BUNDLE_SCHEMA, type PlayBookBundleElements } from '../../../apps/web/src/lib/play-factory/book-bundle'
import { bundleSha256 } from '../../../apps/web/src/lib/play-factory/book-bundle-hash'
import { splitPremeet, type PremeetCandidate } from '../../../apps/web/src/lib/play-factory/premeet-split'
import { wordClipIds } from '../../../apps/web/src/lib/play-factory/story-words'
import { englishTokens } from '../../../apps/web/src/lib/play-factory/guide-words'
import { evalOpenBook, sortedIlls } from '../../../apps/web/src/lib/play-factory/open-book-eval'
import { bookPagesSha, readAloudQuestionsSha, walkPointsSha } from '../../../apps/web/src/lib/play-factory/open-book-sha'
import type { AiJudge, ReadAloudLayer, ReadAloudQuestion, WalkLayer } from '../../../apps/web/src/lib/play-factory/open-book-gate'
import { openBookRightsOk } from '../../../apps/web/src/lib/play-factory/play-license'
import { setDevRelease } from '../../../apps/web/src/lib/play-factory/dev-release-server'
import { readPlayUsage, withPlayUsage, type PlayUsage } from '../../../apps/web/src/lib/play-content/storyweaver-usage'
import { wordClipSrc } from '../../../apps/web/src/lib/play-content/voice'
import { ISLAND_ONE_THEMES } from '../../../apps/web/src/lib/play-content/island-one'
import { loadLocalRows, withLocalBooks } from './local-books-overlay.mts'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const realDb = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
// 13차: --local-books <rows.json,…> — 아직 넣지 않은 책 행을 읽기 전용으로 덧씌워 계획만 낸다(--commit 금지 · 넣기 뒤 덧씌우기 없이 다시 계획하면 같은 sha 여야 한다).
const LOCAL = val('local-books')
if (LOCAL && args.includes('--commit')) throw new Error('--local-books 는 계획 전용(--commit 금지)')
const db = LOCAL ? withLocalBooks(realDb, loadLocalRows(LOCAL.split(','))) : realDb
const ROOT = path.resolve('../..')

type Judge = { model: string; actor: string; at: string; note?: string }
interface RaDecision { group: 'own' | 'asb'; bookId: string; title: string; pagesSha: string; question: ReadAloudQuestion; question_judges: Judge[]; text_picture_judges: Judge[]; title_pages: number[] }
interface WalkDecision { bookId: string; title: string; pagesSha: string; title_pages: number[]; points: WalkLayer['points']; judges: Judge[] }
const dec = JSON.parse(fs.readFileSync(need('decisions'), 'utf8')) as { made_at: string; round?: string; read_aloud: RaDecision[]; walk: WalkDecision[] }
const AT = dec.made_at // 계획 시각 고정 — 같은 입력이면 같은 sha
const agree = (j: Judge, sha: string): AiJudge => ({ kind: 'ai_review', model: j.model, actor: j.actor, at: j.at, verdict: 'agree', sha, ...(j.note ? { note: j.note } : {}) })

interface OutItem { bookId: string; opening: PlayBookBundleElements['opening']; words: string[]; questions: PlayBookBundleElements['questions']; try: PlayBookBundleElements['try']; home_mission_ko: string; talk_card: PlayBookBundleElements['talk_card']; taught?: string[]; names?: string[] }
interface InItem { bookId: string; title: string; pages: { text: string }[]; premeetCandidates: PremeetCandidate[] }
function chunks(dir: string): Map<string, { inp: InItem; out: OutItem }> {
  const m = new Map<string, { inp: InItem; out: OutItem }>()
  for (const f of fs.readdirSync(dir).filter((x) => /^chunk-\d+\.out\.json$/.test(x)).sort()) {
    const inp = JSON.parse(fs.readFileSync(path.join(dir, f.replace('.out', '')), 'utf8')).items as InItem[]
    for (const o of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).items as OutItem[]) {
      const i = inp.find((x) => x.bookId === o.bookId)
      if (i) m.set(o.bookId, { inp: i, out: o })
    }
  }
  return m
}
const drafts = new Map([...chunks(need('own')), ...chunks(need('asb'))])

// 자체 이야기 — 미리 만나기 가르치는 낱말 · 섬 1 단원 차례(30편 전체 기준이라 나중에 편이 더 들어와도 차례가 바뀌지 않는다)
const teach = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/play/own-stories/premeet-teach-words.json'), 'utf8')).stories as Record<string, string[]>
const stories = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/play/own-stories/stories-passed-20261221.json'), 'utf8')).stories as { id: string; unit: string }[]
const unitIdx = (u: string) => { const i = ISLAND_ONE_THEMES.findIndex((t) => t[0] === u); return i < 0 ? -1 : i }
// 8차 유닛 맞춤 이야기(own-unitfit-*) — 미리 만나기 = 그 이야기의 premeet · 따로 묶음(theme:island-1-units, 차례 = 유닛 번호)
const unitFit = new Map((JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/play/own-stories/unit-fit-passed-20261223.json'), 'utf8')).stories as { id: string; unitNo: number; premeet: string[] }[])
  .map((s) => [`own-unitfit-${s.id.replace(/^unit-fit-/, '')}`, s]))
// 11차 섬 2 유닛 맞춤 이야기(own-unitfit2-*) — 미리 만나기 = 이야기 premeet · level 2(섬 2 → 구간 나) · 묶음 theme:island-2-units(차례 = 섬 2 유닛 번호)
const UNIT_FIT2 = path.join(ROOT, 'scripts/play/own-stories/unit-fit2-passed-20261224.json')
const unitFit2 = new Map((fs.existsSync(UNIT_FIT2) ? JSON.parse(fs.readFileSync(UNIT_FIT2, 'utf8')).stories as { id: string; unitNo: number; premeet: string[] }[] : [])
  .map((s) => [`own-unitfit2-${s.id.replace(/^unit-fit2-/, '')}`, s]))
// 13차: --unit-fit2-extra <passed.json> — 섬 2 다시 쓴 편(11차 통과본 밖)도 같은 묶음 · --unit-fit3 <passed.json> — 섬 3(own-unitfit3-*) level 3 · 묶음 theme:island-3-units(차례 = 섬 3 유닛 번호)
for (const s of (val('unit-fit2-extra') ? JSON.parse(fs.readFileSync(val('unit-fit2-extra')!, 'utf8')).stories : []) as { id: string; unitNo: number; premeet: string[] }[]) {
  const k = `own-unitfit2-${s.id.replace(/^unit-fit2-/, '')}`
  if (unitFit2.has(k)) throw new Error(`섬 2 이야기가 겹친다: ${k}`)
  unitFit2.set(k, s)
}
const unitFit3 = new Map((val('unit-fit3') ? JSON.parse(fs.readFileSync(val('unit-fit3')!, 'utf8')).stories as { id: string; unitNo: number; premeet: string[] }[] : [])
  .map((s) => [`own-unitfit3-${s.id.replace(/^unit-fit3-/, '')}`, s]))
const seriesOrder = new Map(stories.slice().sort((a, b) => unitIdx(a.unit) - unitIdx(b.unit) || a.id.localeCompare(b.id)).map((s, i) => [`own-island1-${s.id}`, i + 1]))

// 낱말 수 — 두 셈(서로 다른 구현)이 같을 때만
const countA = (texts: string[]) => texts.reduce((n, t) => n + englishTokens(t).length, 0)
const countB = (texts: string[]) => texts.reduce((n, t) => n + t.split(/\s+/).map((w) => w.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '')).filter((w) => /[A-Za-z]/.test(w)).length, 0)

type Book = { id: string; title: string; source: string; source_id: string; age_band: string | null; license: string | null; illustrations: unknown }
async function book(id: string): Promise<Book> {
  const { data, error } = await db.from('library_books').select('id,title,source,source_id,age_band,license,illustrations').eq('id', id).single()
  if (error || !data) throw new Error(`책 ${id}: ${error?.message}`)
  return data as Book
}
const pagesShaOf = (b: Book) => bookPagesSha(sortedIlls(b.illustrations).map((i) => ({ text: i.alt ?? '', url: i.url ?? '' })))

const usageFor = (judges: Judge[]): PlayUsage => ({
  aloud: { bands: ['1-2'], status: 'draft', reason: `${dec.round ?? '열리는 책 5차'} 두 AI 일치(ai_review) — 운영 확정 아님` },
  drafted_at: AT,
  ai_agreement: { kind: 'ai_review', judges: judges.map((j) => ({ model: j.model, at: j.at })), entries: { aloud: { bands: ['1-2'] } }, drafted_at: AT, at: AT },
})

const plan: { bundles: unknown[]; catalog: unknown[]; releases: unknown[] } = { bundles: [], catalog: [], releases: [] }
const report: string[] = []
const fail: string[] = []

for (const d of dec.read_aloud) {
  const b = await book(d.bookId)
  const dr = drafts.get(d.bookId)
  if (!dr) { fail.push(`${d.bookId.slice(0, 8)} ${d.title}: 꾸러미 초안 없음`); continue }
  if (pagesShaOf(b) !== d.pagesSha) { fail.push(`${d.bookId.slice(0, 8)} ${d.title}: 판정 뒤 쪽 글·그림이 바뀜`); continue }
  const { data: existing } = await db.from('play_book_bundles').select('id').eq('book_id', d.bookId).limit(1)
  if (existing?.length) { fail.push(`${d.bookId.slice(0, 8)} ${d.title}: 꾸러미가 이미 있음(덮지 않음)`); continue }
  const ills = sortedIlls(b.illustrations)
  const texts = ills.filter((_, i) => !d.title_pages.includes(i)).map((i) => (i.alt ?? '').trim()).filter(Boolean)
  const tokens = countA(texts)
  // 미리 만나기 — 자체 이야기는 정한 가르치는 낱말, 새 본문은 초안의 taught
  const storyId = b.source_id.replace(/^own-island1-/, '')
  const uf2 = unitFit2.get(b.source_id)
  const uf3 = unitFit3.get(b.source_id)
  const uf = unitFit.get(b.source_id) ?? uf2 ?? uf3
  const taught = uf ? uf.premeet : d.group === 'own' ? (teach[storyId] ?? []) : (dr.out.taught ?? [])
  const split = splitPremeet(dr.inp.premeetCandidates.map((c) => ({ ...c, layer: 'story' as const })), taught, dr.out.names ?? [], tokens, 0)
  for (const w of split.dropped) { // 기능어라 새 낱말 후보에 없는 가르치는 낱말 — 처음 나오는 쪽으로 직접 넣는다
    const page = dr.inp.pages.findIndex((p) => englishTokens(p.text).includes(w))
    if (page >= 0) split.premeet.words.push({ word: w, layer: 'story', page: page + 1 })
  }
  split.premeet.met = split.premeet.met.filter((m) => !split.premeet.words.some((w) => w.word === m))
  const premeet = { ...split.premeet, words: split.premeet.words.map((w) => ({ ...w, clips: wordClipIds(w.word, d.bookId) })) }
  const pointOnly = premeet.words.filter((w) => !wordClipSrc(w.clips[0]) && !wordClipSrc(w.clips[1])).map((w) => w.word)
  const questions = [d.question]
  const layer: ReadAloudLayer = {
    version: 1, questions,
    question_judges: d.question_judges.map((j) => agree(j, readAloudQuestionsSha(questions))),
    text_picture_judges: d.text_picture_judges.map((j) => agree(j, d.pagesSha)),
    ...(pointOnly.length ? { point_only: pointOnly } : {}),
  }
  const [a, c] = [countA(texts), countB(texts)]
  const elements: PlayBookBundleElements & Record<string, unknown> = {
    schema: BUNDLE_SCHEMA, opening: dr.out.opening, story: { source: 'original' }, words: dr.out.words.map((w) => w.toLowerCase()),
    questions: dr.out.questions, try: dr.out.try, home_mission_ko: dr.out.home_mission_ko, talk_card: dr.out.talk_card,
    level: uf3 ? 3 : uf2 ? 2 : 1, premeet: premeet as PlayBookBundleElements['premeet'], read_aloud: layer,
    ...(a === c ? { word_count: a, word_count_basis: { method: 'pages@1' as const, pages: texts.length, excluded: d.title_pages, counts: [a, c] as [number, number], counted_at: AT } } : {}),
    ...(uf3 ? { series: { id: 'theme:island-3-units', kind: 'theme' as const, order: uf3.unitNo, name: 'Phonics Island unit stories', judged: [] } } : uf2 ? { series: { id: 'theme:island-2-units', kind: 'theme' as const, order: uf2.unitNo, name: 'Letter Island unit stories', judged: [] } } : uf ? { series: { id: 'theme:island-1-units', kind: 'theme' as const, order: uf.unitNo, name: 'Sound Island unit stories', judged: [] } } : {}),
    ...(d.group === 'own' && seriesOrder.has(b.source_id) ? { series: { id: 'theme:island-1', kind: 'theme' as const, order: seriesOrder.get(b.source_id)!, name: 'Sound Island stories', judged: [] } } : {}),
  }
  const check = await checkBundleAgainstBook(d.bookId, elements, db)
  const gate = evalOpenBook(elements, { license_ok: openBookRightsOk(b.source, b.license), age_band: b.age_band, illustrations: b.illustrations }, true)
  const notNarr = gate.reasons.filter((r) => !r.startsWith('narration'))
  report.push(`${d.group} ${d.bookId.slice(0, 8)} ${d.title}: 검사 ${check.passed ? '통과' : check.issues.join(' | ')} · 관문 남은 것 ${gate.reasons.join(',') || '없음'} · 낱말 ${a}/${c} · premeet ${premeet.words.map((w) => w.word).join(',') || '-'}${pointOnly.length ? ` (가리키기만 ${pointOnly.join(',')})` : ''}`)
  if (!check.passed || notNarr.length) { fail.push(`${d.bookId.slice(0, 8)} ${d.title}: ${[...(check.passed ? [] : check.issues), ...notNarr].join(' | ')}`); continue }
  plan.bundles.push({ op: 'save', bookId: d.bookId, title: d.title, expectedRevision: 0, elements })
  const usage = usageFor(d.text_picture_judges)
  if (d.group === 'asb') plan.catalog.push({ op: 'update_play_usage', imported_book_id: d.bookId, play_usage: usage })
  else plan.catalog.push({ op: 'insert', row: { source: 'manual', source_id: b.source_id, title: b.title, language: 'en', imported_book_id: d.bookId, word_count: elements.word_count ?? null, curation_meta: { play_usage: usage } } })
}

for (const d of dec.walk) {
  const b = await book(d.bookId)
  if (pagesShaOf(b) !== d.pagesSha) { fail.push(`${d.bookId.slice(0, 8)} ${d.title}: 판정 뒤 쪽 글·그림이 바뀜`); continue }
  const { data: rows, error } = await db.from('play_book_bundles').select('id,revision,status,elements').eq('book_id', d.bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  if (error || !rows?.length) { fail.push(`${d.bookId.slice(0, 8)} ${d.title}: 꾸러미 없음`); continue }
  const cur = rows[0] as { id: string; revision: number; status: string; elements: Record<string, unknown> }
  // 저장 RPC 는 revision>0 이면 그 행을 UPDATE 한다(새 행 아님) — 초안·검수 대기이고 아직 발행 표시 없는 행만 고친다.
  if (!['draft', 'in_review'].includes(cur.status) || cur.elements.release !== undefined || cur.elements.dev_gates !== undefined) { fail.push(`${d.bookId.slice(0, 8)} ${d.title}: 지금 행이 ${cur.status}${cur.elements.release ? ` · release ${String(cur.elements.release)}` : ''} — 고치지 않음`); continue }
  const basis = (cur.elements.word_count_basis ?? {}) as Record<string, unknown>
  const walk: WalkLayer = { version: 1, points: d.points, judges: d.judges.map((j) => agree(j, walkPointsSha(d.points))) }
  const { release: _r, dev_gates: _g, ...base } = cur.elements
  void _r; void _g
  const elements = { ...base, walk, word_count_basis: { ...basis, excluded: d.title_pages } } as unknown as PlayBookBundleElements & Record<string, unknown>
  const check = await checkBundleAgainstBook(d.bookId, elements, db)
  const { data: cat } = await db.from('library_seed_catalog').select('curation_meta').eq('imported_book_id', d.bookId).limit(1)
  const usageOk = !!readPlayUsage(cat?.[0]?.curation_meta)?.ai_agreement
  const gate = evalOpenBook(elements, { license_ok: openBookRightsOk(b.source, b.license), age_band: b.age_band, illustrations: b.illustrations }, usageOk)
  report.push(`walk ${d.bookId.slice(0, 8)} ${d.title}: 검사 ${check.passed ? '통과' : check.issues.join(' | ')} · 관문 ${gate.ok ? '통과' : gate.reasons.join(',')} · 가리킬 것 ${d.points.length}쪽 · 뺀 쪽 ${d.title_pages.join(',') || '-'}`)
  if (!check.passed || !gate.ok) { fail.push(`${d.bookId.slice(0, 8)} ${d.title}: ${[...(check.passed ? [] : check.issues), ...gate.reasons].join(' | ')}`); continue }
  plan.bundles.push({ op: 'save', bookId: d.bookId, title: d.title, expectedRevision: cur.revision, before_sha: bundleSha256(cur.elements as unknown as PlayBookBundleElements), elements })
  plan.releases.push({ op: 'dev_release', bookId: d.bookId, title: d.title, revision: cur.revision + 1 })
}

const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v
const sha = createHash('sha256').update(JSON.stringify(canon(plan))).digest('hex')
for (const r of report) console.log(r)
for (const f of fail) console.log(`✗ ${f}`)
console.log(JSON.stringify({ bundles: plan.bundles.length, catalog_insert: plan.catalog.filter((c) => (c as { op: string }).op === 'insert').length, catalog_update: plan.catalog.filter((c) => (c as { op: string }).op === 'update_play_usage').length, dev_release: plan.releases.length, failed: fail.length, plan_sha: sha }))
const planOut = val('plan-out')
if (planOut) fs.writeFileSync(planOut, JSON.stringify({ sha, plan }, null, 1) + '\n')

if (args.includes('--commit')) {
  if (val('confirm-sha') !== sha) { console.error(`계획 sha 가 다르다: 지금 ${sha}`); process.exit(2) }
  const actor = need('actor')
  // 되돌리기용 앞 모습 — 고칠 꾸러미 행(그림 산책)·카탈로그 행을 쓰기 전에 파일로 남긴다(UPDATE 는 옛 내용을 지운다)
  const backupFile = need('backup')
  const walkIds = (plan.bundles as { bookId: string; expectedRevision: number }[]).filter((b) => b.expectedRevision > 0).map((b) => b.bookId)
  const asbIds = (plan.catalog as { op: string; imported_book_id?: string }[]).filter((c) => c.op === 'update_play_usage').map((c) => c.imported_book_id!)
  const { data: preB, error: eb } = await db.from('play_book_bundles').select('*').in('book_id', walkIds).is('edition_id', null)
  const { data: preC, error: ec } = await db.from('library_seed_catalog').select('id,imported_book_id,curation_meta').in('imported_book_id', asbIds)
  if (eb || ec) throw new Error(`앞 모습을 읽지 못함: ${eb?.message ?? ec?.message}`)
  fs.writeFileSync(backupFile, JSON.stringify({ plan_sha: sha, at: new Date().toISOString(), bundles: preB, catalog: preC }, null, 1) + '\n')
  console.log(`앞 모습 저장 ${backupFile} (꾸러미 ${preB?.length} · 카탈로그 ${preC?.length})`)
  // ① 쓰임(카탈로그) — 새 본문은 play_usage 키 하나만 바꾸고, 자체 이야기는 새 행
  for (const c of plan.catalog as ({ op: 'insert'; row: Record<string, unknown> } | { op: 'update_play_usage'; imported_book_id: string; play_usage: PlayUsage })[]) {
    if (c.op === 'insert') {
      // --except catalog_insert — 승인한 계획에서 카탈로그 새 행만 빼고 쓴다(같은 sha · 부분집합). 자체 이야기 쓰임은 따로 승인.
      if (args.includes('catalog_insert') && val('except') === 'catalog_insert') { console.log(`카탈로그 새 행 뺌 ${c.row.source_id}`); continue }
      const { data: had } = await db.from('library_seed_catalog').select('id').eq('source', 'manual').eq('source_id', c.row.source_id as string).limit(1)
      if (had?.length) { console.log(`카탈로그 있음 — 건너뜀 ${c.row.source_id}`); continue }
      const { error } = await db.from('library_seed_catalog').insert(c.row)
      if (error) throw new Error(`카탈로그 넣기 ${c.row.source_id}: ${error.message}`)
    } else {
      const { data: rows, error } = await db.from('library_seed_catalog').select('id,curation_meta').eq('imported_book_id', c.imported_book_id)
      if (error || rows?.length !== 1) throw new Error(`카탈로그 행이 하나가 아니다 ${c.imported_book_id}`)
      const { error: e2 } = await db.from('library_seed_catalog').update({ curation_meta: withPlayUsage(rows[0].curation_meta, c.play_usage) }).eq('id', rows[0].id)
      if (e2) throw new Error(`쓰임 쓰기 ${c.imported_book_id}: ${e2.message}`)
    }
  }
  // ② 꾸러미 — 새 revision(draft · 제출 안 함)
  const saved = new Map<string, { id: string; sha: string }>()
  for (const s of plan.bundles as { bookId: string; title: string; expectedRevision: number; before_sha?: string; elements: PlayBookBundleElements }[]) {
    if (s.before_sha) { // 계획 뒤에 행이 바뀌었으면 고치지 않는다
      const { data: now } = await db.from('play_book_bundles').select('elements_sha256,revision,status').eq('book_id', s.bookId).is('edition_id', null).eq('revision', s.expectedRevision).single()
      if (!now || now.elements_sha256 !== s.before_sha) throw new Error(`계획 뒤 행이 바뀜 ${s.title} — 멈춤`)
    }
    const r = await savePlayBundle(actor, s.bookId, s.expectedRevision, s.elements, false, db)
    if (!r.bundle) throw new Error(`저장 거절 ${s.title}: ${r.check.issues.join(' | ')} — 멈춤`)
    const want = bundleSha256(s.elements)
    if (r.bundle.elements_sha256 !== want) throw new Error(`저장된 내용이 계획과 다름 ${s.title} — 멈춤`)
    saved.set(s.bookId, { id: r.bundle.id, sha: r.bundle.elements_sha256 })
    console.log(`저장 ${s.bookId.slice(0, 8)} ${s.title}: r${r.bundle.revision}`)
  }
  // ③ 그림 산책 개발 발행 — 관문을 다시 돌린다(우회 없음)
  for (const rel of plan.releases as { bookId: string; title: string; revision: number }[]) {
    const s = saved.get(rel.bookId) // 이번에 저장한 행·해시에만 — 다른 손이 바꿨으면 setDevRelease 가 해시 불일치로 거절
    if (!s) { console.log(`발행 건너뜀(저장 안 됨) ${rel.title}`); continue }
    try { const x = await setDevRelease(s.id, s.sha, 'release', db); console.log(`개발 발행 ${rel.title}: ${x.release}`) } catch (e) { console.log(`발행 거절 ${rel.title}: ${(e as Error).message}`) }
  }
}
