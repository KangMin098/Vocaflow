// scripts/play/own-stories/apply-hero-r31.mts
// 31차 ③ — 섬 4·5·6 유닛 이야기 90편의 주인공 이름을 heroes.json 한 곳에서 바꿔 끼운다(PLAY_CHARACTER_GROWTH_DESIGN §13.3).
//   자리 세 곳을 함께 본다: 쪽 글(library_books.illustrations[].alt) · 꾸러미 최신 revision 의 모든 글 칸(질문 prompt_ko·talk_card·try 등) ·
//   소리 목록(reviews/r30/isl{4,5,6}/narration-requests.json 의 segments 글).
//   바꾸는 것: `{hero}` 자리표와 지금 들어가 있는 이름(heroes.json tiers[t].applied · 낱말 경계)을 새 이름(name)으로.
//   계획만(쓰기 0) — 자리마다 몇 곳인지 · 다시 만들어야 할 소리 줄 수 · 계획 sha 를 찍는다.
//   --commit --confirm-sha <sha> --actor <uid> 일 때만: 책 행 illustrations 고침 + 꾸러미 새 revision(draft) + 소리 목록 파일 고침 + heroes.json applied=name. 삭제 없음.
//   --self-test: 바꿔 끼우기 함수만 확인하고 끝낸다(DB 안 읽음).
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/own-stories/apply-hero-r31.mts --out <plan.json> [--commit …]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

type Tier = { islands: number[]; who: string; name: string | null; applied: string | null; ready: boolean }
type Heroes = { about: string; tiers: Record<string, Tier> }
const here = path.dirname(fileURLToPath(import.meta.url))
const heroesPath = path.join(here, 'heroes.json')
const reviews = path.join(here, '..', 'open-books', 'reviews', 'r30')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** 글 하나에서 자리표와 앞 이름을 새 이름으로. 새 이름이 없으면 그대로(자리 수만 센다). */
export function swapHero(text: string, t: Pick<Tier, 'name' | 'applied'>): { out: string; hits: number } {
  const pats = [/\{hero\}/g, ...(t.applied ? [new RegExp(`\\b${esc(t.applied)}\\b`, 'g')] : [])]
  let hits = 0
  let out = text
  for (const p of pats) out = out.replace(p, (m) => { hits++; return t.name ?? m })
  return { out, hits }
}
const walk = (v: unknown, t: Tier, n: { hits: number }): unknown => {
  if (typeof v === 'string') { const r = swapHero(v, t); n.hits += r.hits; return r.out }
  if (Array.isArray(v)) return v.map((x) => walk(x, t, n))
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, t, n)]))
  return v
}

if (args.includes('--self-test')) {
  const a = swapHero('{hero} has a hat. I like {hero}.', { name: 'Zibi', applied: null })
  const b = swapHero('Zibi has a hat. Zibiko runs.', { name: 'Momo', applied: 'Zibi' })
  const c = swapHero('{hero} runs.', { name: null, applied: null })
  const ok = a.out === 'Zibi has a hat. I like Zibi.' && a.hits === 2 && b.out === 'Momo has a hat. Zibiko runs.' && b.hits === 1 && c.out === '{hero} runs.' && c.hits === 1
  console.log(JSON.stringify({ selfTest: ok ? 'ok' : 'FAIL', a, b, c }))
  process.exit(ok ? 0 : 1)
}

const heroes = JSON.parse(fs.readFileSync(heroesPath, 'utf8')) as Heroes
const tierOf = (island: number) => Object.entries(heroes.tiers).find(([, t]) => t.islands.includes(island))!
const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v
const sha = (v: unknown) => createHash('sha256').update(JSON.stringify(canon(v))).digest('hex')

const { data: books, error } = await db.from('library_books').select('id,title,source_id,illustrations').eq('source', 'manual').or('source_id.like.own-unitfit4-%,source_id.like.own-unitfit5-%,source_id.like.own-unitfit6-%')
if (error) throw new Error(error.message)
const plan: { books: { bookId: string; tier: string; illustrations?: unknown; bundle?: { revision: number; before_sha: string; elements: unknown } }[]; sound: { file: string; before_sha: string; data: unknown }[] } = { books: [], sound: [] }
const count = { stories: 0, text: 0, bundle: 0, soundLines: 0, soundHits: 0 } as Record<string, number>
const perTier: Record<string, { stories: number; text: number; bundle: number; soundLines: number }> = {}
for (const b of books ?? []) {
  const island = Number(b.source_id.match(/^own-unitfit(\d)-/)![1])
  const [tk, t] = tierOf(island)
  const pt = (perTier[tk] ??= { stories: 0, text: 0, bundle: 0, soundLines: 0 })
  count.stories++; pt.stories++
  const nt = { hits: 0 }
  const ills = walk(b.illustrations, { ...t, name: t.name } as Tier, nt)
  const { data: top } = await db.from('play_book_bundles').select('revision,elements,elements_sha256').eq('book_id', b.id).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  const nb = { hits: 0 }
  const el = top?.[0] ? walk(top[0].elements, t, nb) : null
  count.text += nt.hits; pt.text += nt.hits; count.bundle += nb.hits; pt.bundle += nb.hits
  const row: (typeof plan.books)[number] = { bookId: b.id, tier: tk }
  if (t.name && nt.hits) row.illustrations = ills
  if (t.name && nb.hits && top?.[0]) row.bundle = { revision: top[0].revision, before_sha: top[0].elements_sha256, elements: el }
  if (row.illustrations || row.bundle) plan.books.push(row)
}
for (const isl of [4, 5, 6]) {
  const file = path.join(reviews, `isl${isl}`, 'narration-requests.json')
  if (!fs.existsSync(file)) continue
  const raw = fs.readFileSync(file, 'utf8')
  const data = JSON.parse(raw) as { segments: [string, string][] }[]
  const [tk, t] = tierOf(isl)
  let changed = 0
  const next = data.map((r) => ({ ...r, segments: r.segments.map(([k, s]) => { const x = swapHero(s, t); count.soundHits += x.hits; if (x.hits) { changed++ } return [k, x.out] as [string, string] }) }))
  count.soundLines += changed; perTier[tk].soundLines += changed
  if (t.name && changed) plan.sound.push({ file: path.relative(path.join(here, '..', '..', '..'), file).replace(/\\/g, '/'), before_sha: createHash('sha256').update(raw).digest('hex'), data: next })
}
const planSha = sha(plan)
const summary = { heroes: Object.fromEntries(Object.entries(heroes.tiers).map(([k, t]) => [k, { name: t.name, applied: t.applied }])), count, perTier, remake_sound_lines: count.soundLines, writes: { books: plan.books.length, soundFiles: plan.sound.length }, plan_sha: planSha }
fs.writeFileSync(need('out'), JSON.stringify({ summary, plan }, null, 1) + '\n')
console.log(JSON.stringify(summary))
if (!args.includes('--commit')) process.exit(0)
if (need('confirm-sha') !== planSha) { console.error(`계획 sha 가 다르다: 지금 ${planSha}`); process.exit(2) }
const actor = need('actor')
const { savePlayBundle } = await import('../../../apps/web/src/lib/play-factory/book-shelf-server')
for (const r of plan.books) {
  if (r.illustrations) { const { error: e } = await db.from('library_books').update({ illustrations: r.illustrations }).eq('id', r.bookId); if (e) throw new Error(e.message) }
  if (r.bundle) {
    const { data: top } = await db.from('play_book_bundles').select('revision,elements_sha256').eq('book_id', r.bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1)
    if (top?.[0]?.revision !== r.bundle.revision || top[0].elements_sha256 !== r.bundle.before_sha) throw new Error(`계획 뒤 꾸러미가 바뀜 ${r.bookId}`)
    const s = await savePlayBundle(actor, r.bookId, r.bundle.revision, r.bundle.elements as never, false, db)
    if (!s.bundle) throw new Error(`저장 거절 ${r.bookId}`)
  }
}
for (const s of plan.sound) fs.writeFileSync(path.join(here, '..', '..', '..', s.file), JSON.stringify(s.data, null, 1) + '\n')
for (const t of Object.values(heroes.tiers)) if (t.name) t.applied = t.name
fs.writeFileSync(heroesPath, JSON.stringify(heroes, null, 1) + '\n')
console.log(JSON.stringify({ written: { books: plan.books.length, soundFiles: plan.sound.length }, plan_sha: planSha }))
