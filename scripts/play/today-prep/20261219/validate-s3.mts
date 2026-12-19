// scripts/play/today-prep/20261219/validate-s3.mts
//
// **s3 슬라이스(활성 500 · 3단계 전부) 오늘의 책 무료 재료 기계 검증 — 앱의 검사 함수를 그대로 부른다(DB 읽기만).**
// checkBookMaterials · bundleMaterials(book-bundle.ts) · materialReadiness(motto.ts) · bundleToTodayBook(today-book-shelf.ts)
// · checkBundleAgainstBook(book-shelf-server.ts — 현재 원서 꾸러미 + 새 재료를 합친 전체 검사).
// 쪽 번호: 삽화를 idx 순으로 놓고 글(alt) 있는 것만 1부터(연출표 V2 · proposedBookQuestions 와 같다).
// 낱말 목록: scripts/kids/voice/queue/publish.mjs pageWords 와 같은 규칙(낭독 저장 때 이 값을 그대로 지킨다).
// 질문 소리(promptAudio)·낭독은 유료라 아직 없다 — 형식 검사에는 자리표시 값을 넣고 결과에 「유료만 남음」으로 적는다.
//
// 실행(apps/web 에서):
//   pnpm exec tsx --tsconfig tsconfig.json --conditions react-server ../../scripts/play/today-prep/20261219/validate-s3.mts
// 재실행 안전: DB 읽기만. 결과는 s3.validate.json 에만 쓴다.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { bundleMaterials, checkBookMaterials, type PlayBookBundleElements } from '../../../../apps/web/src/lib/play-factory/book-bundle'
import { checkBundleAgainstBook } from '../../../../apps/web/src/lib/play-factory/book-shelf-server'
import { materialReadiness, type BookQuestion } from '../../../../apps/web/src/lib/play-content/motto'
import { bundleToTodayBook } from '../../../../apps/web/src/lib/play-content/today-book-shelf'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
for (const line of fs.readFileSync(path.join(repo, 'apps/web/.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } }) as unknown as SupabaseClient

type Q = { text: string; pages: number[]; answerPage: number; evidence: string; choiceAlts: Record<string, string> }
type Item = {
  bookId: string; title: string; stage: number; stage_note?: string; bundle_id: string | null; bundle_revision: number | null; bundle_sha: string | null; skipped_reason?: string
  needs_v2_numbering?: boolean; blank_illustrations?: number[]
  page_words?: { page: number; text: string; words: string[] }[]; questions?: Q[]; guardian?: { talkKo?: string; missionKo?: string }
  retell?: { page: number; image: string; imageAlt: string; keywords: string[] }[]; patterns?: { frame: string; slot: string[] }[]; allowed_sentences?: string[]
  images_viewed?: number[]; review?: { kind?: string; ai_model?: string; images_viewed?: boolean }
}
type Ill = { url?: string; alt?: string; idx?: number }
type Book = { id: string; title: string; cover_image_url: string | null; illustrations: Ill[]; curation_metadata: { play_slate_p500?: { stage?: number; excluded?: unknown } } }
type Bundle = { id: string; book_id: string; revision: number; status: string; elements: PlayBookBundleElements; elements_sha256: string }

const doc = JSON.parse(fs.readFileSync(path.join(here, 's3.json'), 'utf8')) as { slice: string; items: Item[] }
const ids = doc.items.map((i) => i.bookId)
const books: Book[] = [], bundles: Bundle[] = []
for (let i = 0; i < ids.length; i += 50) {
  const part = ids.slice(i, i + 50)
  const { data: b, error } = await db.from('library_books').select('id,title,cover_image_url,illustrations,curation_metadata').in('id', part)
  if (error) throw new Error(error.message)
  books.push(...(b as Book[]))
  const { data: u, error: e2 } = await db.from('play_book_bundles').select('id,book_id,revision,status,elements,elements_sha256').in('book_id', part).is('edition_id', null)
  if (e2) throw new Error(e2.message)
  bundles.push(...(u as Bundle[]))
}

const PENDING_AUDIO = 'pending:tts-not-generated'
// = scripts/kids/voice/queue/publish.mjs pageWords
const pageWords = (t: string) => [...new Set(t.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [])]
const tokens = (t: string) => t.toLowerCase().match(/[a-z]+/g) ?? []
const results = []
for (const it of doc.items) {
  if (it.skipped_reason) { results.push({ bookId: it.bookId, title: it.title, status: 'skipped', reason: it.skipped_reason }); continue }
  const issues: string[] = []
  const book = books.find((b) => b.id === it.bookId)
  const latest = bundles.filter((b) => b.book_id === it.bookId).sort((a, b) => b.revision - a.revision)[0]
  if (!book) { results.push({ bookId: it.bookId, title: it.title, status: 'fail', issues: ['책 없음'] }); continue }
  const slate = book.curation_metadata?.play_slate_p500
  // 3단계가 원칙. 작성 뒤 단계 재검토로 3→2 가 된 책은 코디네이터 지시로 s3 에서 처리한다(stage·stage_note 로 표기).
  const stageOk = Number(slate?.stage) === 3 || (Number(slate?.stage) === it.stage && it.stage === 2 && !!it.stage_note)
  if (!slate || 'excluded' in slate || !stageOk) issues.push('슬라이스: 활성 3단계(또는 표기된 3→2 이동)가 아니다')
  if (slate && Number(slate.stage) !== it.stage) issues.push(`슬라이스: stage 표기 ${it.stage} ≠ 현재 ${slate.stage}`)
  if (!latest || latest.id !== it.bundle_id || latest.revision !== it.bundle_revision || latest.elements_sha256 !== it.bundle_sha) issues.push('꾸러미: 최신 id·revision·sha 불일치(재내보내기 필요)')
  if (latest?.elements?.motto_questions) issues.push('꾸러미: 이미 motto_questions 가 있다(다른 작업)')
  const sorted = [...(book.illustrations ?? [])].sort((a, b) => (a.idx ?? 0) - (b.idx ?? 0))
  const pages = sorted.filter((i) => i.alt?.trim())
  const n = pages.length
  const text = (p: number) => (pages[p - 1]?.alt ?? '').trim()
  const lastText = sorted.map((i) => !!i.alt?.trim()).lastIndexOf(true)
  const midBlank = sorted.slice(0, lastText).some((i) => !i.alt?.trim())
  if (midBlank !== !!it.needs_v2_numbering) issues.push('쪽 번호: needs_v2_numbering 표시가 실제 글 없는 삽화 위치와 다르다')
  const blanks = sorted.filter((i) => !i.alt?.trim()).map((i) => i.idx)
  if (JSON.stringify(blanks) !== JSON.stringify(it.blank_illustrations ?? [])) issues.push('쪽 번호: blank_illustrations 가 현재 삽화와 다르다')
  // 쪽 글 — 원서 글 그대로 · 낭독 저장과 같은 낱말 규칙
  const pw = it.page_words ?? []
  if (pw.length !== n) issues.push(`쪽별 글: ${pw.length}쪽 ≠ 글 있는 삽화 ${n}`)
  pw.forEach((p, i) => {
    if (p.page !== i + 1 || p.text !== text(i + 1)) issues.push(`쪽별 글 ${p.page}: 원서 글·순번 불일치`)
    if (JSON.stringify(p.words) !== JSON.stringify(pageWords(p.text))) issues.push(`쪽별 글 ${p.page}: 낱말 목록 규칙 불일치`)
  })
  // 질문 — 앱 형식(BookQuestion)으로 바꿔 checkBookMaterials 에 넣는다(proposedBookQuestions 와 같은 대응)
  const viewed = new Set(it.images_viewed ?? [])
  const qs = it.questions ?? []
  const motto: BookQuestion[] = []
  qs.forEach((q, i) => {
    const tag = `질문 ${i + 1}`
    if (!/^[A-Z][^?]{3,70}\?$/.test(q.text ?? '')) issues.push(`${tag}: 짧은 영어 질문 한 문장(대문자 시작·? 끝)`)
    if (!Array.isArray(q.pages) || q.pages.length < 2 || q.pages.length > 4 || new Set(q.pages).size !== q.pages.length || q.pages.some((p) => !Number.isInteger(p) || p < 1 || p > n)) issues.push(`${tag}: 서로 다른 쪽 번호 2~4개(1~${n})`)
    if (!q.pages?.includes(q.answerPage)) issues.push(`${tag}: 정답 쪽이 선택지에 없다`)
    if (!q.evidence?.trim() || !text(q.answerPage).includes(q.evidence)) issues.push(`${tag}: 근거 "${q.evidence}" 가 정답 쪽 글에 없다`)
    for (const p of q.pages ?? []) {
      if (p !== q.answerPage && text(p).toLowerCase().includes((q.evidence ?? '').toLowerCase())) issues.push(`${tag}: 근거 "${q.evidence}" 가 오답 ${p}쪽 글에도 있다`)
      if (q.choiceAlts?.[p] !== text(p).slice(0, 80)) issues.push(`${tag}: ${p}쪽 대체 글 불일치`)
      if (!viewed.has(p)) issues.push(`${tag}: ${p}쪽 그림을 열어 본 기록이 없다`)
    }
    const choices = (q.pages ?? []).map((p) => ({ image: pages[p - 1]?.url ?? '', imageAlt: text(p).slice(0, 80) }))
    if (new Set(choices.map((c) => c.image)).size !== choices.length) issues.push(`${tag}: 같은 그림이 두 번`)
    motto.push({ prompt: q.text, promptAudio: PENDING_AUDIO, answer: pages[q.answerPage - 1]?.url ?? '', choices })
  })
  if (qs.length !== 3) issues.push(`질문: ${qs.length}개(3개 필요)`)
  if (new Set(qs.map((q) => q.answerPage)).size !== qs.length) issues.push('질문: 정답 쪽 중복')
  if (new Set(qs.map((q) => q.text)).size !== qs.length) issues.push('질문: 같은 질문 반복')
  // 다시 말하기 — 그림 주소·핵심 낱말·순서
  const rt = it.retell ?? []
  for (const r of rt) {
    if (r.image !== pages[r.page - 1]?.url) issues.push(`다시 말하기 ${r.page}쪽: 그림 주소 불일치`)
    if (r.imageAlt !== text(r.page).slice(0, 80)) issues.push(`다시 말하기 ${r.page}쪽: 대체 글 불일치`)
    if (!viewed.has(r.page)) issues.push(`다시 말하기 ${r.page}쪽: 그림을 열어 본 기록이 없다`)
    const inPage = new Set(tokens(text(r.page)))
    const off = r.keywords.filter((k) => !tokens(k).every((w) => inPage.has(w)))
    if (off.length) issues.push(`다시 말하기 ${r.page}쪽: 쪽 글에 없는 핵심 낱말 ${off.join(',')}`)
  }
  if (rt.some((r, i) => i > 0 && r.page <= rt[i - 1]!.page)) issues.push('다시 말하기: 쪽 순서(처음·중간·끝)')
  // 문형 자리 낱말·허용 문장은 책 낱말 안에서만
  const inBook = new Set(pages.flatMap((p) => tokens(p.alt ?? '')))
  for (const p of it.patterns ?? []) { const off = p.slot.flatMap(tokens).filter((w) => !inBook.has(w)); if (off.length) issues.push(`문형 "${p.frame}": 책에 없는 자리 낱말 ${off.join(',')}`) }
  for (const s of it.allowed_sentences ?? []) { const off = tokens(s).filter((w) => !inBook.has(w)); if (off.length) issues.push(`허용 문장 "${s}": 책에 없는 낱말 ${off.join(',')}`) }
  if (!it.guardian?.talkKo?.trim() || !it.guardian?.missionKo?.trim()) issues.push('보호자 한 줄: talkKo·missionKo 둘 다')
  if (it.review?.kind !== 'ai_review' || !it.review.ai_model || it.review.images_viewed !== true) issues.push('판정 기록: ai_review · ai_model · images_viewed')
  const candidate: Partial<PlayBookBundleElements> = {
    page_words: it.page_words, motto_questions: motto, guardian: it.guardian, retell: rt.map(({ image, imageAlt, keywords }) => ({ image, imageAlt, keywords })),
    patterns: it.patterns, allowed_sentences: it.allowed_sentences, level: latest?.elements?.level,
  }
  issues.push(...checkBookMaterials(candidate, n).map((x) => `checkBookMaterials: ${x}`))
  // 현재 꾸러미에 새 재료를 더한 전체 검사(판 1 칸·낱말 범위 포함)
  if (latest) {
    const merged = { ...latest.elements, ...candidate } as PlayBookBundleElements
    const full = await checkBundleAgainstBook(it.bookId, merged, db)
    issues.push(...full.issues.map((x) => `checkBundleAgainstBook: ${x}`))
  }
  const ready = materialReadiness(bundleMaterials(candidate))
  // 유료 재료(낭독)만 채우고 승인했다고 가정할 때 오늘의 책이 되는가 — 연출표 V2 쪽 번호(글 있는 삽화만)
  const sim = bundleToTodayBook({ book_id: it.bookId, status: 'approved', revision: latest?.revision ?? 1,
    elements: { ...candidate, narration: pw.map((p) => ({ page: p.page, audio: 'https://pending.invalid/narration.wav' })) } },
  { id: book.id, title: book.title, cover_image_url: book.cover_image_url, illustrations: pages })
  if (!sim) issues.push('bundleToTodayBook: 낭독·승인을 가정해도 오늘의 책이 되지 않는다')
  results.push({ bookId: it.bookId, title: it.title, status: issues.length ? 'fail' : 'pass', issues,
    ...(midBlank ? { needs_v2_numbering: true } : {}),
    missing_without_paid: ready.missing.filter((k) => k !== 'narration'), remaining_paid: ['narration', 'question_prompt_audio'] })
}
const pass = results.filter((r) => r.status === 'pass').length
const out = { slice: 's3', checked_at: new Date().toISOString(), pass, fail: results.filter((r) => r.status === 'fail').length, skipped: results.filter((r) => r.status === 'skipped').length, results }
fs.writeFileSync(path.join(here, 's3.validate.json'), JSON.stringify(out, null, 1) + '\n')
console.log(`s3 검증: 통과 ${out.pass} · 실패 ${out.fail} · 건너뜀 ${out.skipped}`)
for (const r of results.filter((x) => x.status === 'fail')) console.log(`✗ ${r.title}: ${(r as { issues: string[] }).issues.join(' / ')}`)
