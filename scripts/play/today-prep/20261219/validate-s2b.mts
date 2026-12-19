// scripts/play/today-prep/20261219/validate-s2b.mts
//
// **s2b 슬라이스 재료 기계 검증 — 앱의 검사 함수를 그대로 부른다(읽기만).**
// checkBookMaterials · materialReadiness · bundleMaterials(book-bundle.ts · motto.ts) · bundleToTodayBook(today-book-shelf.ts).
// DB 는 읽기만: 현재 원서 삽화(글 있는 쪽 1부터)와 최신 원서 꾸러미(id·revision·elements_sha256)를 대조한다.
// 질문 소리(promptAudio)·낭독은 유료라 아직 없다 — 형식 검사에는 자리표시 값을 넣고, 결과에는 「소리만 남음」으로 따로 적는다.
//
// 실행(apps/web 에서):
//   pnpm exec tsx --tsconfig tsconfig.json --conditions react-server ../../scripts/play/today-prep/20261219/validate-s2b.mts
// 재실행 안전: DB 읽기만. 결과는 s2b.validate.json 에만 쓴다.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { bundleMaterials, checkBookMaterials, type PlayBookBundleElements } from '../../../../apps/web/src/lib/play-factory/book-bundle'
import { materialReadiness, type BookQuestion } from '../../../../apps/web/src/lib/play-content/motto'
import { bundleToTodayBook } from '../../../../apps/web/src/lib/play-content/today-book-shelf'
// 낱말 규칙 정본 = 낭독 저장(publish.mjs)의 pageWords — 둥근 ’ 축약형을 한 낱말로(2026-12-19 고침)
import { pageWords } from '../../../kids/voice/queue/publish.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
for (const line of fs.readFileSync(path.join(repo, 'apps/web/.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } }) as unknown as SupabaseClient

type Q = { text: string; pages: number[]; answerPage: number; evidence: string; choiceAlts: Record<string, string> }
type Item = {
  bookId: string; title: string; bundle_id: string | null; bundle_revision: number | null; bundle_sha: string | null; skipped_reason?: string
  page_words?: { page: number; text: string; words: string[] }[]; questions?: Q[]; guardian?: { talkKo?: string; missionKo?: string }
  retell?: { page: number; image: string; imageAlt: string; keywords: string[] }[]; patterns?: { frame: string; slot: string[] }[]; allowed_sentences?: string[]
  ai_review?: { kind?: string; ai_model?: string; images_viewed?: boolean }
}
const doc = JSON.parse(fs.readFileSync(path.join(here, 's2b.json'), 'utf8')) as { items: Item[] }
const ids = doc.items.map((i) => i.bookId)
const { data: books, error } = await db.from('library_books').select('id,title,cover_image_url,illustrations').in('id', ids)
if (error) throw new Error(error.message)
const { data: bundles, error: e2 } = await db.from('play_book_bundles').select('id,book_id,revision,status,elements,elements_sha256').in('book_id', ids).is('edition_id', null)
if (e2) throw new Error(e2.message)

const PENDING_AUDIO = 'pending:tts-not-generated'
const words = (t: string) => [...new Set(t.toLowerCase().match(/[a-z]+/g) ?? [])]
const results = []
for (const it of doc.items) {
  if (it.skipped_reason) { results.push({ bookId: it.bookId, title: it.title, status: 'skipped', reason: it.skipped_reason }); continue }
  const issues: string[] = []
  const book = (books ?? []).find((b) => b.id === it.bookId) as { id: string; title: string; cover_image_url: string | null; illustrations: { url?: string; alt?: string; idx?: number }[] } | undefined
  const latest = (bundles ?? []).filter((b) => b.book_id === it.bookId).sort((a, b) => b.revision - a.revision)[0] as { id: string; revision: number; status: string; elements: PlayBookBundleElements; elements_sha256: string } | undefined
  if (!book) { results.push({ bookId: it.bookId, title: it.title, status: 'fail', issues: ['책 없음'] }); continue }
  if (!latest || latest.id !== it.bundle_id || latest.revision !== it.bundle_revision || latest.elements_sha256 !== it.bundle_sha) issues.push('꾸러미: 최신 id·revision·sha 불일치(재내보내기 필요)')
  if (latest?.elements?.motto_questions) issues.push('꾸러미: 이미 motto_questions 가 있다(다른 작업)')
  const pages = [...(book.illustrations ?? [])].sort((a, b) => (a.idx ?? 0) - (b.idx ?? 0)).filter((i) => i.alt?.trim())
  const n = pages.length
  // 쪽 글 — 원서 글 그대로 · 같은 낱말 규칙
  const pw = it.page_words ?? []
  if (pw.length !== n) issues.push(`쪽별 글: ${pw.length}쪽 ≠ 글 있는 삽화 ${n}`)
  pw.forEach((p, i) => {
    if (p.page !== i + 1 || p.text !== pages[i]?.alt?.trim()) issues.push(`쪽별 글 ${p.page}: 원서 글·순번 불일치`)
    if (JSON.stringify(p.words) !== JSON.stringify(pageWords(p.text))) issues.push(`쪽별 글 ${p.page}: 낱말 목록 규칙 불일치`)
  })
  // 질문 — 앱 형식(BookQuestion)으로 바꿔 checkBookMaterials 에 넣는다
  const qs = it.questions ?? []
  const motto: BookQuestion[] = []
  qs.forEach((q, i) => {
    const tag = `질문 ${i + 1}`
    if (!/^[A-Z][^?]{3,110}\?$/.test(q.text ?? '')) issues.push(`${tag}: 영어 질문 한 문장(대문자 시작·? 끝·120자 이내)`)
    if (!Array.isArray(q.pages) || new Set(q.pages).size !== q.pages.length || q.pages.some((p) => !Number.isInteger(p) || p < 1 || p > n)) issues.push(`${tag}: 서로 다른 쪽 번호(1~${n})`)
    if (!q.pages?.includes(q.answerPage)) issues.push(`${tag}: 정답 쪽이 선택지에 없다`)
    const answerText = pages[q.answerPage - 1]?.alt ?? ''
    if (!q.evidence?.trim() || !answerText.includes(q.evidence)) issues.push(`${tag}: 근거 "${q.evidence}" 가 정답 쪽 글에 없다`)
    for (const p of q.pages ?? []) if (q.choiceAlts?.[p] !== (pages[p - 1]?.alt ?? '').trim().slice(0, 80)) issues.push(`${tag}: ${p}쪽 대체 글 불일치`)
    const choices = (q.pages ?? []).map((p) => ({ image: pages[p - 1]?.url ?? '', imageAlt: (pages[p - 1]?.alt ?? '').trim().slice(0, 80) }))
    if (new Set(choices.map((c) => c.image)).size !== choices.length) issues.push(`${tag}: 같은 그림이 두 번`)
    motto.push({ prompt: q.text, promptAudio: PENDING_AUDIO, answer: pages[q.answerPage - 1]?.url ?? '', choices })
  })
  if (new Set(qs.map((q) => q.answerPage)).size !== qs.length) issues.push('질문: 정답 쪽 중복')
  if (new Set(qs.map((q) => q.text)).size !== qs.length) issues.push('질문: 같은 질문 반복')
  // retell 그림 주소·핵심 낱말
  for (const r of it.retell ?? []) {
    if (r.image !== pages[r.page - 1]?.url) issues.push(`다시 말하기 ${r.page}쪽: 그림 주소 불일치`)
    const inPage = new Set(words(pages[r.page - 1]?.alt ?? ''))
    const off = r.keywords.filter((k) => !words(k).every((w) => inPage.has(w)))
    if (off.length) issues.push(`다시 말하기 ${r.page}쪽: 쪽 글에 없는 핵심 낱말 ${off.join(',')}`)
  }
  if (it.retell && new Set(it.retell.map((r) => r.page)).size !== it.retell.length) issues.push('다시 말하기: 같은 쪽 반복')
  if (!it.guardian?.talkKo?.trim() || !it.guardian?.missionKo?.trim()) issues.push('보호자 한 줄: talkKo·missionKo 둘 다')
  if (it.ai_review?.kind !== 'ai_review' || !it.ai_review.ai_model || it.ai_review.images_viewed !== true) issues.push('판정 기록: ai_review · ai_model · images_viewed')
  const candidate: Partial<PlayBookBundleElements> = {
    page_words: it.page_words, motto_questions: motto, guardian: it.guardian, retell: it.retell?.map(({ image, imageAlt, keywords }) => ({ image, imageAlt, keywords })),
    patterns: it.patterns, allowed_sentences: it.allowed_sentences, level: latest?.elements?.level,
  }
  issues.push(...checkBookMaterials(candidate, n).map((x) => `checkBookMaterials: ${x}`))
  const ready = materialReadiness(bundleMaterials(candidate))
  // 유료 재료만 채웠다고 가정했을 때 오늘의 책이 되는가 — 낭독 자리표시 + 승인 가정(글 있는 삽화만 = 연출표 V2 쪽 번호와 같다)
  const sim = bundleToTodayBook({ book_id: it.bookId, status: 'approved', revision: latest?.revision ?? 1,
    elements: { ...candidate, narration: pw.map((p) => ({ page: p.page, audio: 'https://pending.invalid/narration.wav' })) } },
  { id: book.id, title: book.title, cover_image_url: book.cover_image_url, illustrations: pages })
  if (!sim) issues.push('bundleToTodayBook: 낭독·승인을 가정해도 오늘의 책이 되지 않는다')
  results.push({ bookId: it.bookId, title: it.title, status: issues.length ? 'fail' : 'pass', issues,
    missing_without_paid: ready.missing.filter((k) => k !== 'narration'), remaining_paid: ['narration', 'question_prompt_audio'] })
}
const pass = results.filter((r) => r.status === 'pass').length
const out = { slice: 's2b', checked_at: new Date().toISOString(), pass, fail: results.filter((r) => r.status === 'fail').length, skipped: results.filter((r) => r.status === 'skipped').length, results }
fs.writeFileSync(path.join(here, 's2b.validate.json'), JSON.stringify(out, null, 1) + '\n')
console.log(`s2b 검증: 통과 ${out.pass} · 실패 ${out.fail} · 건너뜀 ${out.skipped}`)
for (const r of results.filter((x) => x.status === 'fail')) console.log(`✗ ${r.title}: ${(r as { issues: string[] }).issues.join(' / ')}`)
