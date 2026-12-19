// scripts/play/today-prep/20261219/source-textfix.mts
//
// **Play 500 선정표 — 유료 낭독 전 원문(쪽 글) 결함 정리(2026-12-19). 기본 DRY-RUN.**
// 입력: 같은 폴더 s1a·s1b·s2a·s2b·s3·s4·s5.json · review-fixes-*.json 의 source_text_issue 전부(source-textfix-lib collectIssues)
//       + 손으로 판정한 고침 목록 source-textfix-plan.json(분류 a 기계적 정리 · b 그림 글자 복원(독립 재판독 일치분만) · c 판단 필요 = 적용 안 함).
// 선례: textfix.mts(library_books.illustrations 쪽 글 갱신 · 백업 · 꾸러미 재검사 · 롤백). 이 스크립트는 그것을 쪽 글 조각 치환으로 넓히고
//       draft 꾸러미 page_words 키를 공용 pageWords(scripts/kids/voice/queue/publish.mjs)로 다시 만든다.
// 대상 제한: 활성 선정표(play_slate_p500, excluded 없음) · 최신 원서 꾸러미 status=draft · 승인 꾸러미(어느 개정·판이든 approved) 없는 책.
//   낭독 음성이 붙은 쪽(narration v1·narration_v2) · 유료 대기열에 남은 책 · 기존 연출표(narration-directions.json) 책은 고치지 않고 재녹음 목록으로.
// 쓰기(--commit): 책마다
//   1) 백업 .local/source-textfix-20261219/backup.jsonl(illustrations 전체 + 꾸러미 elements 전체 · 이어 쓰기)
//   2) library_books.illustrations 갱신(쪽 글 조각만 · 쪽 수·순서·주소 그대로)
//   3) 꾸러미에 page_words 가 있으면 그 키만 새 쪽 글 + pageWords 로 다시 만들어 sha 조건 갱신(id·revision·status draft·elements_sha256 — revision 유지, 다른 키 보존)
//   4) checkBundleAgainstBook·checkBookMaterials 재확인 — 실패하면 그 책의 쪽 글·꾸러미를 백업 값으로 되돌린다.
//   삭제·제출·승인·발행·유료 호출 없음. 키를 출력하지 않는다.
// 이어서 슬라이스 파일(s*.json)의 page_words·질문 근거·대체 글을 새 쪽 글에 맞춘다(sync-slices).
// 재실행 안전: 이미 고친 쪽은 from 조각이 없고 to 가 있으면 건너뛴다.
//
// 실행(apps/web 에서):
//   pnpm exec tsx --tsconfig tsconfig.json --conditions react-server ../../scripts/play/today-prep/20261219/source-textfix.mts inspect
//   … source-textfix.mts fix [--commit] [--only <bookId,…>]
//   … source-textfix.mts sync-slices [--write]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { checkBookMaterials, type PlayBookBundleElements } from '../../../../apps/web/src/lib/play-factory/book-bundle'
import { bundleSha256 } from '../../../../apps/web/src/lib/play-factory/book-bundle-hash'
import { checkBundleAgainstBook } from '../../../../apps/web/src/lib/play-factory/book-shelf-server'
import { pageWords } from '../../../kids/voice/queue/publish.mjs'
import { applyEdits, collectIssues, lockedPages, sortedIlls, textPages, type Edit, type Ill } from './source-textfix-lib.mts'

const D = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(D, '../../../..')
for (const line of fs.readFileSync(path.join(repo, 'apps/web/.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const args = process.argv.slice(2)
const cmd = args[0]
const arg = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const COMMIT = args.includes('--commit')
const ONLY = arg('only') ? new Set(arg('only')!.split(',')) : null
// --plan <파일>(같은 폴더) · --local <저장소 기준 폴더>(백업·sync 기준) · --out <접두사>(결과 파일) — 후속 회차(2026-12-20 판단 필요 후속)용. 기본값은 첫 회차 그대로.
const PLAN = arg('plan') ?? 'source-textfix-plan.json'
const LOCAL = path.join(repo, arg('local') ?? '.local/source-textfix-20261219')
const OUT = arg('out') ?? 'source-textfix'
const AI = { kind: 'ai_review', ai_model: 'claude-opus-5-5' }
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } }) as unknown as SupabaseClient

interface Book { id: string; title: string; source: string; illustrations: Ill[]; curation_metadata: { play_slate_p500?: Record<string, unknown> } | null }
interface Bundle { id: string; book_id: string; edition_id: string | null; revision: number; status: string; elements: PlayBookBundleElements & Record<string, unknown>; elements_sha256: string }

const readJson = (rel: string) => JSON.parse(fs.readFileSync(path.join(repo, rel), 'utf8'))
const queued = new Set<string>((readJson('scripts/kids/voice/queue/queue.json').items as { book_id?: string; state: string }[]).filter((i) => i.book_id && i.state !== 'done').map((i) => i.book_id!))
const directed = new Set<string>((readJson('apps/web/src/lib/play-content/narration-directions.json').directions as { book_id: string }[]).map((d) => d.book_id))

async function load(ids: string[]) {
  const books = new Map<string, Book>(), bundles = new Map<string, Bundle[]>()
  for (let i = 0; i < ids.length; i += 50) {
    const part = ids.slice(i, i + 50)
    const { data: b, error } = await db.from('library_books').select('id,title,source,illustrations,curation_metadata').in('id', part)
    if (error) throw new Error(`책 읽기 실패: ${error.message}`)
    for (const x of (b ?? []) as Book[]) books.set(x.id, x)
    const { data: u, error: e2 } = await db.from('play_book_bundles').select('id,book_id,edition_id,revision,status,elements,elements_sha256').in('book_id', part)
    if (e2) throw new Error(`꾸러미 읽기 실패: ${e2.message}`)
    for (const r of (u ?? []) as Bundle[]) bundles.set(r.book_id, [...(bundles.get(r.book_id) ?? []), r])
  }
  return { books, bundles }
}
const latestOriginal = (bs: Bundle[] = []) => bs.filter((b) => !b.edition_id).sort((a, b) => b.revision - a.revision)[0]

/** 책을 고쳐도 되는지 — 막는 이유(없으면 빈 배열). */
function blockers(book: Book | undefined, bs: Bundle[] | undefined): string[] {
  if (!book) return ['no_book']
  const slate = book.curation_metadata?.play_slate_p500
  const why: string[] = []
  if (!slate || 'excluded' in slate) why.push('slate_not_active')
  if ((bs ?? []).some((b) => b.status === 'approved')) why.push('approved_bundle')
  const cur = latestOriginal(bs)
  if (cur && cur.status !== 'draft') why.push(`latest_status_${cur.status}`)
  if (cur && bundleSha256(cur.elements) !== cur.elements_sha256) why.push('stored_sha_inconsistent')
  return why
}

async function inspect() {
  const issues = collectIssues(D).filter((i) => !ONLY || ONLY.has(i.bookId))
  const { books, bundles } = await load([...new Set(issues.map((i) => i.bookId))])
  const rows = issues.map((i) => {
    const b = books.get(i.bookId), bs = bundles.get(i.bookId), cur = latestOriginal(bs)
    const tp = b ? textPages(b.illustrations ?? []) : []
    const pages = i.pages ?? (i.page ? [i.page] : [])
    const locked = cur && b ? lockedPages(cur.elements, b.illustrations ?? []) : new Set<number>()
    return {
      ...i, current_title: b?.title, source: b?.source, blockers: blockers(b, bs),
      bundle: cur ? { id: cur.id, revision: cur.revision, status: cur.status, has_page_words: Array.isArray(cur.elements.page_words), narration_v1: Array.isArray(cur.elements.narration) ? cur.elements.narration.length : 0, narration_v2: !!cur.elements.narration_v2 } : null,
      queued: queued.has(i.bookId), directed: directed.has(i.bookId), locked_pages: [...locked],
      text_pages: tp.length, illustrations: (b?.illustrations ?? []).length,
      at: pages.map((p) => ({ page: p, idx: tp[p - 1]?.idx, url: tp[p - 1]?.url, alt: tp[p - 1]?.alt })),
      ...(typeof i.illustration_idx === 'number' ? { at_idx: sortedIlls(b?.illustrations ?? []).find((x) => x.idx === i.illustration_idx) } : {}),
    }
  })
  fs.mkdirSync(LOCAL, { recursive: true })
  const out = path.join(LOCAL, 'inspect.json')
  fs.writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), issues: rows.length, books: new Set(rows.map((r) => r.bookId)).size, rows }, null, 1) + '\n')
  const blocked = rows.filter((r) => r.blockers.length)
  console.log({ issues: rows.length, books: new Set(rows.map((r) => r.bookId)).size, blocked_issues: blocked.length, blocked_books: [...new Set(blocked.map((r) => `${r.title}:${r.blockers.join('+')}`))] })
  console.log('→', path.relative(repo, out))
}

// ── fix ─────────────────────────────────────────────────────────────────────────────────────────
interface PlanBook { bookId: string; title: string; edits: Edit[] }
interface PlanFile { books: PlanBook[] }

const shaOf = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex')

/** 새 쪽 글로 page_words 다시 만들기 — 쪽 번호·글 = 글 있는 쪽(원서 순서), 낱말 = 공용 pageWords. */
function rebuildPageWords(ills: Ill[]) {
  return textPages(ills).map((x, i) => ({ page: i + 1, text: x.alt!.trim(), words: pageWords(x.alt!.trim()) as string[] }))
}

async function fix() {
  const plan = JSON.parse(fs.readFileSync(path.join(D, PLAN), 'utf8')) as PlanFile
  const targets = plan.books.filter((b) => b.edits.length && (!ONLY || ONLY.has(b.bookId)))
  const { books, bundles } = await load(targets.map((b) => b.bookId))
  fs.mkdirSync(LOCAL, { recursive: true })
  const backupFile = path.join(LOCAL, 'backup.jsonl')
  const results: Record<string, unknown>[] = []
  const rerecord: Record<string, unknown>[] = []
  for (const pb of targets) {
    const book = books.get(pb.bookId), bs = bundles.get(pb.bookId), cur = latestOriginal(bs)
    const row: Record<string, unknown> = { bookId: pb.bookId, title: pb.title }
    results.push(row)
    const block = blockers(book, bs)
    if (block.length) { Object.assign(row, { status: 'skipped', reason: block }); continue }
    const ills = book!.illustrations ?? []
    // 낭독 음성이 붙은 쪽·대기열·기존 연출표 책은 쪽 글을 바꾸지 않는다(소리와 글이 어긋난다)
    const locked = cur ? lockedPages(cur.elements, ills) : new Set<number>()
    const bookLock = queued.has(pb.bookId) ? 'voice_queue_pending' : directed.has(pb.bookId) ? 'narration_directions' : locked.has(-1) ? 'narration_v1_unmapped' : null
    const tp = textPages(ills)
    // 재실행 안전: 이미 고친 조각은 건너뛴다
    // 적용됨 = 새 조각이 있고, 옛 조각이 없거나 새 조각 안에 들어 있다(그림 글자 복원은 옛 글을 품는다)
    const pending = pb.edits.filter((e) => { const t = tp[e.page - 1]?.alt ?? ''; return !(t.includes(e.to) && (e.to.includes(e.from) || !t.includes(e.from))) })
    const done = pb.edits.length - pending.length
    const lockedEdits = pending.filter((e) => bookLock || locked.has(e.page))
    for (const e of lockedEdits) rerecord.push({ bookId: pb.bookId, title: pb.title, page: e.page, reason: bookLock ?? 'narration_audio_on_page', from: e.from, to: e.to, cls: e.cls, why: e.why })
    const edits = pending.filter((e) => !lockedEdits.includes(e))
    if (!edits.length) { Object.assign(row, { status: done ? 'already_applied' : lockedEdits.length ? 'all_locked' : 'nothing', already: done, locked: lockedEdits.length }); continue }
    let next: Ill[], changes: { page: number; idx: number; before: string; after: string }[]
    try { ({ next, changes } = applyEdits(ills, edits)) } catch (err) { Object.assign(row, { status: 'plan_error', error: String((err as Error).message) }); continue }
    // 원래 배열 순서·다른 칸을 그대로 두고 alt 만 바꾼다
    const byIdx = new Map(next.map((x) => [x.idx, x.alt]))
    const nextIlls = ills.map((x) => (byIdx.get(x.idx) !== x.alt ? { ...x, alt: byIdx.get(x.idx) } : x))
    let after: (PlayBookBundleElements & Record<string, unknown>) | null = null
    if (cur && Array.isArray(cur.elements.page_words)) after = { ...cur.elements, page_words: rebuildPageWords(nextIlls) }
    Object.assign(row, { already: done, locked: lockedEdits.length, changes: changes.map((c) => ({ ...c, edits: edits.filter((e) => e.page === c.page).map(({ cls, why, from, to }) => ({ cls, why, from, to })) })), bundle: cur ? { id: cur.id, revision: cur.revision, page_words: !!after, before_sha: cur.elements_sha256, after_sha: after ? bundleSha256(after) : cur.elements_sha256 } : null })
    // 쓰기 전 검사(새 쪽 글 기준) — 메모리에서 미리 본다: 꾸러미 낱말·여는 장면이 바뀐 글에도 있는지
    if (!COMMIT) { Object.assign(row, { status: 'dry' }); continue }
    fs.appendFileSync(backupFile, JSON.stringify({ at: new Date().toISOString(), bookId: pb.bookId, title: pb.title, illustrations_sha: shaOf(ills), illustrations: ills, bundle: cur ? { id: cur.id, revision: cur.revision, status: cur.status, elements_sha256: cur.elements_sha256, elements: cur.elements } : null }) + '\n')
    const { data: wb, error: we } = await db.from('library_books').update({ illustrations: nextIlls }).eq('id', pb.bookId).select('id')
    if (we || !wb?.length) { Object.assign(row, { status: 'write_failed', error: we?.message ?? 'no row' }); continue }
    const problems: string[] = []
    let bundleWritten = false
    if (cur && after) {
      const { data, error } = await db.from('play_book_bundles').update({ elements: after, elements_sha256: bundleSha256(after) })
        .eq('id', cur.id).eq('revision', cur.revision).eq('status', 'draft').eq('elements_sha256', cur.elements_sha256).select('id')
      if (error || !data?.length) problems.push(`꾸러미 쓰기 실패: ${error?.message ?? '그 사이 바뀜'}`)
      else bundleWritten = true
    }
    if (!problems.length && cur) {
      const { data: rowNow } = await db.from('play_book_bundles').select('revision,status,elements,elements_sha256').eq('id', cur.id).single()
      if (!rowNow) problems.push('꾸러미 재조회 실패')
      else {
        if (rowNow.revision !== cur.revision || rowNow.status !== 'draft') problems.push('개정·상태 바뀜')
        if (bundleSha256(rowNow.elements) !== rowNow.elements_sha256) problems.push('재조회 sha 불일치')
        problems.push(...checkBookMaterials(rowNow.elements, nextIlls.length))
        const c = await checkBundleAgainstBook(pb.bookId, rowNow.elements, db)
        if (!c.passed) problems.push(...c.issues)
      }
    }
    if (problems.length) {
      const back: string[] = []
      if (bundleWritten && cur) {
        const { data } = await db.from('play_book_bundles').update({ elements: cur.elements, elements_sha256: cur.elements_sha256 }).eq('id', cur.id).eq('elements_sha256', bundleSha256(after!)).select('id')
        if (!data?.length) back.push('bundle_restore_failed')
      }
      const { error: be } = await db.from('library_books').update({ illustrations: ills }).eq('id', pb.bookId)
      if (be) back.push('book_restore_failed')
      Object.assign(row, { status: back.length ? 'check_failed_restore_failed' : 'rolled_back', issues: problems, restore: back })
      continue
    }
    Object.assign(row, { status: 'written', bundle_written: bundleWritten })
  }
  const out = path.join(D, COMMIT ? `${OUT}-result.json` : `${OUT}-dry.json`)
  const count = (k: string) => results.filter((r) => r.status === k).length
  const summary = {
    books: results.length, written: count('written'), dry: count('dry'), rolled_back: count('rolled_back'), skipped: count('skipped'),
    already_applied: count('already_applied'), all_locked: count('all_locked'), plan_error: count('plan_error'), write_failed: count('write_failed') + count('check_failed_restore_failed'),
    pages_changed: results.reduce((a, r) => a + ((r.changes as unknown[]) ?? []).length, 0), rerecord_pages: rerecord.length,
  }
  fs.writeFileSync(out, JSON.stringify({ generated_at: new Date().toISOString(), generator: 'scripts/play/today-prep/20261219/source-textfix.mts', commit: COMMIT, review: AI.kind, ai_model: AI.ai_model, summary, rerecord_needed: rerecord, results }, null, 1) + '\n')
  console.log(summary)
  for (const r of results) if (!['written', 'dry'].includes(r.status as string)) console.log(r.status, r.title, JSON.stringify(r.reason ?? r.error ?? r.issues ?? ''))
  console.log('→', path.relative(repo, out))
}

// ── sync-slices ─────────────────────────────────────────────────────────────────────────────────
/**
 * 슬라이스 파일을 지금 DB 에 맞춘다(쪽 글이 바뀐 책만이 아니라, integrate 로 꾸러미 sha 가 바뀐 책도).
 *  - page_words: 지금 쪽 글 + pageWords(쪽 수가 같을 때만)
 *  - questions[].choiceAlts: 지금 쪽 글 앞 80자 · evidence 가 정답 쪽 글에 없으면 옛 글→새 글 치환으로 맞춘 값(못 맞추면 보고만)
 *  - bundle_id·bundle_revision·bundle_sha: 지금 최신 원서 꾸러미의 재료(page_words·retell·patterns·allowed_sentences·guardian)가
 *    슬라이스 값과 같을 때만 지금 값으로(= 이 슬라이스 재료가 이미 그 꾸러미에 들어 있다).
 */
async function syncSlices() {
  const WRITE = args.includes('--write')
  const slices = ['s1a', 's1b', 's2a', 's2b', 's3', 's4', 's5']
  const docs = slices.map((s) => ({ s, file: path.join(D, `${s}.json`), doc: JSON.parse(fs.readFileSync(path.join(D, `${s}.json`), 'utf8')) as { items: Record<string, any>[] } }))
  const ids = [...new Set(docs.flatMap((d) => d.doc.items.map((i) => i.bookId as string)))]
  const { books, bundles } = await load(ids)
  const report: Record<string, unknown>[] = []
  const KEYS = ['page_words', 'retell', 'patterns', 'allowed_sentences', 'guardian']
  // 이 작업 전 쪽 글(백업 첫 기록) — 대체 글(choiceAlts)이 옛 쪽 글 앞 80자였던 것만 새 글로 맞춘다(그림 설명으로 쓴 대체 글은 그대로)
  const oldText = new Map<string, string[]>()
  const backupFile = path.join(LOCAL, 'backup.jsonl')
  if (fs.existsSync(backupFile)) for (const l of fs.readFileSync(backupFile, 'utf8').trim().split('\n')) {
    const b = JSON.parse(l) as { bookId: string; illustrations: Ill[] }
    if (!oldText.has(b.bookId)) oldText.set(b.bookId, textPages(b.illustrations).map((x) => x.alt!.trim()))
  }
  for (const { s, file, doc } of docs) {
    let changed = 0
    for (const it of doc.items) {
      const b = books.get(it.bookId), cur = latestOriginal(bundles.get(it.bookId))
      if (!b || (ONLY && !ONLY.has(it.bookId))) continue
      const tp = textPages(b.illustrations ?? [])
      const notes: string[] = []
      if (Array.isArray(it.page_words) && it.page_words.length === tp.length) {
        const fresh = it.page_words.map((p: { page: number; text: string; words: string[] }, i: number) => ({ ...p, page: i + 1, text: tp[i].alt!.trim(), words: pageWords(tp[i].alt!.trim()) }))
        const diff = fresh.filter((p: { text: string; words: string[] }, i: number) => p.text !== it.page_words[i].text || JSON.stringify(p.words) !== JSON.stringify(it.page_words[i].words))
        if (diff.length) { notes.push(`page_words ${diff.map((p: { page: number }) => p.page).join(',')}`); it.page_words = fresh }
      }
      for (const [qi, q] of ((it.questions ?? []) as { evidence?: string; answerPage: number; pages: number[]; choiceAlts?: Record<string, string> }[]).entries()) {
        if (q.choiceAlts) for (const p of q.pages ?? []) {
          const want = (tp[p - 1]?.alt ?? '').trim().slice(0, 80)
          const was = oldText.get(it.bookId)?.[p - 1]?.slice(0, 80)
          if (was !== undefined && q.choiceAlts[p] === was && was !== want) { notes.push(`Q${qi + 1} choiceAlts ${p}`); q.choiceAlts[p] = want }
        }
        const ans = tp[q.answerPage - 1]?.alt ?? ''
        if (q.evidence && !ans.includes(q.evidence)) notes.push(`Q${qi + 1} evidence 정답 쪽 글에 없음: ${q.evidence}`)
      }
      if (cur && it.bundle_sha && (cur.id !== it.bundle_id || cur.revision !== it.bundle_revision || cur.elements_sha256 !== it.bundle_sha)) {
        const same = KEYS.every((k) => {
          if (it[k] === undefined || cur.elements[k] === undefined) return true
          const mine = k === 'retell' ? it.retell.map(({ image, imageAlt, keywords }: Record<string, unknown>) => ({ image, imageAlt, keywords })) : k === 'patterns' ? it.patterns.map(({ frame, slot }: Record<string, unknown>) => ({ frame, slot })) : k === 'page_words' ? it.page_words.map(({ page, text, words }: Record<string, unknown>) => ({ page, text, words })) : it[k]
          return bundleSha256(mine as PlayBookBundleElements) === bundleSha256(cur.elements[k] as PlayBookBundleElements)
        })
        if (same) { notes.push(`bundle ${String(it.bundle_sha).slice(0, 8)}→${cur.elements_sha256.slice(0, 8)}`); it.bundle_id = cur.id; it.bundle_revision = cur.revision; it.bundle_sha = cur.elements_sha256 }
        else notes.push('bundle 재료가 슬라이스와 다름 — sha 그대로')
      }
      if (notes.some((n) => !n.startsWith('bundle 재료') && !n.includes('evidence'))) changed++
      if (notes.length) report.push({ slice: s, bookId: it.bookId, title: it.title, notes })
    }
    console.log(`${s}: 바뀐 항목 ${changed}${WRITE && changed ? ' — 씀' : ''}`)
    if (WRITE && changed) fs.writeFileSync(file, JSON.stringify(doc, null, 1) + '\n')
  }
  fs.mkdirSync(LOCAL, { recursive: true })
  fs.writeFileSync(path.join(LOCAL, `sync-slices${WRITE ? '' : '-dry'}.json`), JSON.stringify({ at: new Date().toISOString(), report }, null, 1) + '\n')
  for (const r of report.filter((x) => (x.notes as string[]).some((n) => n.includes('evidence') || n.startsWith('bundle 재료')))) console.log('!', r.slice, r.title, (r.notes as string[]).filter((n) => n.includes('evidence') || n.startsWith('bundle 재료')).join(' | '))
}

if (cmd === 'inspect') await inspect()
else if (cmd === 'fix') await fix()
else if (cmd === 'sync-slices') await syncSlices()
else throw new Error('usage: source-textfix.mts inspect | fix [--commit] [--only ids] | sync-slices [--write]')
