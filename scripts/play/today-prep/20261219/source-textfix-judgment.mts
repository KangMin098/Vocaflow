// scripts/play/today-prep/20261219/source-textfix-judgment.mts
//
// **원문 정리(source-textfix.mts · 91ece6258) 판단 필요 69건(source-textfix-plan.json judgment kind=c) 후속 — 읽기 전용 실측(2026-12-20).**
// 책마다 막는 이유(선정표·승인 꾸러미·최신 상태·sha) · 낭독 잠금(음성 붙은 쪽·유료 대기열·기존 연출표) · 오늘의 책(today_dev) 여부 ·
// 글 있는 쪽 전체(쪽 번호·삽화 idx·주소·글) · 글 없는 삽화 · 꾸러미가 가리키는 쪽/삽화 번호를 .local/source-textfix-judgment-20261220/inspect.json 에 쓴다.
// 쓰기 없음. 키를 출력하지 않는다.
// 실행(apps/web 에서):
//   pnpm exec tsx --tsconfig tsconfig.json --conditions react-server ../../scripts/play/today-prep/20261219/source-textfix-judgment.mts
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { bundleSha256 } from '../../../../apps/web/src/lib/play-factory/book-bundle-hash'
import { lockedPages, sortedIlls, textPages, type Ill } from './source-textfix-lib.mts'

const D = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(D, '../../../..')
for (const line of fs.readFileSync(path.join(repo, 'apps/web/.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const LOCAL = path.join(repo, '.local/source-textfix-judgment-20261220')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } }) as unknown as SupabaseClient
const readJson = (rel: string) => JSON.parse(fs.readFileSync(path.join(repo, rel), 'utf8'))

interface J { bookId: string; title: string; page?: number; kind: string; problem: string; why_judgment?: string; proposal?: string }
const plan = readJson('scripts/play/today-prep/20261219/source-textfix-plan.json') as { judgment: J[] }
const items = plan.judgment.filter((j) => j.kind === 'c')
const ids = [...new Set(items.map((j) => j.bookId))]
const queued = new Set<string>((readJson('scripts/kids/voice/queue/queue.json').items as { book_id?: string; state: string }[]).filter((i) => i.book_id && i.state !== 'done').map((i) => i.book_id!))
const directed = new Set<string>((readJson('apps/web/src/lib/play-content/narration-directions.json').directions as { book_id: string }[]).map((d) => d.book_id))

const { data: books, error } = await db.from('library_books').select('id,title,source,illustrations,curation_metadata').in('id', ids)
if (error) throw new Error(error.message)
const { data: bundles, error: e2 } = await db.from('play_book_bundles').select('id,book_id,edition_id,revision,status,elements,elements_sha256').in('book_id', ids)
if (e2) throw new Error(e2.message)

const rows = ids.map((id) => {
  const b = (books ?? []).find((x) => x.id === id) as { id: string; title: string; source: string; illustrations: Ill[]; curation_metadata: Record<string, any> | null } | undefined
  const bs = (bundles ?? []).filter((x) => x.book_id === id) as { id: string; edition_id: string | null; revision: number; status: string; elements: Record<string, any>; elements_sha256: string }[]
  const cur = bs.filter((x) => !x.edition_id).sort((a, c) => c.revision - a.revision)[0]
  const slate = b?.curation_metadata?.play_slate_p500
  const why: string[] = []
  if (!b) why.push('no_book')
  if (!slate || 'excluded' in slate) why.push('slate_not_active')
  if (bs.some((x) => x.status === 'approved')) why.push('approved_bundle')
  if (cur && cur.status !== 'draft') why.push(`latest_status_${cur.status}`)
  if (cur && bundleSha256(cur.elements) !== cur.elements_sha256) why.push('stored_sha_inconsistent')
  const ills = sortedIlls(b?.illustrations ?? [])
  const tp = textPages(ills)
  const locked = cur && b ? [...lockedPages(cur.elements, ills)] : []
  const e = cur?.elements ?? {}
  return {
    bookId: id, title: b?.title, source: b?.source, blockers: why,
    queued: queued.has(id), directed: directed.has(id), locked_pages: locked,
    bundle: cur ? { id: cur.id, revision: cur.revision, status: cur.status, keys: Object.keys(e), narration_v1: (e.narration ?? []).length, narration_v2: !!e.narration_v2 } : null,
    refs: cur ? {
      opening: e.opening?.illustration, questions: (e.questions ?? []).map((q: any) => ({ choices: q.choices, answer: q.answer, answerPage: q.answerPage, pages: q.pages })),
      retell: (e.retell ?? []).map((r: any) => r.image), motto: (e.motto_questions ?? []).map((q: any) => (q.choices ?? []).map((c: any) => c.image)),
      guide: e.guide ? { pictures: e.guide.question?.pictures, evidence: e.guide.question?.evidencePages, mis: e.guide.misconception?.evidencePages } : null,
      page_words: Array.isArray(e.page_words) ? e.page_words.length : null,
    } : null,
    illustrations: ills.length, text_pages: tp.length,
    pages: ills.map((x) => ({ idx: x.idx, page: tp.indexOf(x) + 1 || null, url: x.url, alt: x.alt ?? '' })),
    judgment: items.filter((j) => j.bookId === id).map(({ page, problem, why_judgment, proposal }) => ({ page, problem, why_judgment, proposal })),
  }
})
fs.mkdirSync(LOCAL, { recursive: true })
fs.writeFileSync(path.join(LOCAL, 'inspect.json'), JSON.stringify({ at: new Date().toISOString(), items: items.length, books: rows.length, rows }, null, 1) + '\n')
for (const r of rows) console.log([r.title, r.bookId.slice(0, 8), r.source, r.blockers.join('+') || 'ok', r.queued ? 'QUEUED' : '', r.directed ? 'DIRECTED' : '', r.locked_pages.length ? `locked:${r.locked_pages}` : '', `tp ${r.text_pages}/${r.illustrations}`, `pw ${r.refs?.page_words}`].filter(Boolean).join(' | '))
