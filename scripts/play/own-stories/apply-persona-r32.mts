// scripts/play/own-stories/apply-persona-r32.mts
// 32차 ③ (12-27 23:05 조율 3) — 섬 4~6 유닛 이야기의 주인공 됨됨이 고침을 개발 DB 에 넣는다(쪽 글 한 문장 단위).
//   입력 --fixes <json> = [{ story_id, n(쪽 · 1부터), from, to }] — 낱말·문형은 검사기(unit-fit-check-isl*)를 이미 통과한 것.
//   바꾸는 곳: library_books.illustrations[n-1].alt(from 과 똑같을 때만) · word_count ·
//     꾸러미 최신 revision 의 word_count · word_count_basis.counts · 쪽 sha(bookPagesSha)에 묶인 판정 배열마다 새 판정 한 줄을 덧붙인다
//     (앞 판정은 지우지 않는다 · 새 판정 = --judge <json> 의 Claude 한 번 · sha = 새 쪽 sha) ·
//     소리 목록 reviews/r30/isl{N}/narration-requests.json 의 그 쪽 문장 줄(문장 수가 바뀌면 같은 쪽 번호로 줄을 더한다).
//   계획만(쓰기 0) → plan sha. --commit --confirm-sha <sha> --actor <uid> 일 때만 쓴다. 삭제 없음.
//   되돌리기: 계획 파일의 before(alt · word_count · 소리 목록 원문)로 되쓰고 꾸러미는 앞 revision 을 다시 저장(savePlayBundle).
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/own-stories/apply-persona-r32.mts --fixes <f.json> --judge <j.json> --out <plan.json> [--commit …]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { bookPagesSha } from '../../../apps/web/src/lib/play-factory/open-book-sha'

type Fix = { story_id: string; n: number; from: string; to: string }
type Judge = { model: string; actor: string; kind: string; at: string; verdict: string; note?: string }
type Ill = { idx?: number; alt?: string; url?: string; [k: string]: unknown }
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.join(here, '..', '..', '..')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v
const sha = (v: unknown) => createHash('sha256').update(JSON.stringify(canon(v))).digest('hex')
const words = (s: string) => s.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length
const sentences = (s: string) => s.match(/[^.!?]+[.!?]+["')]*|[^.!?]+$/g)?.map((x) => x.trim()).filter(Boolean) ?? []

const fixes = JSON.parse(fs.readFileSync(need('fixes'), 'utf8')) as Fix[]
const judge = JSON.parse(fs.readFileSync(need('judge'), 'utf8')) as Judge
if (judge.verdict !== 'agree') throw new Error('새 판정이 agree 가 아니다 — 넣지 않는다')
const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

/** 쪽 sha 에 묶인 판정 배열마다 새 판정을 덧붙인다(앞 판정 그대로). */
function addJudges(v: unknown, oldSha: string, j: Judge & { sha: string }, n: { arrays: number }): unknown {
  if (Array.isArray(v)) {
    const isJudges = v.some((x) => x && typeof x === 'object' && (x as { sha?: string }).sha === oldSha && 'verdict' in (x as object))
    const next = v.map((x) => addJudges(x, oldSha, j, n))
    if (isJudges) { n.arrays++; next.push({ ...j }) }
    return next
  }
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, addJudges(x, oldSha, j, n)]))
  return v
}

const plan: { books: unknown[]; sound: { file: string; before_sha: string; before: unknown; data: unknown }[] } = { books: [], sound: [] }
const soundEdits: { island: number; bookId: string; n: number; to: string }[] = []
const byStory = new Map<string, Fix[]>()
for (const f of fixes) byStory.set(f.story_id, [...(byStory.get(f.story_id) ?? []), f])
for (const [storyId, fs_] of byStory) {
  const m = storyId.match(/^unit-fit(\d)-(.+)$/)
  if (!m) throw new Error(`이야기 id 꼴이 아니다 ${storyId}`)
  const island = Number(m[1])
  const { data: rows, error } = await db.from('library_books').select('id,title,source_id,word_count,illustrations').eq('source', 'manual').eq('source_id', `own-unitfit${island}-${m[2]}`)
  if (error) throw new Error(error.message)
  if (rows?.length !== 1) throw new Error(`책 행이 하나가 아니다 ${storyId}: ${rows?.length}`)
  const b = rows[0] as { id: string; title: string; word_count: number; illustrations: Ill[] }
  const ills = b.illustrations.slice().sort((x, y) => (x.idx ?? 0) - (y.idx ?? 0))
  const oldSha = bookPagesSha(ills.map((i) => ({ text: i.alt ?? '', url: i.url ?? '' })))
  const nextIlls = ills.map((i) => ({ ...i }))
  let delta = 0
  for (const f of fs_) {
    const p = nextIlls[f.n - 1]
    if (!p || (p.alt ?? '').trim() !== f.from.trim()) throw new Error(`쪽 글이 from 과 다르다 ${storyId} p${f.n}: 「${p?.alt}」`)
    p.alt = f.to
    delta += words(f.to) - words(f.from)
    soundEdits.push({ island, bookId: b.id, n: f.n, to: f.to })
  }
  const newSha = bookPagesSha(nextIlls.map((i) => ({ text: i.alt ?? '', url: i.url ?? '' })))
  const { data: top } = await db.from('play_book_bundles').select('revision,elements,elements_sha256').eq('book_id', b.id).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  if (!top?.[0]) throw new Error(`꾸러미 없음 ${storyId}`)
  const n = { arrays: 0 }
  const el = addJudges(top[0].elements, oldSha, { ...judge, sha: newSha }, n) as Record<string, unknown>
  const wc = b.word_count + delta
  if (typeof el.word_count === 'number') el.word_count = (el.word_count as number) + delta
  const basis = el.word_count_basis as { counts?: number[] } | undefined
  if (basis?.counts) el.word_count_basis = { ...basis, counts: basis.counts.map((c) => c + delta) }
  plan.books.push({ storyId, bookId: b.id, title: b.title, before: { word_count: b.word_count, illustrations: b.illustrations, pages_sha: oldSha, bundle_revision: top[0].revision, bundle_sha: top[0].elements_sha256 }, after: { word_count: wc, illustrations: nextIlls, pages_sha: newSha, judge_arrays_extended: n.arrays }, bundle: { revision: top[0].revision, before_sha: top[0].elements_sha256, elements: el } })
}
for (const isl of [...new Set(soundEdits.map((s) => s.island))]) {
  const file = path.join(here, '..', 'open-books', 'reviews', 'r30', `isl${isl}`, 'narration-requests.json')
  const raw = fs.readFileSync(file, 'utf8')
  const data = JSON.parse(raw) as { id: string; book_id: string; segments: [string, string][] }[]
  for (const e of soundEdits.filter((s) => s.island === isl)) {
    const pp = `p${String(e.n).padStart(2, '0')}s`
    const recs = data.filter((r) => r.book_id === e.bookId && r.segments.some(([k]) => k.includes(`/${pp}`)))
    if (!recs.length) throw new Error(`소리 줄 없음 ${e.bookId} p${e.n}`)
    const keyOf = (k: string) => k.match(/^(.*\/p\d\ds)(\d+)(-.*)$/)!
    const sample = keyOf(recs[0].segments.find(([k]) => k.includes(`/${pp}`))![0])
    const next = sentences(e.to).map((s, i) => [`${sample[1]}${i + 1}${sample[3]}`, s] as [string, string])
    // 그 쪽 줄을 모두 빼고, 새 줄을 첫 레코드의 그 자리에 넣는다(다른 쪽 줄은 그대로).
    let placed = false
    for (const r of recs) {
      const at = r.segments.findIndex(([k]) => k.includes(`/${pp}`))
      const kept = r.segments.filter(([k]) => !k.includes(`/${pp}`))
      if (!placed) { kept.splice(at, 0, ...next); placed = true }
      r.segments = kept
    }
  }
  plan.sound.push({ file: path.relative(repo, file).replace(/\\/g, '/'), before_sha: createHash('sha256').update(raw).digest('hex'), before: JSON.parse(raw), data })
}
const planSha = sha({ books: plan.books, sound: plan.sound.map((s) => ({ file: s.file, before_sha: s.before_sha, data: s.data })) })
const summary = { stories: plan.books.length, fixes: fixes.length, books: (plan.books as { storyId: string; after: { word_count: number; judge_arrays_extended: number } }[]).map((b) => ({ story: b.storyId, word_count: b.after.word_count, judge_arrays_extended: b.after.judge_arrays_extended })), sound_files: plan.sound.length, plan_sha: planSha }
fs.writeFileSync(need('out'), JSON.stringify({ summary, plan }, null, 1) + '\n')
console.log(JSON.stringify(summary))
if (!args.includes('--commit')) process.exit(0)
if (need('confirm-sha') !== planSha) { console.error(`계획 sha 가 다르다: 지금 ${planSha}`); process.exit(2) }
const actor = need('actor')
const { savePlayBundle } = await import('../../../apps/web/src/lib/play-factory/book-shelf-server')
for (const r of plan.books as { bookId: string; after: { word_count: number; illustrations: Ill[] }; bundle: { revision: number; before_sha: string; elements: unknown } }[]) {
  const { data: top } = await db.from('play_book_bundles').select('revision,elements_sha256').eq('book_id', r.bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  if (top?.[0]?.revision !== r.bundle.revision || top[0].elements_sha256 !== r.bundle.before_sha) throw new Error(`계획 뒤 꾸러미가 바뀜 ${r.bookId}`)
  const { error: e } = await db.from('library_books').update({ illustrations: r.after.illustrations, word_count: r.after.word_count }).eq('id', r.bookId)
  if (e) throw new Error(e.message)
  const s = await savePlayBundle(actor, r.bookId, r.bundle.revision, r.bundle.elements as never, false, db)
  if (!s.bundle) throw new Error(`저장 거절 ${r.bookId}`)
}
for (const s of plan.sound) fs.writeFileSync(path.join(repo, s.file), JSON.stringify(s.data, null, 1) + '\n')
console.log(JSON.stringify({ written: { books: plan.books.length, soundFiles: plan.sound.length }, plan_sha: planSha }))
