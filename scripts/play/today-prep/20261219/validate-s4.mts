// scripts/play/today-prep/20261219/validate-s4.mts
//
// Play 500 오늘의 책 무료 재료 — 슬라이스 s4(선정표 stage 4) 기계 검증. 쓰기 없음(DB·파일 모두).
// 앱 검사 함수를 그대로 부른다: checkBookMaterials · bundleMaterials(book-bundle.ts) · materialReadiness(motto.ts).
// 질문 소리(promptAudio)·낭독 소리는 유료라 아직 없다 — 검사용 자리 값을 넣고, 그 두 가지만 「유료 대기」로 따로 센다.
// 추가 규칙(book-question-pilot.ts proposedBookQuestions 와 같은 판정):
//   쪽 번호 = 글 있는 삽화 순번(1부터) · evidence 는 정답 쪽 글에 그대로 포함 · 선택지 그림 서로 다름 · 질문 영어 ≤12낱말·「?」.
// --db: 개발 DB 를 다시 읽어 꾸러미 sha·쪽 글·삽화 URL 이 지금도 같은지(낡음) 본다(읽기만).
//
// 실행(apps/web 에서):
//   pnpm exec tsx --tsconfig tsconfig.json --conditions react-server ../../scripts/play/today-prep/20261219/validate-s4.mts [--db] [--json]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { bundleMaterials, checkBookMaterials, type PlayBookBundleElements } from '../../../../apps/web/src/lib/play-factory/book-bundle'
import { materialReadiness, type BookQuestion } from '../../../../apps/web/src/lib/play-content/motto'
// 낱말 규칙 정본 = 낭독 저장(publish.mjs)의 pageWords — 둥근 ’ 축약형을 한 낱말로(2026-12-19 고침)
import { pageWords } from '../../../kids/voice/queue/publish.mjs'

const D = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(D, '../../../..')
const args = process.argv.slice(2)
const FILE = path.join(D, 's4.json')
const PENDING_AUDIO = 'pending:paid-audio-not-made'

interface Page { page: number; text: string; words: string[] }
interface Q { text: string; pages: number[]; answerPage: number; evidence: string; choiceAlts: Record<string, string> }
interface Item {
  bookId: string; title: string; stage: number; level?: number; bundle_id?: string; bundle_revision?: number; bundle_sha?: string
  page_images: { page: number; idx: number; image: string }[]; page_words: Page[]
  questions?: Q[]; guardian?: { talkKo?: string; missionKo?: string }
  retell?: { page: number; image: string; imageAlt: string; keywords: string[] }[]
  patterns?: { frame: string; slot: string[] }[]; allowed_sentences?: string[]
  ai_review?: { kind: string; ai_model?: string; images_viewed?: number[] }; skipped_reason?: string
}

const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export function checkItem(it: Item): { issues: string[]; paidPending: string[] } {
  const issues: string[] = []
  const pw = it.page_words ?? []
  const n = pw.length
  if (!n) issues.push('쪽 글 없음')
  pw.forEach((p, i) => {
    if (p.page !== i + 1) issues.push(`쪽 번호 ${p.page} ≠ ${i + 1}`)
    if (!eq(p.words, pageWords(p.text))) issues.push(`쪽 ${p.page}: words 가 글과 다르다`)
  })
  if (!eq((it.page_images ?? []).map((x) => x.page), pw.map((p) => p.page))) issues.push('page_images 와 page_words 쪽이 다르다')
  if (it.skipped_reason) return { issues, paidPending: [] }

  const text = (page: number) => pw[page - 1]?.text ?? ''
  const image = (page: number) => it.page_images[page - 1]?.image ?? ''
  const qs = it.questions ?? []
  if (qs.length !== 3) issues.push(`질문 ${qs.length}개(3개 필요)`)
  const answers = new Set<number>()
  const viewed = new Set(it.ai_review?.images_viewed ?? [])
  qs.forEach((q, i) => {
    const tag = `질문 ${i + 1}`
    const words = q.text.trim().split(/\s+/).length
    if (!q.text.trim().endsWith('?') || words > 12) issues.push(`${tag}: 영어 한 문장 ≤12낱말·?(${words})`)
    if (!/^[A-Za-z0-9 ,'’"!?.-]+$/.test(q.text)) issues.push(`${tag}: 영어 밖 글자`)
    const ok = q.pages.every((p) => Number.isInteger(p) && p >= 1 && p <= n)
    if (!ok || q.pages.length < 2 || q.pages.length > 4 || new Set(q.pages).size !== q.pages.length) issues.push(`${tag}: 서로 다른 쪽 2~4개(범위 1~${n})`)
    if (!q.pages.includes(q.answerPage)) issues.push(`${tag}: 정답 쪽이 선택지에 없다`)
    if (new Set(q.pages.map(image)).size !== q.pages.length) issues.push(`${tag}: 선택지 그림 중복`)
    if (!q.evidence?.trim() || !text(q.answerPage).includes(q.evidence)) issues.push(`${tag}: evidence "${q.evidence}" 가 정답 쪽 글에 없다`)
    for (const p of q.pages) {
      const alt = q.choiceAlts?.[String(p)]
      if (!alt?.trim() || alt.length > 80) issues.push(`${tag}: ${p}쪽 그림 설명 1~80자`)
      if (!viewed.has(p)) issues.push(`${tag}: ${p}쪽 그림을 본 기록 없음`)
    }
    answers.add(q.answerPage)
  })
  if (qs.length === 3 && answers.size !== 3) issues.push('세 질문의 정답 쪽이 겹친다')
  if (qs.length === 3 && qs.every((q) => q.pages[0] === q.answerPage)) issues.push('세 질문 모두 정답이 첫 자리')
  ;(it.retell ?? []).forEach((r, i) => {
    if (r.image !== image(r.page)) issues.push(`다시 말하기 ${i + 1}: 그림이 쪽과 다르다`)
    const have = new Set(pageWords(text(r.page)))
    const off = r.keywords.filter((k) => !have.has(k.toLowerCase()))
    if (off.length) issues.push(`다시 말하기 ${i + 1}: ${r.page}쪽 글에 없는 낱말 ${off.join(',')}`)
  })
  const rp = (it.retell ?? []).map((r) => r.page)
  if (rp.length && (new Set(rp).size !== rp.length || rp.some((p, i) => i && p < rp[i - 1]))) issues.push('다시 말하기: 쪽이 겹치거나 순서가 거꾸로')
  if (it.ai_review?.kind !== 'ai_review' || !it.ai_review.ai_model) issues.push('판정 기록 ai_review·ai_model 필요')

  // 앱 계약 검사 — 꾸러미 elements 모양으로 만들어 그대로 부른다.
  const motto_questions: BookQuestion[] = qs.map((q) => ({
    prompt: q.text, promptAudio: PENDING_AUDIO, answer: image(q.answerPage),
    choices: q.pages.map((p) => ({ image: image(p), imageAlt: q.choiceAlts?.[String(p)] ?? '' })),
  }))
  const e: Partial<PlayBookBundleElements> = {
    level: it.level, page_words: pw, motto_questions,
    ...(it.guardian ? { guardian: it.guardian } : {}),
    ...(it.retell ? { retell: it.retell.map(({ image: im, imageAlt, keywords }) => ({ image: im, imageAlt, keywords })) } : {}),
    ...(it.patterns ? { patterns: it.patterns } : {}),
    ...(it.allowed_sentences ? { allowed_sentences: it.allowed_sentences } : {}),
  }
  issues.push(...checkBookMaterials(e, n))
  const ready = materialReadiness(bundleMaterials(e))
  const unexpected = ready.missing.filter((k) => k !== 'narration')
  if (unexpected.length) issues.push(`재료 부족: ${unexpected.join(',')}`)
  return { issues, paidPending: ['narration', 'promptAudio'] }
}

async function dbStale(items: Item[]): Promise<Map<string, string[]>> {
  for (const line of fs.readFileSync(path.join(repo, 'apps/web/.env.local'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
  const { createClient } = await import('@supabase/supabase-js')
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
  const out = new Map<string, string[]>()
  const ids = items.map((i) => i.bookId)
  for (let from = 0; from < ids.length; from += 50) {
    const { data, error } = await db.from('library_books')
      .select('id,illustrations,curation_metadata,bundles:play_book_bundles(id,edition_id,revision,elements_sha256)').in('id', ids.slice(from, from + 50))
    if (error || !data) throw new Error('DB 조회 실패')
    for (const b of data as { id: string; illustrations: { url?: string; alt?: string; idx?: number }[] | null; curation_metadata: { play_slate_p500?: { stage?: number; excluded?: unknown } }; bundles: { id: string; edition_id: string | null; revision: number; elements_sha256: string }[] }[]) {
      const it = items.find((x) => x.bookId === b.id)!
      const why: string[] = []
      const slate = b.curation_metadata?.play_slate_p500
      if (!slate || 'excluded' in slate) why.push('선정표에서 빠짐')
      else if (Number(slate.stage) !== it.stage) why.push(`단계 ${it.stage}→${slate.stage}`)
      const row = b.bundles.filter((r) => !r.edition_id).sort((x, y) => y.revision - x.revision)[0]
      if (!row || row.id !== it.bundle_id || row.revision !== it.bundle_revision || row.elements_sha256 !== it.bundle_sha) why.push(`꾸러미 바뀜(r${it.bundle_revision}→r${row?.revision})`)
      const pages = [...(b.illustrations ?? [])].sort((x, y) => (x.idx ?? 0) - (y.idx ?? 0)).filter((i) => i.alt?.trim())
      if (!eq(pages.map((p) => p.alt!.trim()), it.page_words.map((p) => p.text)) || !eq(pages.map((p) => p.url), it.page_images.map((p) => p.image))) why.push('쪽 글·삽화 바뀜')
      if (why.length) out.set(b.id, why)
    }
  }
  return out
}

async function main() {
  const doc = JSON.parse(fs.readFileSync(FILE, 'utf8')) as { slice: string; items: Item[] }
  if (doc.slice !== 's4') throw new Error('s4 파일이 아니다')
  const stale = args.includes('--db') ? await dbStale(doc.items) : null
  const rows = doc.items.map((it) => {
    const { issues } = checkItem(it)
    const st = stale?.get(it.bookId)
    return { bookId: it.bookId, title: it.title, skipped: it.skipped_reason ?? null, pass: !it.skipped_reason && !issues.length && !st, issues, stale: st ?? [] }
  })
  const written = rows.filter((r) => !r.skipped)
  const summary = {
    items: rows.length, written: written.length, pass: rows.filter((r) => r.pass).length,
    failed: written.filter((r) => !r.pass).length, skipped: rows.length - written.length,
    page_words_issues: rows.filter((r) => r.skipped && r.issues.length).length,
    stale: stale ? rows.filter((r) => r.stale.length).length : 'not_checked',
    paid_pending: '낭독 소리 · 질문 소리(promptAudio) — 통과 항목도 유료 재료가 생겨야 오늘의 책 조건 충족',
  }
  if (args.includes('--json')) console.log(JSON.stringify({ summary, rows }, null, 1))
  else {
    for (const r of rows) if (r.issues.length || r.stale.length) console.log(`${r.pass ? 'ok ' : r.skipped ? 'skp' : 'BAD'} ${r.title}: ${[...r.issues, ...r.stale].join(' | ')}`)
    console.log(summary)
  }
  if (summary.failed) process.exitCode = 1
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e.message); process.exitCode = 1 })
