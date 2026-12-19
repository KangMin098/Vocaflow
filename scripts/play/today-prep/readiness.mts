// scripts/play/today-prep/readiness.mts
//
// **Play 500 — 활성 선정표 책별 「오늘의 책」 관문 상태 행렬(읽기 전용 실측).**
// DB 쓰기·유료 호출·발행 없음. 판정은 앱 코드를 그대로 부른다(읽기만):
//   bundleToTodayBook(today-book-shelf.ts) · materialReadiness(motto.ts) · bundleMaterials/checkBookMaterials(book-bundle.ts)
//   · readNarrationV2(narration.ts) · checkBundleAgainstBook(book-shelf-server.ts) · readableBundleRows 와 같은 개발 발행 필터.
// 권리 관문은 코드 관문(rightsOk = kids + playLicenseOk — guideGateFor·devGateFor·slate-directions 와 같은 공용 함수)과
// 권리 기록(curation_metadata.rights · library_seed_catalog.curation_meta.rights)을 따로 적는다.
//
// 실행(apps/web 에서):
//   pnpm exec tsx --tsconfig tsconfig.json --conditions react-server ../../scripts/play/today-prep/readiness.mts [--out <file>] [--no-check]
// 재실행 안전: 읽기만. --out 파일만 덮어쓴다.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { bundleToTodayBook, type ShelfBook, type ShelfBundleRow } from '../../../apps/web/src/lib/play-content/today-book-shelf'
import { materialReadiness } from '../../../apps/web/src/lib/play-content/motto'
import { readNarrationV2 } from '../../../apps/web/src/lib/play-content/narration'
import { bundleMaterials, checkBookMaterials, type PlayBookBundleElements } from '../../../apps/web/src/lib/play-factory/book-bundle'
import { bundleRelease, isReadableRelease, type ReleaseEnv } from '../../../apps/web/src/lib/play-factory/dev-release'
import { checkBundleAgainstBook } from '../../../apps/web/src/lib/play-factory/book-shelf-server'
import { playLicenseOk } from '../../../apps/web/src/lib/play-factory/play-license'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
for (const line of fs.readFileSync(path.join(repo, 'apps/web/.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const args = process.argv.slice(2)
const arg = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const OUT = path.resolve(arg('out') ?? path.join(repo, 'scripts/play/today-prep/20261219/readiness.json'))
const RUN_CHECK = !args.includes('--no-check')
const ENVS: ReleaseEnv[] = ['development', 'production']
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } }) as unknown as SupabaseClient

type Ill = { url?: string; alt?: string; idx?: number }
interface Slate { stage: number; type: string; stem: boolean; shelf?: string; excluded?: unknown; approval?: unknown }
interface BookRow {
  id: string; title: string; status: string; age_band: string | null; source: string; license: string | null; copyright_safe_in_kr: boolean | null
  source_url: string | null; cover_image_url: string | null; illustrations: Ill[] | null
  curation_metadata: { play_slate_p500?: Slate; rights?: Record<string, unknown>; attribution?: { text?: string; source_url?: string; license?: string } | null }
}
interface BundleRow { id: string; book_id: string; revision: number; status: string; elements: PlayBookBundleElements & Record<string, unknown>; elements_sha256: string; edition_id: string | null }

const readJson = (rel: string) => JSON.parse(fs.readFileSync(path.join(repo, rel), 'utf8'))
const idsOf = (rel: string) => new Set<string>(((readJson(rel).clips ?? readJson(rel).directions ?? []) as { bookId?: string; book_id?: string }[]).map((c) => (c.bookId ?? c.book_id)!))
// 다른 작업이 맡은 책(공통 지침 「건너뛴다」 목록) — 표시만.
const OTHER_WORK = {
  stem_ten: idsOf('scripts/kids/voice/stem-ten-directions.json'),
  question_next: idsOf('scripts/kids/voice/book-question-next.json'),
  question_lines: idsOf('scripts/kids/voice/book-question-lines.json'),
  question_stem: idsOf('scripts/kids/voice/book-question-stem.json'),
  narration_directions: new Set<string>((readJson('apps/web/src/lib/play-content/narration-directions.json').directions as { book_id: string }[]).map((d) => d.book_id)),
  fruit: new Set(['1b061424-e11b-4b1b-955c-c09efff60681']),
}
// 원고는 검수한 일반 묶음, 별도 질문 제작 목록, 이미 초안에 연결된 질문에서 중복 없이 센다.
// 별도 그림 처리나 연령 검토가 필요한 s7-special은 제작 가능 건수에서 제외한다.
const QUESTION_SLICES = ['s1a', 's1b', 's2a', 's2b', 's3', 's4', 's5', 's6', 's7']
const QUESTION_TEXT = new Set<string>(QUESTION_SLICES.flatMap((s) => (readJson(`scripts/play/today-prep/20261219/${s}.json`).items as { bookId: string; questions?: unknown[]; skipped_reason?: string; replace_candidate?: unknown }[])
  .filter((it) => !it.skipped_reason && !it.replace_candidate && it.questions?.length === 3).map((it) => it.bookId)))
const nextQuestions = readJson('scripts/kids/voice/book-question-next.json').clips as { bookId: string; text: string }[]
for (const id of OTHER_WORK.question_next) {
  const prompts = nextQuestions.filter((q) => q.bookId === id).map((q) => q.text?.trim()).filter(Boolean)
  if (prompts.length === 3 && new Set(prompts).size === 3) QUESTION_TEXT.add(id)
}

async function pageAll<T>(q: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>, size = 200): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += size) {
    const { data, error } = await q(from, from + size - 1)
    if (error) throw new Error(error.message)
    out.push(...(data ?? []))
    if (!data || data.length < size) break
  }
  return out
}

const isClip = (c: unknown) => !!c && typeof c === 'object' && /^https?:\/\//.test(String((c as { url?: unknown }).url ?? '')) && Number.isFinite((c as { seconds?: unknown }).seconds)

/** bundleToTodayBook 이 null 일 때 어느 관문인지 — 같은 순서로 다시 본다(판정은 bundleToTodayBook 이 정본). */
function todayFailure(row: ShelfBundleRow, book: ShelfBook): string {
  const e = row.elements ?? {}
  if (row.status !== 'approved') return 'not_approved'
  if (!Number.isInteger(e.level) || e.level! < 1 || e.level! > 6) return 'level'
  const ready = materialReadiness(bundleMaterials(e))
  if (!ready.today) return `materials:${ready.missing.filter((k) => ['narration', 'page_words', 'questions'].includes(k)).join('+')}`
  const sorted = [...(book.illustrations ?? [])].sort((a, b) => (a.idx ?? 0) - (b.idx ?? 0))
  const v2 = readNarrationV2(e)
  const ills = v2 ? sorted.filter((ill) => ill.alt?.trim()) : sorted
  const narr = new Set((e.narration ?? []).map((n) => n.page))
  const pw = e.page_words ?? []
  if (pw.some((p) => !ills[p.page - 1]?.url)) return 'page_without_illustration'
  if (pw.some((p) => !narr.has(p.page))) return 'page_without_narration'
  if (e.level! <= 2 && v2?.sentences.length) return 'level12_clear_voice_incomplete'
  return 'other'
}

async function main() {
  const books = (await pageAll<BookRow>((f, t) => db.from('library_books')
    .select('id,title,status,age_band,source,license,copyright_safe_in_kr,source_url,cover_image_url,illustrations,curation_metadata')
    .not('curation_metadata->play_slate_p500', 'is', null).order('id').range(f, t)))
    .filter((b) => b.curation_metadata.play_slate_p500 && !('excluded' in b.curation_metadata.play_slate_p500))
  const ids = books.map((b) => b.id)
  const bundles: BundleRow[] = []
  for (let i = 0; i < ids.length; i += 50) {
    const { data, error } = await db.from('play_book_bundles').select('id,book_id,revision,status,elements,elements_sha256,edition_id').in('book_id', ids.slice(i, i + 50)).is('edition_id', null)
    if (error) throw new Error(error.message)
    bundles.push(...((data ?? []) as BundleRow[]))
  }
  const seeds = new Map<string, Record<string, unknown> | null>()
  // 대규모 카탈로그에 긴 IN 조건을 반복하면 시간 초과가 발생한다. 입고된 행의 권리만 순서대로 읽는다.
  const selected = new Set(ids)
  const linked = await pageAll<{ imported_book_id: string; rights: Record<string, unknown> | null }>(
    (f, t) => db.from('library_seed_catalog').select('imported_book_id,rights:curation_meta->rights')
      .not('imported_book_id', 'is', null).order('imported_book_id').order('id').range(f, t), 500)
  for (const { imported_book_id: id, rights } of linked) {
    if (!selected.has(id)) continue
    const verdict = seeds.get(id)?.verdict
    // 같은 책에 여러 기록이 있으면 보류·거절을 뒤의 통과 기록으로 덮지 않는다.
    if (!verdict || (verdict === 'pass' && rights?.verdict)) seeds.set(id, rights)
  }

  const rows = []
  let n = 0
  for (const b of books) {
    const slate = b.curation_metadata.play_slate_p500!
    const mine = bundles.filter((x) => x.book_id === b.id).sort((a, c) => c.revision - a.revision)
    const latest = mine[0]
    const approved = mine.filter((x) => x.status === 'approved')
    const ills = [...(Array.isArray(b.illustrations) ? b.illustrations : [])].sort((a, c) => (a.idx ?? 0) - (c.idx ?? 0))
    const textPages = ills.filter((i) => i.alt?.trim()).length
    const shelfBook: ShelfBook = { id: b.id, title: b.title, cover_image_url: b.cover_image_url, illustrations: ills }

    // ── 권리 ──
    const r = b.curation_metadata.rights
    const seed = seeds.has(b.id) ? seeds.get(b.id) : undefined
    const att = b.curation_metadata.attribution
    const recordVerdict = (r?.candidate_verdict as { verdict?: string } | undefined)?.verdict ?? null
    const seedVerdict = (seed?.verdict as string | undefined) ?? null
    const codeRightsOk = b.age_band === 'kids' && playLicenseOk(b.license)
    const rightsIssues: string[] = []
    if (!codeRightsOk) rightsIssues.push(b.age_band !== 'kids' ? 'age_band_not_kids' : /^CC-BY-[0-9.]+$/.test(String(b.license)) ? `license_format(${b.license})` : `license(${b.license})`)
    if (!r) rightsIssues.push('no_rights_record')
    else if (recordVerdict !== 'pass') rightsIssues.push(`rights_record_verdict(${recordVerdict})`)
    if (r && r.needs_legal_check === true) rightsIssues.push('needs_legal_check')
    if (r && r.share_alike === true) rightsIssues.push('share_alike')
    if (seedVerdict && seedVerdict !== 'pass') rightsIssues.push(`seed_rights_${seedVerdict}`)
    if (seed === undefined) rightsIssues.push('no_seed_catalog_row')
    if (!att?.text) rightsIssues.push('no_attribution')
    const sourceUrl = (r?.source_url as string | undefined) || att?.source_url || b.source_url || null
    if (!sourceUrl) rightsIssues.push('no_source_url')
    const rightsHold = !codeRightsOk || !r || recordVerdict !== 'pass' || (seedVerdict !== null && seedVerdict !== 'pass') || r?.needs_legal_check === true

    // ── 꾸러미 재료 ──
    const e = (latest?.elements ?? {}) as PlayBookBundleElements & Record<string, unknown>
    const v2 = readNarrationV2(e)
    const narr = Array.isArray(e.narration) ? e.narration : []
    const pw = Array.isArray(e.page_words) ? e.page_words : []
    const pagesExpected = v2 ? textPages : (pw.length || textPages)
    const mq = Array.isArray(e.motto_questions) ? e.motto_questions : []
    const matIssues = latest ? checkBookMaterials(e, ills.length) : []
    const ready = materialReadiness(bundleMaterials(e))
    let basic: { passed: boolean; first: string | null } | null = null
    if (RUN_CHECK && latest) {
      try { const c = await checkBundleAgainstBook(b.id, e, db); basic = { passed: c.passed, first: c.issues[0] ?? null } }
      catch (err) { basic = { passed: false, first: `check_error: ${(err as Error).message}` } }
    }

    // ── 오늘의 책 ──
    // 실제: loadTodayBookShelf 와 같이 approved 행 최신 개정 먼저 + 개발 발행 필터.
    const today: Record<string, boolean> = {}
    for (const env of ENVS) {
      const row = approved.find((x) => isReadableRelease(bundleRelease(x.elements), env))
      today[env] = !!(row && bundleToTodayBook(row as unknown as ShelfBundleRow, shelfBook))
    }
    // 가정: 최신 꾸러미가 지금 그대로 승인된다면(재료 관문만 본다).
    let ifApproved: { ok: boolean; blocker: string | null } = { ok: false, blocker: 'no_bundle' }
    if (latest) {
      const hyp = { ...(latest as unknown as ShelfBundleRow), status: 'approved' }
      const ok = !!bundleToTodayBook(hyp, shelfBook)
      ifApproved = { ok, blocker: ok ? null : todayFailure(hyp, shelfBook) }
    }

    rows.push({
      bookId: b.id, title: b.title, source: b.source,
      stage: slate.stage, type: slate.type, stem: !!slate.stem, shelf: slate.shelf ?? null,
      book_status: b.status, age_band: b.age_band, illustrations: ills.length, text_pages: textPages,
      rights: {
        license: b.license, code_rights_ok: codeRightsOk, record_verdict: recordVerdict, seed_verdict: seedVerdict,
        seed_reasons: (seed?.reasons as string[] | undefined) ?? null, kr_status: (r?.kr_status as string | undefined) ?? null,
        attribution: !!att?.text, source_url: sourceUrl, hold: rightsHold, issues: rightsIssues,
      },
      bundle: latest ? { id: latest.id, revision: latest.revision, status: latest.status, sha: latest.elements_sha256, release: bundleRelease(latest.elements), approved_revisions: approved.map((x) => x.revision) } : null,
      level: latest ? (e.level ?? null) : null,
      wordless: !!e.wordless,
      narration: { entries: narr.length, pages: new Set(narr.map((x) => x.page)).size, expected_pages: pagesExpected, complete: narr.length > 0 && pw.length > 0 && pw.every((p) => narr.some((x) => x.page === p.page)) },
      narration_v2: v2 ? { sentences: v2.sentences.length, clear: v2.sentences.filter((s) => isClip(s.clear)).length, story: v2.sentences.filter((s) => isClip(s.story)).length } : null,
      page_words: pw.length,
      motto_questions: { count: mq.length, prompt_audio: mq.filter((q) => typeof q?.promptAudio === 'string' && q.promptAudio.trim()).length },
      guide: e.guide ? { grade: (e.guide as { grade?: string }).grade ?? null } : null,
      picture_led: e.picture_led === true,
      materials: { today: ready.today, central: ready.central, missing: ready.missing, format_issues: matIssues },
      basic_check: basic,
      today_book: { ...today, if_approved: ifApproved },
      other_work: Object.entries(OTHER_WORK).filter(([, s]) => s.has(b.id)).map(([k]) => k),
      question_text: QUESTION_TEXT.has(b.id) || (mq.length === 3 && mq.every((q) => q?.prompt?.trim())),
    })
    if (++n % 50 === 0) console.error(`… ${n}/${books.length}`)
  }

  // ── 요약 ──
  const count = <T,>(xs: T[], f: (x: T) => string | number | boolean) => xs.reduce((a, x) => { const k = String(f(x)); a[k] = (a[k] ?? 0) + 1; return a }, {} as Record<string, number>)
  type R = (typeof rows)[number]
  const gates = (xs: R[]) => ({
    books: xs.length,
    rights_hold: xs.filter((x) => x.rights.hold).length,
    rights_code_block: xs.filter((x) => !x.rights.code_rights_ok).length,
    book_not_published: xs.filter((x) => x.book_status !== 'published').length,
    no_bundle: xs.filter((x) => !x.bundle).length,
    bundle_not_approved: xs.filter((x) => x.bundle?.status !== 'approved').length,
    level_missing: xs.filter((x) => !(Number.isInteger(x.level) && x.level! >= 1 && x.level! <= 6)).length,
    wordless: xs.filter((x) => x.wordless || x.text_pages <= 1).length,
    narration_none: xs.filter((x) => x.narration.entries === 0).length,
    narration_incomplete: xs.filter((x) => !x.narration.complete).length,
    narration_v2_none: xs.filter((x) => !x.narration_v2).length,
    narration_v2_clear_incomplete: xs.filter((x) => !x.narration_v2 || x.narration_v2.clear < x.narration_v2.sentences).length,
    page_words_none: xs.filter((x) => x.page_words === 0).length,
    motto_questions_lt3: xs.filter((x) => x.motto_questions.count < 3).length,
    prompt_audio_lt3: xs.filter((x) => x.motto_questions.prompt_audio < 3).length,
    guardian_none: xs.filter((x) => x.materials.missing.includes('guardian')).length,
    guide_none: xs.filter((x) => !x.guide).length,
    picture_led: xs.filter((x) => x.picture_led).length,
    basic_check_fail: xs.filter((x) => x.basic_check && !x.basic_check.passed).length,
    materials_today_ok: xs.filter((x) => x.materials.today).length,
    today_if_approved: xs.filter((x) => x.today_book.if_approved.ok).length,
    today_dev: xs.filter((x) => x.today_book.development).length,
    today_prod: xs.filter((x) => x.today_book.production).length,
    // 유료 음성만 남은 책 — 권리 깨끗·다른 작업 아님·초안·기본 검사 통과·쪽별 글·보호자 한 줄·영어 질문 글(슬라이스) 준비,
    // 오늘의 책 재료 중 빠진 것이 낭독(narration)·질문(소리)뿐. 승인(사람/독립 검수)은 따로 남는다.
    question_text_ready: xs.filter((x) => x.question_text).length,
    paid_audio_only: xs.filter(paidOnly).length,
  })
  function paidOnly(x: R) {
    const free = !x.rights.hold && !x.wordless && x.other_work.length === 0 && x.bundle?.status === 'draft' && x.basic_check?.passed !== false
    return free && x.page_words > 0 && !x.materials.missing.includes('guardian') && x.question_text && !x.materials.today &&
      x.materials.missing.filter((k) => ['narration', 'page_words', 'questions'].includes(k)).every((k) => k === 'narration' || k === 'questions')
  }
  const by = (f: (x: R) => string) => Object.fromEntries(Object.entries(rows.reduce((a, x) => { (a[f(x)] ??= []).push(x); return a }, {} as Record<string, R[]>)).sort().map(([k, v]) => [k, gates(v)]))
  const summary = {
    total: gates(rows),
    by_stage: by((x) => `stage${x.stage}`),
    by_type: by((x) => x.type),
    by_stem: by((x) => (x.stem ? 'stem' : 'non_stem')),
    if_approved_blockers: count(rows, (x) => x.today_book.if_approved.blocker ?? 'ok'),
    rights_issues: count(rows.flatMap((x) => x.rights.issues), (s) => s.replace(/\(.*\)$/, '')),
    book_status: count(rows, (x) => x.book_status),
    bundle_status: count(rows, (x) => x.bundle?.status ?? 'none'),
    level: count(rows, (x) => x.level ?? 'none'),
    // 권리로 오늘의 책 노출이 막히는 책 — code = 코드 관문(rightsOk)이 실제로 거절, record = 권리 기록 HOLD·누락(노출 코드는 막지 않지만 정책상 보류).
    rights_blocked: rows.filter((x) => x.rights.hold).map((x) => ({
      bookId: x.bookId, title: x.title, source: x.source, stage: x.stage, stem: x.stem, book_status: x.book_status, bundle_status: x.bundle?.status ?? null,
      block: x.rights.code_rights_ok ? 'record' : 'code', issues: x.rights.issues, seed_reasons: x.rights.seed_reasons,
    })),
  }
  const out = {
    generated_at: new Date().toISOString(), generator: 'scripts/play/today-prep/readiness.mts', review: 'ai_review', ai_model: arg('ai-model') ?? 'claude-opus-5-5',
    note: '읽기 전용 실측. today_book.development/production = loadTodayBookShelf 와 같은 규칙(approved 최신 개정 + 개발 발행 필터 + bundleToTodayBook). if_approved = 최신 꾸러미를 승인했다고 가정했을 때 재료 관문만 본 결과(승인 아님).',
    summary, items: rows,
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true })
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n')
  console.log(JSON.stringify(summary.total, null, 1))
  console.log(`→ ${OUT}`)
}

await main()
