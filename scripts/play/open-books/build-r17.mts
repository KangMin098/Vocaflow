// scripts/play/open-books/build-r17.mts
// 열리는 책 17차 ② — 낭독 80권의 두 AI 판정(Claude 청크 + Codex 책당 1회)으로 꾸러미·쓰임 쓰기 계획을 만든다(계획만 · 쓰기 0).
//   통과 = 글·그림 대조 두 AI pass + 질문 Codex agree + 쓰임 Claude suitable · Codex agree · 구간 같음 + 뺀 쪽 Codex agree.
//   꾸러미(지금 최신 draft 행 그대로 위에): read_aloud 층(질문 하나 · question_judges · text_picture_judges · point_only) ·
//     premeet.words = 두 AI 가 가리킬 쪽에 일치한 낱말만(나머지는 뺌 — 낱말 클립이 없어 가리키기만으로 연다) ·
//     premeet.names = Claude 최종 이름(Codex agree 일 때만, 아니면 지금 값 그대로) · word_count_basis.excluded = 뺀 쪽.
//   쓰임: 카탈로그 play_usage 의 다른 칸은 그대로 두고 ai_agreement(read · bands · mode · 지금 drafted_at) 만 더한다.
//   관문 미리 돌리기: evalOpenBook(낭독 사유는 뺌 — 낭독은 대기열에서 만드는 중) · checkBundleAgainstBook.
//   차례 = 구간 다 먼저(16차 고른 차례) → 라 섬6. 들으며 읽기 눌러 들을 낱말은 계획 칸(listen_read_plan)으로만 — 꾸러미에 넣지 않는다(계약 판 15 후보).
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --tsconfig tsconfig.json ../../scripts/play/open-books/build-r17.mts --export <폴더> --out <plan.json> [--md <plan.md>] [--at <ISO>]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { checkBundleAgainstBook } from '../../../apps/web/src/lib/play-factory/book-shelf-server'
import type { PlayBookBundleElements } from '../../../apps/web/src/lib/play-factory/book-bundle'
import { bundleSha256 } from '../../../apps/web/src/lib/play-factory/book-bundle-hash'
import { evalOpenBook, sortedIlls } from '../../../apps/web/src/lib/play-factory/open-book-eval'
import { bookPagesSha, readAloudQuestionsSha } from '../../../apps/web/src/lib/play-factory/open-book-sha'
import { questionIssues, type AiJudge, type ReadAloudQuestion } from '../../../apps/web/src/lib/play-factory/open-book-gate'
import { openBookRightsOk } from '../../../apps/web/src/lib/play-factory/play-license'
import { readPlayUsage, usageHasDevUse, type IslandBand, type PlayUsage, type UsageMode } from '../../../apps/web/src/lib/play-content/storyweaver-usage'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const EXP = need('export')
const AT = val('at') ?? '2026-12-24T15:00:00.000Z' // 계획 시각 고정 — 같은 입력이면 같은 sha
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const readJ = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'))

type Page = { illustration: number; text: string; image: string | null }
type Inp = { bookId: string; title: string; band: string; adds: string[]; island: number; course: string; pagesSha: string; bundle: { revision: number; premeetWords: { word: string; page: number | null }[]; names: string[] }; pressWords: string[]; pages: Page[] }
type Cl = { bookId: string; pagesSha: string; pages_seen: number; title_pages: number[]; text_picture: { verdict: string; note: string }; question: ReadAloudQuestion & { prompt_ko: string }; usage: { verdict: string; kind: string; mode: UsageMode; bands: IslandBand[]; note: string }; premeet: { word: string; point_illustration: number | null }[]; names: { final: string[]; note: string } }
type Cx = { bookId: string; pages_seen: number; title_pages: { verdict: string; note: string }; text_picture: { verdict: string; note: string }; question: { verdict: string; note: string }; usage: { verdict: string; bands: IslandBand[]; mode: UsageMode; note: string }; premeet: { word: string; verdict: string; note: string }[]; names: { verdict: string; note: string } }

const chunks = fs.readdirSync(EXP).filter((f) => /^chunk-\d+\.json$/.test(f)).sort()
const items: { inp: Inp; cl: Cl | null; clMeta: { model: string; actor: string; at: string } | null; cx: Cx | null; cxMeta: { model: string; at: string } | null }[] = []
const runs = fs.existsSync(path.join(EXP, 'codex/runs.jsonl')) ? fs.readFileSync(path.join(EXP, 'codex/runs.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []
for (const f of chunks) {
  const clFile = path.join(EXP, f.replace('.json', '.claude.json'))
  const cl = fs.existsSync(clFile) ? readJ(clFile) : null
  for (const inp of readJ(path.join(EXP, f)).items as Inp[]) {
    const cxFile = path.join(EXP, 'codex', `${inp.bookId}.json`)
    const run = runs.filter((r) => r.bookId === inp.bookId && r.ok).at(-1)
    items.push({
      inp, cl: cl?.items.find((x: Cl) => x.bookId === inp.bookId) ?? null, clMeta: cl ? { model: cl.model, actor: cl.actor, at: cl.at } : null,
      cx: fs.existsSync(cxFile) ? readJ(cxFile) : null, cxMeta: run ? { model: run.model ?? 'gpt-6.1-sol', at: run.at } : null,
    })
  }
}

const judge = (m: { model: string; actor: string; at: string }, sha: string, note?: string): AiJudge => ({ kind: 'ai_review', model: m.model, actor: m.actor, at: m.at, verdict: 'agree', sha, ...(note ? { note } : {}) }) as AiJudge
const sameSet = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join()
const expectBands = (x: Inp): IslandBand[] => [x.island >= 5 ? '5-6' : '3-4', ...(x.adds.includes('ra_sea') ? ['open' as IslandBand] : [])]

const plan: { bundles: unknown[]; catalog: unknown[] } = { bundles: [], catalog: [] }
const rows: Record<string, unknown>[] = []
const listenPlan: { bookId: string; title: string; band: string; press_words: string[] }[] = []
for (const { inp, cl, clMeta, cx, cxMeta } of items) {
  const why: string[] = []
  if (!cl || !clMeta) why.push('claude_none')
  if (!cx || !cxMeta) why.push('codex_none')
  if (why.length) { rows.push({ bookId: inp.bookId, title: inp.title, band: inp.band, pass: false, why }); continue }
  const { data: b } = await db.from('library_books').select('id,source,license,age_band,illustrations').eq('id', inp.bookId).single()
  const ills = sortedIlls(b.illustrations)
  const pagesSha = bookPagesSha(ills.map((i) => ({ text: i.alt ?? '', url: i.url ?? '' })))
  if (pagesSha !== inp.pagesSha || cl!.pagesSha !== inp.pagesSha) why.push('pages_changed')
  if (cl!.pages_seen < inp.pages.filter((p) => p.image).length || cx!.pages_seen < inp.pages.filter((p) => p.image).length) why.push('pages_not_all_seen')
  if (cl!.text_picture.verdict !== 'pass' || cx!.text_picture.verdict !== 'pass') why.push('text_picture')
  if (cx!.question.verdict !== 'agree') why.push('question.codex_reject')
  const gp = inp.pages.map((p) => ({ text: p.text, image: !!p.image }))
  if (questionIssues(cl!.question, gp as never).length) why.push(`question.shape:${questionIssues(cl!.question, gp as never).join('/')}`)
  if (cl!.title_pages.includes(cl!.question.evidence?.illustration)) why.push('question.on_title_page')
  if (cx!.title_pages.verdict !== 'agree') why.push('title_pages')
  const eb = expectBands(inp)
  if (cl!.usage.verdict !== 'suitable' || cx!.usage.verdict !== 'agree') why.push('usage.reject')
  else if (!sameSet(cl!.usage.bands, eb) || !sameSet(cx!.usage.bands, eb)) why.push(`usage.bands(${cl!.usage.bands.join('/')}|${cx!.usage.bands.join('/')}≠${eb.join('/')})`)
  else if (cl!.usage.mode !== cx!.usage.mode) why.push('usage.mode')
  // 미리 만나기 — 두 AI 일치한 가리킬 쪽만 남긴다
  const cxPm = new Map(cx!.premeet.map((p) => [p.word.toLowerCase(), p.verdict]))
  const kept = cl!.premeet.filter((p) => p.point_illustration != null && !cl!.title_pages.includes(p.point_illustration) && cxPm.get(p.word.toLowerCase()) === 'agree')
  const dropped = inp.bundle.premeetWords.map((w) => w.word).filter((w) => !kept.some((k) => k.word.toLowerCase() === w.toLowerCase()))
  const names = cx!.names.verdict === 'agree' ? cl!.names.final : inp.bundle.names
  const { data: rws } = await db.from('play_book_bundles').select('id,revision,status,elements,elements_sha256').eq('book_id', inp.bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  const cur = rws![0] as { revision: number; status: string; elements: Record<string, unknown>; elements_sha256: string }
  if (cur.revision !== inp.bundle.revision) why.push('bundle_changed')
  if (!['draft', 'in_review'].includes(cur.status) || cur.elements.release !== undefined || cur.elements.dev_gates !== undefined) why.push(`bundle_state(${cur.status}${cur.elements.release ? ` release ${String(cur.elements.release)}` : ''})`)
  const { data: cats } = await db.from('library_seed_catalog').select('id,curation_meta').eq('imported_book_id', inp.bookId)
  if (!cats?.length) why.push('catalog_none')
  if (why.length) { rows.push({ bookId: inp.bookId, title: inp.title, band: inp.band, pass: false, why, notes: { claude_tp: cl!.text_picture.note, codex_tp: cx!.text_picture.note, codex_q: cx!.question.note, codex_usage: cx!.usage.note } }); continue }

  const q: ReadAloudQuestion = { prompt_ko: cl!.question.prompt_ko, choices: cl!.question.choices, answer: cl!.question.answer, evidence: cl!.question.evidence }
  const qSha = readAloudQuestionsSha([q])
  const cxJ = { model: cxMeta!.model, actor: `codex-r17-${inp.bookId.slice(0, 8)}`, at: cxMeta!.at }
  const pmOld = (cur.elements.premeet ?? {}) as Record<string, unknown> & { words?: { word: string }[] }
  const premeet = { ...pmOld, words: (pmOld.words ?? []).filter((w) => kept.some((k) => k.word.toLowerCase() === w.word.toLowerCase())), names }
  const basis = (cur.elements.word_count_basis ?? {}) as Record<string, unknown>
  const layer = { version: 1, questions: [q], question_judges: [judge(clMeta!, qSha), judge(cxJ, qSha, cx!.question.note)], text_picture_judges: [judge(clMeta!, pagesSha), judge(cxJ, pagesSha, cx!.text_picture.note)], ...(premeet.words.length ? { point_only: premeet.words.map((w) => w.word) } : {}) }
  const elements = { ...cur.elements, premeet, read_aloud: layer, ...(cur.elements.word_count_basis ? { word_count_basis: { ...basis, excluded: cl!.title_pages } } : {}) } as unknown as PlayBookBundleElements & Record<string, unknown>
  const u0 = readPlayUsage(cats![0].curation_meta) ?? ({} as PlayUsage)
  const usage: PlayUsage = { ...u0, ai_agreement: { kind: 'ai_review', judges: [{ model: clMeta!.model, at: clMeta!.at }, { model: cxJ.model, at: cxJ.at }], entries: { read: { bands: eb, mode: cl!.usage.mode } }, ...(u0.drafted_at ? { drafted_at: u0.drafted_at } : {}), at: AT } }
  const check = await checkBundleAgainstBook(inp.bookId, elements, db)
  const gate = evalOpenBook(elements, { license_ok: openBookRightsOk(b.source, b.license), age_band: b.age_band, illustrations: b.illustrations }, usageHasDevUse(usage))
  const notNarr = gate.reasons.filter((r) => !r.startsWith('narration'))
  if (!check.passed || notNarr.length) { rows.push({ bookId: inp.bookId, title: inp.title, band: inp.band, pass: false, why: [...(check.passed ? [] : check.issues), ...notNarr] }); continue }
  plan.bundles.push({ op: 'save', bookId: inp.bookId, title: inp.title, band: inp.band, expectedRevision: cur.revision, before_sha: cur.elements_sha256, after_sha: bundleSha256(elements), elements })
  plan.catalog.push({ op: 'update_play_usage', catalog_id: cats![0].id, imported_book_id: inp.bookId, play_usage: usage })
  rows.push({ bookId: inp.bookId, title: inp.title, band: inp.band, pass: true, premeet_kept: premeet.words.length, premeet_dropped: dropped, names, gate_left: gate.reasons })
  listenPlan.push({ bookId: inp.bookId, title: inp.title, band: inp.band, press_words: inp.pressWords })
}
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v
const planSha = createHash('sha256').update(JSON.stringify(canon(plan))).digest('hex')
const daPlan = { bundles: plan.bundles.filter((x) => (x as { band: string }).band === 'da'), catalog: plan.catalog.filter((c) => (plan.bundles as { band: string; bookId: string }[]).some((x) => x.band === 'da' && x.bookId === (c as { imported_book_id: string }).imported_book_id)) }
const daSha = createHash('sha256').update(JSON.stringify(canon(daPlan))).digest('hex')
const count = (band: string, pass: boolean) => rows.filter((r) => r.band === band && r.pass === pass).length
const summary = { at: AT, books: rows.length, pass: { da: count('da', true), ra_island: count('ra_island', true) }, fail: { da: count('da', false), ra_island: count('ra_island', false) }, plan_sha: planSha, da_plan_sha: daSha, bundles: plan.bundles.length, catalog: plan.catalog.length }
fs.writeFileSync(need('out'), JSON.stringify({ summary, rows, listen_read_plan: listenPlan, da_plan: daPlan, plan }, null, 1) + '\n')
const why = new Map<string, number>()
for (const r of rows.filter((x) => !x.pass)) for (const w of r.why as string[]) { const k = w.split(/[(:]/)[0]; why.set(k, (why.get(k) ?? 0) + 1) }
console.log(JSON.stringify({ ...summary, fail_reasons: Object.fromEntries(why) }, null, 1))
if (val('md')) {
  const L = ['# 열리는 책 17차 — 낭독 80권 꾸러미·쓰임 쓰기 계획(계획만)', '', `- 계획 시각 ${AT} · 통과 다 ${summary.pass.da}/35 · 라 섬6 ${summary.pass.ra_island}/45`, `- **구간 다 계획 sha \`${daSha}\`** (꾸러미 ${daPlan.bundles.length} · 쓰임 ${daPlan.catalog.length})`, `- 전체 계획 sha \`${planSha}\` (꾸러미 ${plan.bundles.length} · 쓰임 ${plan.catalog.length})`, '', '| 구간 | 책 | 통과 | 까닭·미리 만나기 |', '|---|---|---|---|']
  for (const r of rows) L.push(`| ${r.band} | ${r.title} | ${r.pass ? '○' : '✗'} | ${r.pass ? `가리키기 ${r.premeet_kept} · 뺀 낱말 ${(r.premeet_dropped as string[]).join(', ') || '-'} · 이름 ${(r.names as string[]).join(', ') || '-'}` : (r.why as string[]).join(' · ')} |`)
  fs.writeFileSync(val('md')!, L.join('\n') + '\n')
}
