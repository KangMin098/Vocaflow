// scripts/play/today-prep/20261219/validate-s6.mts
//
// **s6 슬라이스(선정표 보충으로 새로 들어온 20권 — scripts/play/curation/runs/20261219-fill/new-books.json) 오늘의 책 무료 재료 기계 검증
// — validate-s5.mts 를 그대로 잇고 앱의 검사 함수를 부른다(DB 읽기 + 쓰인 삽화 내려받아 내용 해시만).**
// checkBookMaterials · bundleMaterials(book-bundle.ts) · materialReadiness(motto.ts) · bundleToTodayBook(today-book-shelf.ts)
// · checkBundleAgainstBook(book-shelf-server.ts — 현재 원서 꾸러미 + 새 재료를 합친 전체 검사).
// 쪽 번호: 삽화를 idx 순으로 놓고 글(alt) 있는 것만 1부터(연출표 V2 · proposedBookQuestions 와 같다).
// 낱말 목록: scripts/kids/voice/queue/publish.mjs 의 exported pageWords 를 그대로 import 한다(낭독 저장 때 이 값을 지킨다).
// 질문 소리(promptAudio)·낭독은 유료라 아직 없다 — 형식 검사에는 자리표시 값을 넣고 결과에 「유료만 남음」으로 적는다.
// 기존 슬라이스 검수에서 반복된 결함을 기계로 막는 규칙(s5 추가):
//   질문은 「Which …」로 시작(의문사-그림 선택지 불일치 방지) · 근거가 오답 쪽 글에 없음 · choiceAlts/retell imageAlt 는 그림 설명(쪽 글 복사 금지)
//   · 문형 틀·자리 낱말·허용 문장·다시 말하기 핵심 낱말은 책 본문 낱말만 · 질문·다시 말하기 그림은 열어 본 기록 필수
//   · source_text_issue 는 쪽 범위·복원 문장 필수.
// s6 추가:
//   · 같은 그림 재사용(서로 다른 쪽인데 삽화 바이트가 같음) — 한 질문 선택지에 둘 다 금지, 한 쪽이 어느 질문의 정답이면 그 짝은 다른 질문의 오답 금지,
//     다시 말하기 3장에 둘 다 금지(Zebra k4·k5·k8·k9, Eagle's needle k3·k4 같은 책).
//   · avoid_pages(그림 속 상표·글자 등)·source_text_issue.exclude_from_reading(제목·판권 쪽 등) 쪽은 질문 선택지·다시 말하기에 쓰지 않는다.
//
// 실행(apps/web 에서):
//   pnpm exec tsx --tsconfig tsconfig.json --conditions react-server ../../scripts/play/today-prep/20261219/validate-s6.mts [--file <청크.json>] [--db]
// DB 대조(최신 꾸러미·쪽 글·삽화·선정표)는 늘 한다 — --db 는 다른 슬라이스 검증기와 같은 꼴로 받기만 한다.
// integrate-result-s6.json 이 있으면 그 연결(before_sha=슬라이스 sha → after_sha=현재 sha)만 최신으로 인정한다.
// --file 을 주면 그 파일(items 배열)만 검사하고 결과 파일을 쓰지 않는다(작성 중 자기 검사용).
// 재실행 안전: DB 읽기만. 결과는 (기본 실행일 때만) s6.validate.json 에 쓴다.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { bundleMaterials, checkBookMaterials, type PlayBookBundleElements } from '../../../../apps/web/src/lib/play-factory/book-bundle'
import { checkBundleAgainstBook } from '../../../../apps/web/src/lib/play-factory/book-shelf-server'
import { materialReadiness, type BookQuestion } from '../../../../apps/web/src/lib/play-content/motto'
import { bundleToTodayBook } from '../../../../apps/web/src/lib/play-content/today-book-shelf'
// 낱말 규칙 정본 = 낭독 저장(publish.mjs)의 pageWords — 둥근 ’ 축약형을 한 낱말로(커밋 96549657f)
import { pageWords } from '../../../kids/voice/queue/publish.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
for (const line of fs.readFileSync(path.join(repo, 'apps/web/.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } }) as unknown as SupabaseClient
const args = process.argv.slice(2)
const fi = args.indexOf('--file')
// --s7 은 같은 검증 계약을 적용하고 연결 이력과 결과를 s6와 분리한다.
const slice = args.includes('--s7') ? 's7' : 's6'
const FILE = fi >= 0 ? path.resolve(args[fi + 1]) : path.join(here, `${slice}.json`)
const words = pageWords as (t: string) => string[]

type Q = { text: string; pages: number[]; answerPage: number; evidence: string; choiceAlts: Record<string, string> }
type Item = {
  paired_choices?: boolean
  bookId: string; title: string; stage: number; level?: number | null; bundle_id: string | null; bundle_revision: number | null; bundle_sha: string | null; skipped_reason?: string
  needs_v2_numbering?: boolean; blank_illustrations?: number[]; page_images?: { page: number; idx: number; image: string }[]
  page_words?: { page: number; text: string; words: string[] }[]; questions?: Q[]; guardian?: { talkKo?: string; missionKo?: string }
  retell?: { page: number; image: string; imageAlt: string; keywords: string[] }[]; patterns?: { frame: string; slot: string[] }[]; allowed_sentences?: string[]
  source_text_issue?: { page: number; issue_ko: string; suggestion: string; exclude_from_reading?: boolean }[]
  avoid_pages?: { page: number; why_ko: string }[]
  ai_review?: { kind?: string; ai_model?: string; images_viewed?: number[]; note?: string }
}
type Ill = { url?: string; alt?: string; idx?: number }
type Book = { id: string; title: string; cover_image_url: string | null; illustrations: Ill[]; curation_metadata: { play_slate_p500?: { stage?: number; excluded?: unknown } } }
type Bundle = { id: string; book_id: string; revision: number; status: string; elements: PlayBookBundleElements; elements_sha256: string }

const doc = JSON.parse(fs.readFileSync(FILE, 'utf8')) as { slice?: string; items: Item[] }
if (fi < 0 && doc.slice !== slice) throw new Error(`${slice} 파일이 아니다`)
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

const integratedFile = path.join(here, `integrate-result-${slice}.json`)
const integrated = new Map<string, { before_sha: string; after_sha: string }>(fs.existsSync(integratedFile)
  ? (JSON.parse(fs.readFileSync(integratedFile, 'utf8')).rows as { bookId: string; written?: boolean; before_sha: string; after_sha: string }[]).filter((r) => r.written).map((r) => [r.bookId, r])
  : [])
const PENDING_AUDIO = 'pending:tts-not-generated'
const tokens = (t: string) => t.toLowerCase().replace(/[‘’ʼ]/g, "'").match(/[a-z]+/g) ?? []
const norm = (t: string) => t.replace(/[‘’ʼ]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase()
// 쓰인 삽화의 내용 해시(같은 그림을 다른 쪽에 다시 쓴 책 — URL 이 달라도 바이트가 같다)
const hashCache = new Map<string, string>()
async function imageHash(u: string): Promise<string> {
  if (!u) return ''
  const hit = hashCache.get(u)
  if (hit) return hit
  const res = await fetch(u)
  if (!res.ok) throw new Error(`삽화 내려받기 실패 ${res.status} ${u}`)
  const h = createHash('sha256').update(Buffer.from(await res.arrayBuffer())).digest('hex')
  hashCache.set(u, h)
  return h
}
const results = []
for (const it of doc.items) {
  if (it.skipped_reason) { results.push({ bookId: it.bookId, title: it.title, status: 'skipped', reason: it.skipped_reason }); continue }
  const issues: string[] = []
  const book = books.find((b) => b.id === it.bookId)
  const latest = bundles.filter((b) => b.book_id === it.bookId).sort((a, b) => b.revision - a.revision)[0]
  if (!book) { results.push({ bookId: it.bookId, title: it.title, status: 'fail', issues: ['책 없음'] }); continue }
  const slate = book.curation_metadata?.play_slate_p500
  if (!slate || 'excluded' in slate) issues.push('슬라이스: 활성 선정표 책이 아니다')
  if (slate && Number(slate.stage) !== it.stage) issues.push(`슬라이스: stage 표기 ${it.stage} ≠ 현재 ${slate.stage}`)
  // integrate.mts --slices s6 로 이 슬라이스 재료를 draft 에 연결한 뒤에는 sha 가 그 결과의 after_sha 로 바뀐다 — 그 연결만 인정한다.
  const joined = integrated.get(it.bookId)
  const shaOk = latest?.elements_sha256 === it.bundle_sha || (!!joined && joined.before_sha === it.bundle_sha && joined.after_sha === latest?.elements_sha256)
  if (!latest || latest.id !== it.bundle_id || latest.revision !== it.bundle_revision || !shaOk) issues.push('꾸러미: 최신 id·revision·sha 불일치(재내보내기 필요)')
  if (latest?.status !== 'draft') issues.push(`꾸러미: 상태 ${latest?.status}(draft 여야 한다)`)
  if (latest?.elements?.motto_questions) issues.push('꾸러미: 이미 motto_questions 가 있다(다른 작업)')
  if (it.level !== undefined && it.level !== null && it.level !== latest?.elements?.level) issues.push(`level 표기 ${it.level} ≠ 꾸러미 ${latest?.elements?.level}`)
  const sorted = [...(book.illustrations ?? [])].sort((a, b) => (a.idx ?? 0) - (b.idx ?? 0))
  const pages = sorted.filter((i) => i.alt?.trim())
  const n = pages.length
  const text = (p: number) => (pages[p - 1]?.alt ?? '').trim()
  const url = (p: number) => pages[p - 1]?.url ?? ''
  const lastText = sorted.map((i) => !!i.alt?.trim()).lastIndexOf(true)
  const midBlank = sorted.slice(0, lastText).some((i) => !i.alt?.trim())
  if (midBlank !== !!it.needs_v2_numbering) issues.push('쪽 번호: needs_v2_numbering 표시가 실제 글 없는 삽화 위치와 다르다')
  const blanks = sorted.filter((i) => !i.alt?.trim()).map((i) => i.idx)
  if (JSON.stringify(blanks) !== JSON.stringify(it.blank_illustrations ?? [])) issues.push('쪽 번호: blank_illustrations 가 현재 삽화와 다르다')
  // 쪽 글 — 원서 글 그대로 · 낭독 저장과 같은 낱말 규칙(publish.mjs pageWords)
  const pw = it.page_words ?? []
  if (pw.length !== n) issues.push(`쪽별 글: ${pw.length}쪽 ≠ 글 있는 삽화 ${n}`)
  pw.forEach((p, i) => {
    if (p.page !== i + 1 || p.text !== text(i + 1)) issues.push(`쪽별 글 ${p.page}: 원서 글·순번 불일치`)
    if (JSON.stringify(p.words) !== JSON.stringify(words(p.text))) issues.push(`쪽별 글 ${p.page}: 낱말 목록이 publish.mjs pageWords 와 다르다`)
  })
  const pi = it.page_images ?? []
  if (pi.length !== n || pi.some((x, i) => x.page !== i + 1 || x.image !== url(i + 1) || x.idx !== pages[i]?.idx)) issues.push('page_images: 쪽→삽화(idx·URL) 대응이 현재 삽화와 다르다')
  const inBook = new Set(pages.flatMap((p) => tokens(p.alt ?? '')))
  const viewed = new Set(it.ai_review?.images_viewed ?? [])
  // 질문 — 앱 형식(BookQuestion)으로 바꿔 checkBookMaterials 에 넣는다(proposedBookQuestions 와 같은 대응)
  const qs = it.questions ?? []
  // 같은 그림으로 함께 만든 한·영 문항만 대조한다. 한국어 보기는 idx가 아니라
  // 빈 그림까지 포함한 정렬 위치이며 영어 문항의 쪽 번호는 글이 있는 그림만 센다.
  if (it.paired_choices) {
    const ko = latest?.elements.questions ?? []
    if (ko.length !== qs.length) issues.push('한영 문항 수 불일치')
    qs.forEach((q, i) => {
      const k = ko[i]
      if (!k || k.choices.length !== q.pages.length ||
        k.choices.some((pos, j) => sorted[pos]?.url !== url(q.pages[j])) ||
        sorted[k.choices[k.answer]]?.url !== url(q.answerPage)) {
        issues.push(`질문 ${i + 1}: 한국어 보기·정답이 영어 그림과 다르다`)
      }
    })
  }
  const motto: BookQuestion[] = []
  qs.forEach((q, i) => {
    const tag = `질문 ${i + 1}`
    const wc = (q.text ?? '').trim().split(/\s+/).length
    if (!/^Which [A-Za-z][A-Za-z0-9 ,'’-]{3,80}\?$/.test(q.text ?? '') || wc > 12) issues.push(`${tag}: 「Which …?」 짧은 영어 한 문장(≤12낱말)`)
    if (!Array.isArray(q.pages) || q.pages.length < 2 || q.pages.length > 4 || new Set(q.pages).size !== q.pages.length || q.pages.some((p) => !Number.isInteger(p) || p < 1 || p > n)) issues.push(`${tag}: 서로 다른 쪽 번호 2~4개(1~${n})`)
    if (!q.pages?.includes(q.answerPage)) issues.push(`${tag}: 정답 쪽이 선택지에 없다`)
    if (!q.evidence?.trim() || !text(q.answerPage).includes(q.evidence)) issues.push(`${tag}: 근거 "${q.evidence}" 가 정답 쪽 글에 없다`)
    for (const p of q.pages ?? []) {
      if (p !== q.answerPage && norm(text(p)).includes(norm(q.evidence ?? ''))) issues.push(`${tag}: 근거 "${q.evidence}" 가 오답 ${p}쪽 글에도 있다`)
      const alt = q.choiceAlts?.[String(p)]
      if (!alt?.trim() || alt.length > 80) issues.push(`${tag}: ${p}쪽 그림 설명 1~80자`)
      else if (norm(text(p)).startsWith(norm(alt))) issues.push(`${tag}: ${p}쪽 그림 설명이 쪽 글 복사다(그림에 보이는 것을 쓴다)`)
      if (!viewed.has(p)) issues.push(`${tag}: ${p}쪽 그림을 열어 본 기록이 없다`)
    }
    const extra = Object.keys(q.choiceAlts ?? {}).filter((k) => !q.pages?.includes(Number(k)))
    if (extra.length) issues.push(`${tag}: 선택지 밖 그림 설명 ${extra.join(',')}`)
    const choices = (q.pages ?? []).map((p) => ({ image: url(p), imageAlt: q.choiceAlts?.[String(p)] ?? '' }))
    if (new Set(choices.map((c) => c.image)).size !== choices.length) issues.push(`${tag}: 같은 그림이 두 번`)
    motto.push({ prompt: q.text, promptAudio: PENDING_AUDIO, answer: url(q.answerPage), choices })
  })
  if (qs.length !== 3) issues.push(`질문: ${qs.length}개(3개 필요)`)
  if (new Set(qs.map((q) => q.answerPage)).size !== qs.length) issues.push('질문: 정답 쪽 중복')
  if (new Set(qs.map((q) => q.text)).size !== qs.length) issues.push('질문: 같은 질문 반복')
  if (qs.length === 3 && qs.every((q) => q.pages[0] === q.answerPage)) issues.push('질문: 세 질문 모두 정답이 첫 자리')
  // 다시 말하기 — 그림 주소·그림 설명·핵심 낱말(책 본문 낱말)·순서
  const rt = it.retell ?? []
  if (it.retell && rt.length !== 3) issues.push('다시 말하기: 3장')
  for (const r of rt) {
    if (r.image !== url(r.page)) issues.push(`다시 말하기 ${r.page}쪽: 그림 주소 불일치`)
    if (!r.imageAlt?.trim() || r.imageAlt.length > 80) issues.push(`다시 말하기 ${r.page}쪽: 그림 설명 1~80자`)
    else if (norm(text(r.page)).startsWith(norm(r.imageAlt))) issues.push(`다시 말하기 ${r.page}쪽: 그림 설명이 쪽 글 복사다`)
    if (!viewed.has(r.page)) issues.push(`다시 말하기 ${r.page}쪽: 그림을 열어 본 기록이 없다`)
    const off = (r.keywords ?? []).filter((k) => !tokens(k).length || !tokens(k).every((w) => inBook.has(w)))
    if (!r.keywords?.length || off.length) issues.push(`다시 말하기 ${r.page}쪽: 책 본문에 없는 핵심 낱말 ${off.join(',')}`)
  }
  if (rt.some((r, i) => i > 0 && r.page <= rt[i - 1]!.page)) issues.push('다시 말하기: 쪽 순서(처음·중간·끝)')
  // s6: 쓰지 말아야 할 쪽 · 같은 그림 재사용
  const avoid = new Map<number, string>()
  for (const a of it.avoid_pages ?? []) {
    if (!Number.isInteger(a.page) || a.page < 1 || a.page > n || !a.why_ko?.trim()) issues.push(`avoid_pages: 쪽(1~${n})·why_ko 필요`)
    avoid.set(a.page, a.why_ko)
  }
  for (const s of it.source_text_issue ?? []) if (s.exclude_from_reading) avoid.set(s.page, s.issue_ko)
  qs.forEach((q, i) => { for (const p of q.pages ?? []) if (avoid.has(p)) issues.push(`질문 ${i + 1}: ${p}쪽은 쓰지 않는 쪽(${avoid.get(p)})`) })
  for (const r of rt) if (avoid.has(r.page)) issues.push(`다시 말하기 ${r.page}쪽: 쓰지 않는 쪽(${avoid.get(r.page)})`)
  const used = [...new Set([...qs.flatMap((q) => q.pages ?? []), ...rt.map((r) => r.page)])].filter((p) => Number.isInteger(p) && p >= 1 && p <= n)
  const hashOf = new Map<number, string>()
  for (const p of used) hashOf.set(p, await imageHash(url(p)))
  const twin = (a: number, b: number) => a !== b && !!hashOf.get(a) && hashOf.get(a) === hashOf.get(b)
  qs.forEach((q, i) => {
    const ps = q.pages ?? []
    for (const a of ps) for (const b of ps) if (a < b && twin(a, b)) issues.push(`질문 ${i + 1}: ${a}·${b}쪽은 같은 그림(재사용) — 한 질문에 함께 쓰지 않는다`)
    qs.forEach((o, j) => { if (j !== i) for (const p of o.pages ?? []) if (p !== o.answerPage && twin(q.answerPage, p)) issues.push(`질문 ${i + 1} 정답 ${q.answerPage}쪽과 같은 그림인 ${p}쪽이 질문 ${j + 1} 오답이다`) })
  })
  for (const a of rt) for (const b of rt) if (a.page < b.page && twin(a.page, b.page)) issues.push(`다시 말하기: ${a.page}·${b.page}쪽은 같은 그림(재사용)`)
  // 문형 틀·자리 낱말·허용 문장은 책 본문 낱말 안에서만
  for (const p of it.patterns ?? []) {
    const off = [...p.slot.flatMap(tokens), ...tokens(p.frame.replace(/___/g, ' '))].filter((w) => !inBook.has(w))
    if (off.length) issues.push(`문형 "${p.frame}": 책에 없는 낱말 ${[...new Set(off)].join(',')}`)
  }
  for (const s of it.allowed_sentences ?? []) { const off = tokens(s).filter((w) => !inBook.has(w)); if (off.length) issues.push(`허용 문장 "${s}": 책에 없는 낱말 ${off.join(',')}`) }
  if (!it.guardian?.talkKo?.trim() || !it.guardian?.missionKo?.trim()) issues.push('보호자 한 줄: talkKo·missionKo 둘 다')
  for (const s of it.source_text_issue ?? []) {
    if (!Number.isInteger(s.page) || s.page < 1 || s.page > n || !s.issue_ko?.trim() || !s.suggestion?.trim()) issues.push(`원문 결함 기록: 쪽(1~${n})·issue_ko·suggestion 필요`)
  }
  if (it.ai_review?.kind !== 'ai_review' || !it.ai_review.ai_model || !(it.ai_review.images_viewed?.length)) issues.push('판정 기록: ai_review · ai_model · images_viewed')
  const candidate: Partial<PlayBookBundleElements> = {
    page_words: it.page_words, motto_questions: motto, guardian: it.guardian,
    ...(it.retell ? { retell: rt.map(({ image, imageAlt, keywords }) => ({ image, imageAlt, keywords })) } : {}),
    ...(it.patterns ? { patterns: it.patterns } : {}), ...(it.allowed_sentences ? { allowed_sentences: it.allowed_sentences } : {}),
    level: latest?.elements?.level,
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
    ...(midBlank ? { needs_v2_numbering: true } : {}), ...(joined && latest?.elements_sha256 === joined.after_sha ? { integrated_draft_sha: joined.after_sha } : {}), ...(it.source_text_issue?.length ? { source_text_issue: it.source_text_issue.length } : {}),
    missing_without_paid: ready.missing.filter((k) => k !== 'narration'), remaining_paid: ['narration', 'question_prompt_audio'] })
}
const pass = results.filter((r) => r.status === 'pass').length
const out = { slice, checked_at: new Date().toISOString(), pass, fail: results.filter((r) => r.status === 'fail').length, skipped: results.filter((r) => r.status === 'skipped').length, results }
if (fi < 0) fs.writeFileSync(path.join(here, `${slice}.validate.json`), JSON.stringify(out, null, 1) + '\n')
console.log(`${slice} 검증${fi >= 0 ? `(${path.basename(FILE)})` : ''}: 통과 ${out.pass} · 실패 ${out.fail} · 건너뜀 ${out.skipped}`)
for (const r of results.filter((x) => x.status === 'fail')) console.log(`✗ ${r.title}: ${(r as { issues: string[] }).issues.join(' / ')}`)
if (out.fail) process.exitCode = 1
