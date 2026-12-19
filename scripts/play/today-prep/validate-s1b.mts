// scripts/play/today-prep/validate-s1b.mts
//
// **오늘의 책 무료 재료(슬라이스 s1b) 기계 검증 — 읽기 전용.**
// 입력 scripts/play/today-prep/20261219/s1b.json 의 항목마다
//  1) 개발 DB 의 최신 원문 꾸러미(revision·elements_sha256)와 삽화가 준비 시점과 같은지(낡음 검사)
//  2) page_words 가 글 있는 쪽(낭독 순번, 1부터) 원문·낱말 규칙(publish.mjs pageWords)과 같은지
//  3) 질문 근거(evidence)가 정답 쪽 글에 그대로 있고 오답 쪽 글에는 없는지, 쪽 번호·정답 위치
//  4) 기존 검사 함수 checkBookMaterials(형식) · materialReadiness(오늘의 책·중심 재료)
//  5) 앞으로 붙을 유료 재료(낭독·질문 소리)를 가짜 주소로 채워 bundleToTodayBook 이 실제로 오늘의 책을 만드는지
//     (draftDirection 연출표 = 글 없는 삽화를 뺀 쪽 번호, 섬 1~2 의 clear 벌 조건 포함)
// 를 본다. 가짜 소리는 검증 메모리 안에서만 쓰고 어디에도 저장하지 않는다. DB 쓰기·유료 호출 없음.
//
// 실행(apps/web 에서):
//   pnpm exec tsx --tsconfig tsconfig.json ../../scripts/play/today-prep/validate-s1b.mts [--out ../../scripts/play/today-prep/20261219/s1b.validate.json]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'
import { checkBookMaterials, type PlayBookBundleElements } from '../../../apps/web/src/lib/play-factory/book-bundle'
import { materialReadiness, type BookQuestion } from '../../../apps/web/src/lib/play-content/motto'
import { bundleMaterials } from '../../../apps/web/src/lib/play-factory/book-bundle'
import { bundleToTodayBook } from '../../../apps/web/src/lib/play-content/today-book-shelf'
import { draftDirection, NARRATION_SCHEMA } from '../../../apps/web/src/lib/play-content/narration'
// 낱말 규칙 정본 = 낭독 저장(publish.mjs)의 pageWords — 둥근 ’ 축약형을 한 낱말로(2026-12-19 고침)
import { pageWords } from '../../kids/voice/queue/publish.mjs'

const SLICE = 's1b'
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
for (const line of fs.readFileSync(path.join(repo, 'apps/web/.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const args = process.argv.slice(2)
const arg = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const IN = path.resolve(arg('in') ?? path.join(repo, `scripts/play/today-prep/20261219/${SLICE}.json`))
const OUT = arg('out') ? path.resolve(arg('out')!) : null
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })

interface Q { text: string; pages: number[]; answerPage: number; evidence: string; choiceAlts: Record<string, string> }
interface Item {
  bookId: string; title: string; stage: number; bundle_id: string | null; bundle_revision: number | null; bundle_sha: string | null
  page_words?: { page: number; text: string; words: string[] }[]
  questions?: Q[]
  guardian?: { talkKo?: string; missionKo?: string }
  retell?: { page: number; image: string; imageAlt: string; keywords: string[] }[]
  patterns?: { frame: string; slot: string[] }[]
  allowed_sentences?: string[]
  skipped_reason?: string
}
type Ill = { url?: string; alt?: string; idx?: number }

const clean = (t: string) => t.trim().replace(/\s+/g, ' ')
const FAKE = (k: string) => ({ url: `https://example.invalid/${k}.wav`, sha256: '0'.repeat(64), seconds: 1 })

const file = JSON.parse(fs.readFileSync(IN, 'utf8')) as { slice: string; items: Item[] }
const results: { bookId: string; title: string; passed: boolean; skipped?: string; issues: string[]; warnings: string[] }[] = []
for (const it of file.items) {
  if (it.skipped_reason) { results.push({ bookId: it.bookId, title: it.title, passed: false, skipped: it.skipped_reason, issues: [], warnings: [] }); continue }
  const issues: string[] = []
  const warnings: string[] = []
  const { data: book, error } = await db.from('library_books').select('id,title,illustrations').eq('id', it.bookId).single()
  if (error || !book) { results.push({ bookId: it.bookId, title: it.title, passed: false, issues: ['책을 찾지 못함'], warnings }); continue }
  const { data: rows } = await db.from('play_book_bundles').select('id,revision,status,elements,elements_sha256').eq('book_id', it.bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  const latest = rows?.[0] as { id: string; revision: number; status: string; elements: PlayBookBundleElements; elements_sha256: string } | undefined
  if (!latest) issues.push('꾸러미 없음')
  else if (latest.revision !== it.bundle_revision || latest.elements_sha256 !== it.bundle_sha) warnings.push(`꾸러미 바뀜: 준비 r${it.bundle_revision} → 현재 r${latest.revision}(${latest.status})`)
  if (latest?.elements?.motto_questions) warnings.push('현재 꾸러미에 이미 질문이 있음 — 덮어쓰지 말 것')

  const ills = [...((book.illustrations ?? []) as Ill[])].sort((a, b) => (a.idx ?? 0) - (b.idx ?? 0))
  const textPages = ills.filter((i) => (i.alt ?? '').trim()).map((i, k) => ({ page: k + 1, url: i.url ?? '', text: clean(i.alt ?? '') }))
  const N = textPages.length
  const at = (p: number) => textPages[p - 1]

  // 2) page_words
  const pw = it.page_words ?? []
  if (pw.length !== N) issues.push(`page_words ${pw.length}쪽 ≠ 글 있는 쪽 ${N}`)
  pw.forEach((p, i) => {
    const src = at(p.page)
    if (p.page !== i + 1 || !src) issues.push(`page_words ${i + 1}: 쪽 번호 ${p.page}`)
    else {
      if (p.text !== src.text) issues.push(`page_words ${p.page}: 원문과 다름`)
      if (JSON.stringify(p.words) !== JSON.stringify(pageWords(src.text))) issues.push(`page_words ${p.page}: 낱말 목록이 규칙과 다름`)
    }
  })

  // 3) 질문
  const qs = it.questions ?? []
  if (qs.length !== 3) issues.push(`질문 ${qs.length}개(3개 필요)`)
  const answers = new Set<number>()
  qs.forEach((q, i) => {
    const tag = `질문 ${i + 1}`
    if (!/^[A-Z].{3,78}\?$/.test(q.text ?? '')) issues.push(`${tag}: 영어 한 문장(대문자 시작·물음표·80자 이내)`)
    if (/[^\x20-\x7E’]/.test(q.text ?? '')) issues.push(`${tag}: 영어 아닌 글자`)
    const ps = Array.isArray(q.pages) ? q.pages : []
    if (ps.length < 2 || ps.length > 4 || new Set(ps).size !== ps.length || ps.some((p) => !at(p))) issues.push(`${tag}: 서로 다른 쪽 2~4개(1..${N})`)
    if (!ps.includes(q.answerPage)) issues.push(`${tag}: 정답 쪽이 선택지에 없음`)
    answers.add(q.answerPage)
    const ans = at(q.answerPage)
    if (!q.evidence?.trim() || !ans?.text.includes(q.evidence)) issues.push(`${tag}: 근거 "${q.evidence}" 가 정답 쪽 글에 없음`)
    for (const p of ps) if (p !== q.answerPage && at(p)?.text.toLowerCase().includes((q.evidence ?? '').toLowerCase())) issues.push(`${tag}: 근거가 오답 ${p}쪽 글에도 있음`)
    for (const p of ps) {
      const alt = q.choiceAlts?.[String(p)]
      if (!alt?.trim() || alt.length > 80) issues.push(`${tag}: ${p}쪽 그림 대체 글(1~80자)`)
    }
    if (new Set(ps.map((p) => at(p)?.url)).size !== ps.length) issues.push(`${tag}: 같은 그림이 두 번`)
  })
  if (qs.length === 3 && answers.size < 3) warnings.push('세 질문의 정답 쪽이 겹침')
  if (qs.length === 3 && qs.every((q) => q.pages[0] === q.answerPage)) warnings.push('정답이 모두 첫 자리')

  // 다시 말하기 그림·낱말이 원서 쪽과 맞는지
  for (const [i, r] of (it.retell ?? []).entries()) {
    const src = at(r.page)
    if (!src || r.image !== src.url) issues.push(`다시 말하기 ${i + 1}: 그림이 ${r.page}쪽 삽화가 아님`)
    else for (const k of r.keywords ?? []) if (!src.text.toLowerCase().includes(k.toLowerCase())) issues.push(`다시 말하기 ${i + 1}: "${k}" 가 ${r.page}쪽 글에 없음`)
  }
  if (it.retell && it.retell.some((r, i) => i > 0 && r.page <= it.retell![i - 1].page)) warnings.push('다시 말하기 쪽 순서')

  // 4) 기존 검사 함수 — 질문 소리는 아직 없으므로 가짜 경로로 형식만 본다
  const motto: BookQuestion[] = qs.map((q, i) => ({
    prompt: q.text, promptAudio: `/kids/media/voice-g1/book-questions/${it.bookId}-q${i + 1}.wav`, answer: at(q.answerPage)?.url ?? '',
    choices: q.pages.map((p) => ({ image: at(p)?.url ?? '', imageAlt: q.choiceAlts?.[String(p)] ?? '' })),
  }))
  const level = Math.max(1, Math.min(6, Number(it.stage) + 1))
  const free: Partial<PlayBookBundleElements> = { level, page_words: pw, motto_questions: motto, guardian: it.guardian, retell: it.retell?.map(({ image, imageAlt, keywords }) => ({ image, imageAlt, keywords })), patterns: it.patterns, allowed_sentences: it.allowed_sentences }
  for (const x of checkBookMaterials(free, N)) issues.push(`checkBookMaterials: ${x}`)
  if (latest?.elements?.level !== undefined && latest.elements.level !== level) warnings.push(`꾸러미 level ${latest.elements.level} ≠ 단계+1 ${level}`)

  // 5) 유료 재료를 가짜로 채운 모의 꾸러미 → 오늘의 책이 되는가
  const dir = draftDirection({ id: it.bookId, title: book.title, pages: textPages.map((p) => p.text), island: level })
  let sentences = dir.sentences.map((s) => ({ id: s.id, page: s.page, text: s.text, speaker: s.speaker ?? 'narrator', clear: FAKE(s.id + 'c'), story: FAKE(s.id + 's') }))
  // 초안 연출표의 문장 나눔을 다시 이으면 쪽 글과 달라지는 쪽(주소·소수점 등)은 낭독 연결 때 연출표를 손봐야 한다 — 경고로 남기고,
  // 재료 자체의 검증은 그 쪽을 한 문장으로 본 연출표로 이어 간다.
  const off = pw.filter((p) => clean(sentences.filter((s) => s.page === p.page).map((s) => s.text).join(' ')) !== clean(p.text)).map((p) => p.page)
  const mute = pw.filter((p) => !/[a-z0-9]/i.test(p.text)).map((p) => p.page)
  if (mute.length) warnings.push(`차단 위험: 글자 없는 쪽 ${mute.join(',')}(낭독 문장이 생기지 않는다 — 원서 쪽 글 정리 필요)`)
  if (off.length) {
    warnings.push(`연출표 초안 문장 이음이 쪽 글과 다른 쪽 ${off.join(',')} — 낭독 연결 때 연출표 수정 필요`)
    sentences = [...sentences.filter((s) => !off.includes(s.page)), ...off.map((pg) => ({ id: `p${String(pg).padStart(2, '0')}s1`, page: pg, text: at(pg)!.text, speaker: 'narrator', clear: FAKE(`p${pg}c`), story: FAKE(`p${pg}s`) }))].sort((a, b) => a.page - b.page)
  }
  const sim = { ...(latest?.elements ?? {}), ...free, narration: pw.map((p) => ({ page: p.page, audio: FAKE(`p${p.page}`).url })), narration_v2: { schema: NARRATION_SCHEMA, direction: dir, sentences } }
  const ready = materialReadiness(bundleMaterials(sim as Partial<PlayBookBundleElements>))
  if (!ready.today) issues.push(`materialReadiness.today 거짓: ${ready.missing.join(',')}`)
  if (!ready.central) warnings.push(`중심 재료 빠짐: ${ready.missing.join(',')}`)
  const tb = bundleToTodayBook({ book_id: it.bookId, revision: (latest?.revision ?? 0) + 1, status: 'approved', elements: sim as never }, { id: book.id, title: book.title, illustrations: ills })
  if (!tb) issues.push('모의 승인 꾸러미가 오늘의 책이 되지 않음(bundleToTodayBook null)')
  else {
    if (tb.pages.length !== N) issues.push(`오늘의 책 쪽 수 ${tb.pages.length} ≠ ${N}`)
    tb.pages.forEach((p, i) => { if (p.image !== textPages[i].url) issues.push(`오늘의 책 ${i + 1}쪽 그림이 글과 어긋남`) })
  }
  results.push({ bookId: it.bookId, title: it.title, passed: issues.length === 0, issues, warnings })
}

const pass = results.filter((r) => r.passed).length
const skipped = results.filter((r) => r.skipped).length
for (const r of results.filter((x) => !x.passed && !x.skipped)) console.log(`FAIL ${r.bookId.slice(0, 8)} ${r.title}: ${r.issues.join(' | ')}`)
for (const r of results.filter((x) => x.warnings.length)) console.log(`WARN ${r.bookId.slice(0, 8)} ${r.title}: ${r.warnings.join(' | ')}`)
console.log(`${SLICE}: 항목 ${results.length} · 통과 ${pass} · 실패 ${results.length - pass - skipped} · 건너뜀 ${skipped}`)
if (OUT) fs.writeFileSync(OUT, JSON.stringify({ slice: SLICE, input: path.relative(repo, IN).replace(/\\/g, '/'), checked_at: new Date().toISOString(), pass, fail: results.length - pass - skipped, skipped, results }, null, 1) + '\n')
process.exitCode = results.some((r) => !r.passed && !r.skipped) ? 1 : 0
