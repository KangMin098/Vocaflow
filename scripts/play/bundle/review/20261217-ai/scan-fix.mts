// scripts/play/bundle/review/20261217-ai/scan-fix.mts
//
// AI 표본 검수(20261217-ai) 후속 — 활성 500 슬레이트 책의 최신 꾸러미(책 원문 판) 전수 기계 검사 + 수정.
// 검사:
//  A. opening.word 가 opening.illustration 쪽 글에 없다(표본 2/64 반복 · checkBookBundle 은 책 전체만 본다)
//  B. 질문 정답 삽화 쪽 글이 비었다 / 선택지에 글 빈 쪽
//  C. talk_card.answer_en 이 책 사실과 다른 것 — 기계로 못 잰다. 표본 major 2권만 손으로 고친다(FIX_TALK).
// 수정: A 는 그 낱말이 처음 나오는 쪽으로 illustration 만 옮긴다. C 는 FIX_TALK. B 는 보고만.
// 저장: savePlayBundle(새 revision, submit=false — 상태 그대로 draft). 옛 revision 보존. checkBundleAgainstBook 통과만 저장.
// 실행(apps/web 에서): pnpm exec tsx --tsconfig tsconfig.json --conditions react-server ../../scripts/play/bundle/review/20261217-ai/scan-fix.mts [--commit --actor <uid>]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { checkBundleAgainstBook, savePlayBundle } from '../../../../../apps/web/src/lib/play-factory/book-shelf-server'
import { bookWordSet, type PlayBookBundleElements } from '../../../../../apps/web/src/lib/play-factory/book-bundle'

const D = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(D, '../../../../..')
for (const line of fs.readFileSync(path.join(repo, 'apps/web/.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const args = process.argv.slice(2)
const COMMIT = args.includes('--commit')
const ACTOR = args[args.indexOf('--actor') + 1]
if (COMMIT && !args.includes('--actor')) throw new Error('--commit 에는 --actor <uid>')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } }) as unknown as SupabaseClient

const FIX_TALK: Record<string, { question_ko?: string; answer_en: string }> = {
  // My Egg — 암탉은 나무가 아니라 둥지에 알을 낳는다(삽화 5). nest 는 Play 범위 밖이라 질문을 나무 장면(삽화 0)에 맞춘다
  'db1eaef8-b329-4142-baff-d385b5277043': { question_ko: '암탉이 처음에 알을 낳을까 생각한 곳은 어디였나요?', answer_en: 'I see a tree.' },
  // Aku and her ice cream — 큰 것은 사람이 아니라 자전거(삽화 5). bicycle 은 Play 범위 밖이라 상한 아이스크림 맛(삽화 10~11)으로 바꾼다
  '06886f0b-787c-42bc-a09a-58b5b04cc72f': { question_ko: '아쿠가 바꿔 받은 큰 아이스크림은 어땠나요?', answer_en: 'It is bad.' },
}

interface Book { id: string; title: string; illustrations: { alt?: string; idx?: number }[] | null; curation_metadata: { play_slate_p500?: { excluded?: unknown } } }
const books: Book[] = []
for (let from = 0; ; from += 200) {
  const { data, error } = await db.from('library_books').select('id,title,illustrations,curation_metadata').not('curation_metadata->play_slate_p500', 'is', null).range(from, from + 199)
  if (error) throw new Error(error.message)
  books.push(...(data as Book[]))
  if (data.length < 200) break
}
const active = books.filter((b) => !('excluded' in (b.curation_metadata.play_slate_p500 ?? {})))
const { data: rows, error } = await db.from('play_book_bundles').select('book_id,revision,status,elements').is('edition_id', null)
if (error) throw new Error(error.message)
const latest = new Map<string, { revision: number; status: string; elements: PlayBookBundleElements }>()
for (const r of rows as { book_id: string; revision: number; status: string; elements: PlayBookBundleElements }[]) if ((latest.get(r.book_id)?.revision ?? -1) < r.revision) latest.set(r.book_id, r)

const pagesOf = (b: Book) => [...(b.illustrations ?? [])].sort((a, c) => (a.idx ?? 0) - (c.idx ?? 0)).map((i) => (i.alt ?? '').trim())
const findings: { bookId: string; title: string; revision: number; check: string; detail: string; fixed?: boolean }[] = []
const results: { bookId: string; title: string; from: number; to?: number; passed: boolean; issues: string[]; saved: boolean }[] = []
let scanned = 0
for (const b of active) {
  const x = latest.get(b.id)
  if (!x) continue
  scanned++
  const pages = pagesOf(b)
  const e = structuredClone(x.elements)
  let changed = false
  const w = e.opening.word.trim().toLowerCase()
  if (!bookWordSet([pages[e.opening.illustration] ?? '']).has(w)) {
    const to = pages.findIndex((t) => bookWordSet([t]).has(w))
    findings.push({ bookId: b.id, title: b.title, revision: x.revision, check: 'A_opening_word_not_on_page', detail: `"${w}" 삽화 ${e.opening.illustration} → ${to}`, fixed: to >= 0 })
    if (to >= 0) { e.opening = { ...e.opening, illustration: to }; changed = true }
  }
  e.questions.forEach((q, i) => {
    const empty = q.choices.filter((c) => !(pages[c] ?? '').length)
    if (empty.length) findings.push({ bookId: b.id, title: b.title, revision: x.revision, check: q.choices[q.answer] !== undefined && !(pages[q.choices[q.answer]] ?? '').length ? 'B_answer_page_empty' : 'B_choice_page_empty', detail: `questions[${i}] 빈 쪽 ${empty.join(',')}` })
  })
  const t = FIX_TALK[b.id]
  if (t) {
    findings.push({ bookId: b.id, title: b.title, revision: x.revision, check: 'C_talk_card_fact', detail: `${e.talk_card.answer_en} → ${t.answer_en}`, fixed: true })
    e.talk_card = { question_ko: t.question_ko ?? e.talk_card.question_ko, answer_en: t.answer_en }
    changed = true
  }
  if (!changed) continue
  const c = await checkBundleAgainstBook(b.id, e, db)
  let saved = false
  let to: number | undefined
  if (c.passed && COMMIT) {
    const r = await savePlayBundle(ACTOR, b.id, x.revision, e, x.status === 'in_review', db)
    saved = !!r.bundle
    to = r.bundle?.revision
  }
  results.push({ bookId: b.id, title: b.title, from: x.revision, to, passed: c.passed, issues: c.issues, saved })
}
const count = (k: string) => findings.filter((f) => f.check === k).length
const summary = { scanned, A_opening_word_not_on_page: count('A_opening_word_not_on_page'), B_answer_page_empty: count('B_answer_page_empty'), B_choice_page_empty: count('B_choice_page_empty'), C_talk_card_fact: count('C_talk_card_fact'), fix_candidates: results.length, fix_passed: results.filter((r) => r.passed).length, saved: results.filter((r) => r.saved).length, commit: COMMIT }
fs.writeFileSync(path.join(D, COMMIT ? 'scan-fix-result.json' : 'scan-fix-dry.json'), JSON.stringify({ summary, findings, results }, null, 1) + '\n')
console.log(summary)
for (const r of results.filter((r) => !r.passed)) console.log('FAIL', r.title, r.issues)
