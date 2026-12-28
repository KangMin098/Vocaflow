// scripts/play/open-books/reviews/r23/names/names-plan-r23.mts
// 23차 — 이름 규칙 보완(22차-3 NAME_RULE_PROPOSAL 수락 2026-12-25 · R1 · R2 · g1~g3)으로 premeet.names 쓰기 계획을 만든다(읽기만 · DB 쓰기 0).
// · 대상 = 21차 이름 없음 76권(reviews/r21/names/taskB-classification.json). 쪽 글 = elements.page_words[].text(20차 계획과 같은 근거).
// · 판정 = name-words.judgeNameList(쪽 글, inDict, { common }) — inDict = shared_dictionary(보관 아님) + 코스 낱말(CURRICULUM_UNITS newWords·sightWords)
//   + 기능어(FUNCTION_WORDS · READ_ALOUD_FUNCTION_WORDS) + -s/-ves 기본형 · common(g3) = 기능어 + 16차 자주 쓰는 낱말 300 + 코스 낱말.
// · 계획 행 = 판정 이름이 있고 §34 nameInPages 를 통과하고 지금 premeet.names 가 비어 있는 책. 76권 중 그 밖에 걸린 책은 hits_other 에 적는다(오탐 확인).
// · 개발 열림 확인 = loadStockBooks → devOpenOf(지금) · 쓴 뒤 elements 로 evalOpenBook 다시(관문 결과가 바뀌는지).
// 계획 sha = premeet-names-apply.mts 와 같은 방법. 적용은 premeet-names-apply.mts --plan <이 출력> --commit --confirm-sha <sha> --backup <파일>(승인 뒤).
// 실행(apps/web): node --env-file=<main>/apps/web/.env.local --tls-max-v1.2 ../../node_modules/tsx/dist/cli.mjs --conditions=react-server --tsconfig tsconfig.json
//   ../../scripts/play/open-books/reviews/r23/names/names-plan-r23.mts --out ../../scripts/play/open-books/reviews/r23/names/premeet-names-plan-r23.json [--made <ISO>]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { judgeNameList } from '../../../../../../apps/web/src/lib/play-factory/name-words'
import { nameInPages, checkPremeetSplit } from '../../../../../../apps/web/src/lib/play-factory/premeet-split'
import { bundleSha256 } from '../../../../../../apps/web/src/lib/play-factory/book-bundle-hash'
import { FUNCTION_WORDS } from '../../../../../../apps/web/src/lib/play-factory/book-workbench'
import { READ_ALOUD_FUNCTION_WORDS } from '../../../../../../apps/web/src/lib/play-factory/read-aloud-words'
import { CURRICULUM_UNITS } from '../../../../../../apps/web/src/lib/play-content/curriculum-plan'
import { bookWordBases } from '../../../../../../apps/web/src/lib/play-content/book-reads'
import { loadStockBooks } from '../../../../../../apps/web/src/lib/play-factory/band-stock-server'
import { devOpenOf } from '../../../../../../apps/web/src/lib/play-factory/band-stock'
import { evalOpenBook } from '../../../../../../apps/web/src/lib/play-factory/open-book-eval'
import { usageHasDevUse } from '../../../../../../apps/web/src/lib/play-content/storyweaver-usage'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const here = path.resolve('../../scripts/play/open-books/reviews')
const cls = JSON.parse(fs.readFileSync(path.join(here, 'r21/names/taskB-classification.json'), 'utf8')) as { rows: { bundle_id: string; title: string; cls: string }[] }
const freq300 = (JSON.parse(fs.readFileSync(path.join(here, 'r16/frequent-300-final.json'), 'utf8')) as { word: string }[]).map((f) => f.word.toLowerCase())

// ── 사전 ──
const dict = new Set<string>()
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from('shared_dictionary').select('word,archived').order('word').range(from, from + 999)
  if (error) throw new Error(error.message)
  for (const r of data ?? []) if (r.archived !== true && r.word) dict.add(String(r.word).toLowerCase().replace(/[’‘]/g, "'"))
  if (!data || data.length < 1000) break
}
const course = new Set<string>()
for (const u of CURRICULUM_UNITS) for (const w of [...u.newWords, ...(u.sightWords ?? [])]) course.add(w.toLowerCase())
const fw = new Set([...FUNCTION_WORDS, ...READ_ALOUD_FUNCTION_WORDS])
const vesBases = (k: string) => (k.endsWith('ves') && k.length > 4 ? [`${k.slice(0, -3)}f`, `${k.slice(0, -3)}fe`] : [])
const inDict = (k: string) => dict.has(k) || course.has(k) || fw.has(k) || [...bookWordBases(k).slice(1), ...vesBases(k)].some((b) => dict.has(b) || course.has(b))
const commonSet = new Set([...fw, ...freq300, ...course])
const common = (k: string) => commonSet.has(k)

// ── 꾸러미 ──
type Bundle = { id: string; book_id: string; revision: number; status: string; edition_id: string | null; elements_sha256: string; elements: Record<string, unknown> }
const rows: Bundle[] = []
const ids = cls.rows.map((r) => r.bundle_id)
for (let i = 0; i < ids.length; i += 20) {
  const { data, error } = await db.from('play_book_bundles').select('id,book_id,revision,status,edition_id,elements_sha256,elements').in('id', ids.slice(i, i + 20))
  if (error) throw new Error(error.message)
  rows.push(...(data as Bundle[]))
}
if (rows.length !== ids.length) throw new Error(`꾸러미 ${rows.length}/${ids.length}`)
const pagesOf = (e: Record<string, unknown>) => ((e.page_words as { text?: string }[] | undefined) ?? []).map((p) => String(p.text ?? ''))

// ── 개발 열림(지금) ──
const stock = await loadStockBooks(db)
const devOpen = new Set(devOpenOf(stock).map((b) => b.bookId))
const stockOf = new Map(stock.map((s) => [s.bookId, s]))

type PlanRow = { bundle_id: string; book_id: string; title: string; revision: number; status: string; current_elements_sha256: string; recomputed_current_sha_matches: boolean; names_to_add: string[]; new_elements_sha256: string; judged: { key: string; form: string; where: string; rule: string }[]; latest_revision: boolean; dev_open_now: boolean; release: unknown; dev_gates: unknown; gate_before: { ok: boolean; reasons: string[] } | null; gate_after: { ok: boolean; reasons: string[] } | null; premeet_check_after: string[] }
const plan: PlanRow[] = []
const hitsOther: { title: string; cls: string; judged: unknown }[] = []
const notInPages: { title: string; names: string[] }[] = []
for (const c of cls.rows) {
  const b = rows.find((r) => r.id === c.bundle_id)!
  const pages = pagesOf(b.elements)
  const judged = judgeNameList(pages, inDict, { common })
  if (!judged.length) continue
  const names = judged.map((j) => j.form)
  const missing = names.filter((n) => !nameInPages(n, pages))
  if (missing.length) notInPages.push({ title: c.title, names: missing })
  const pre = (b.elements.premeet ?? {}) as Record<string, unknown>
  const have = Array.isArray(pre.names) ? (pre.names as unknown[]) : []
  if (c.cls !== 'b' || missing.length || have.length) { hitsOther.push({ title: c.title, cls: c.cls, judged }); continue }
  const next = { ...b.elements, premeet: { ...pre, names } }
  const st = stockOf.get(b.book_id)
  let gateAfter: PlanRow['gate_after'] = null
  if (st) {
    const { data: bk, error } = await db.from('library_books').select('illustrations').eq('id', b.book_id).single()
    if (error) throw new Error(error.message)
    const ev = evalOpenBook(next, { license_ok: st.licenseOk, age_band: st.ageBand, illustrations: bk.illustrations } as never, usageHasDevUse(st.usage as never))
    gateAfter = { ok: ev.ok, reasons: ev.reasons }
  }
  plan.push({
    bundle_id: b.id, book_id: b.book_id, title: c.title, revision: b.revision, status: b.status,
    current_elements_sha256: b.elements_sha256, recomputed_current_sha_matches: bundleSha256(b.elements as never) === b.elements_sha256,
    names_to_add: names, new_elements_sha256: bundleSha256(next as never), judged,
    latest_revision: st ? true : false, dev_open_now: devOpen.has(b.book_id), release: b.elements.release ?? null, dev_gates: b.elements.dev_gates ?? null,
    gate_before: st?.open ? { ok: st.open.ok, reasons: st.open.reasons } : null, gate_after: gateAfter,
    premeet_check_after: checkPremeetSplit(next, pages),
  })
}
// 최신 개정인지(같은 책에 더 높은 원문판 개정이 있는가)
for (const p of plan) {
  const { data, error } = await db.from('play_book_bundles').select('revision').eq('book_id', p.book_id).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  if (error) throw new Error(error.message)
  p.latest_revision = data?.[0]?.revision === p.revision
}
plan.sort((a, b) => a.title.localeCompare(b.title))
const planSha = createHash('sha256').update(JSON.stringify(plan.map((r) => [r.bundle_id, r.current_elements_sha256, r.names_to_add]).sort())).digest('hex')
const out = {
  made: `${val('made') ?? '2026-12-25'} read-only`, db: 'jajenrevcbmrpaliomxv',
  rule: 'name-words.judgeNameList (§33 + 22차-3 R1·R2·g1~g3, NAME_RULE_PROPOSAL 수락 2026-12-25) on elements.page_words[].text',
  in_dict: `shared_dictionary(non-archived ${dict.size}) + CURRICULUM_UNITS newWords/sightWords(${course.size}) + FUNCTION_WORDS/READ_ALOUD_FUNCTION_WORDS + -s/-ves bases`,
  common_g3: `NAME_COMMON_DEFAULT + function words + r16 frequent-300-final + course words (${commonSet.size})`,
  hash_method: 'book-bundle-hash.bundleSha256',
  plan_sha256: planSha,
  plan_sha_method: 'sha256(JSON.stringify(rows.map(r=>[bundle_id,current_elements_sha256,names_to_add]).sort()))',
  counts: { books: rows.length, plan_rows: plan.length, hits_other: hitsOther.length, not_in_pages: notInPages.length, dev_open_total: devOpen.size },
  rollback: 'premeet-names-apply.mts --plan <this> --rollback --commit --confirm-sha <plan_sha256> --backup <file> — names → [] where elements_sha256 = new_elements_sha256 (0 rows = changed since, do not force)',
  apply_command: `cd apps/web && node --env-file=D:/workspace/Vocaflow-main-serving/apps/web/.env.local --tls-max-v1.2 ../../node_modules/tsx/dist/cli.mjs --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/open-books/premeet-names-apply.mts --plan ../../scripts/play/open-books/reviews/r23/names/premeet-names-plan-r23.json --commit --confirm-sha ${planSha} --backup ../../scripts/play/open-books/reviews/r23/names/premeet-names-backup-r23.json`,
  approval: '승인 대기 — DB 쓰기(play_book_bundles.elements.premeet.names 4행 · 같은 개정 제자리 갱신 · 삭제 없음). 이 파일을 만든 실행은 쓰지 않았다.',
  dev_open_note: '쓰기는 같은 개정을 제자리 갱신한다(revision·status·release·dev_gates 그대로). 관문 판정(evalOpenBook)은 쓰기 전후 같다(gate_before = gate_after) — 앱 개발 열림 목록(devOpenOf)은 그대로다. 단 듣기 판정 기록(narration-audit)은 elements_sha256 에 묶이므로, 지금 열린 책(dev_open_now)은 쓰기 뒤 다시 발행·관문을 돌리면 narration.audit_stale — 새 sha 로 듣기 판정 기록을 다시 묶어야 한다(narration-audit.mts → read-aloud-release-r6.mts).',
  rows: plan, hits_other: hitsOther, not_in_pages: notInPages,
}
const o = val('out')
if (o) fs.writeFileSync(o, JSON.stringify(out, null, 1) + '\n')
console.log(JSON.stringify({ plan_sha256: planSha, counts: out.counts, rows: plan.map((r) => ({ t: r.title, names: r.names_to_add, rev: r.revision, latest: r.latest_revision, dev_open: r.dev_open_now, release: r.release, gates: r.dev_gates, before: r.gate_before, after: r.gate_after, check: r.premeet_check_after, shaOk: r.recomputed_current_sha_matches })), hits_other: hitsOther, not_in_pages: notInPages }, null, 1))
