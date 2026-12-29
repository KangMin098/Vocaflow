// scripts/play/open-books/fit-export-r36.mts
// 36차 ② (12-28 08:30 조율 2) — 섬 1(다시 그린 208쪽) · 섬 3(D1 앞 17 · D3 뒤 10) · 섬 6(D3 이 끝낸 편) 이야기의 쪽 글 + 그림 + 물음을 묶어
//   Claude 한 번 판정 청크로 낸다. 읽기만(DB 읽기 · 파일 쓰기는 --out 폴더뿐).
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/open-books/fit-export-r36.mts --out <dir>
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const out = args[args.indexOf('--out') + 1]
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const W = 'D:/workspace/projects/vocaflow/worktrees'
const ART = JSON.parse(fs.readFileSync(`${W}/Vocaflow-play-integration/docs/vocaflow-2.0/PLAY_PAGE_ART_REQUEST_ISL2-6.json`, 'utf8'))
const norm = (s: string) => s.replace(/\s+/g, ' ').trim()
const first = (...ps: string[]) => ps.find((p) => fs.existsSync(p)) ?? null

type Q = { prompt_ko: string; choices: number[]; answer: number; evidence: { quote?: string; illustration: number; basis?: string } }
type Story = { island: number; story_id: string; book_id: string | null; drawn_by: string; title?: string; question: Q | null; question_note?: string; pages: { page: number; text: string; image: string | null }[] }
const stories: Story[] = []

async function questionsOf(ids: string[]): Promise<Map<string, Q | null>> {
  const m = new Map<string, Q | null>()
  for (let i = 0; i < ids.length; i += 40) {
    const { data, error } = await db.from('play_book_bundles').select('book_id,revision,elements').in('book_id', ids.slice(i, i + 40)).is('edition_id', null).order('revision', { ascending: false })
    if (error) throw new Error(error.message)
    for (const r of data ?? []) if (!m.has(r.book_id)) {
      const e = r.elements as Record<string, any>
      m.set(r.book_id, (e.solo_read?.questions?.[0] ?? e.read_aloud?.questions?.[0] ?? e.questions?.[0] ?? null) as Q | null)
    }
  }
  return m
}

// 섬 3 · 6 — 글은 그림 요청 파일(쪽 글 그대로)
const pub = (w: string, sid: string, n: number) => `${W}/${w}/apps/web/public/kids/papercut/story/${sid}/p${n}.webp`
const D3B = `${W}/Vocaflow-play-world-b/art-src/game/story-isl3b`
const ISL6 = `${W}/Vocaflow-play-world-b/art-src/game/story-isl6`
const latestPass = (u: string): boolean => {
  const t = ['t3', 't2', 't1'].map((k) => `${ISL6}/judge/${u}.${k}.json`).find((f) => fs.existsSync(f))
  if (!t) return false
  const j = JSON.parse(fs.readFileSync(t, 'utf8'))
  return Array.isArray(j.cells) && j.cells.length > 0 && j.cells.every((c: { pass: boolean }) => c.pass)
}
const fixPending = (u: string): number[] => {
  const f = `${ISL6}/fixes.json`
  if (!fs.existsSync(f)) return []
  const j = JSON.parse(fs.readFileSync(f, 'utf8'))
  return Object.keys(j[`unit-fit6-${u}`] ?? {}).map(Number)
}
const skipped6: Record<string, string> = {}
for (const s of ART.stories.filter((x: { island: number }) => x.island === 3 || x.island === 6)) {
  const d3 = s.island === 3 && fs.existsSync(`${D3B}/${s.story_id}`)
  if (s.island === 6) {
    const u = s.unit as string
    const hasT2 = fs.existsSync(`${ISL6}/judge/${u}.t2.json`)
    if (!latestPass(u) && !(hasT2 && latestPass(u))) { skipped6[s.story_id] = fs.existsSync(`${ISL6}/judge/${u}.t1.json`) ? `D3 판정에 떨어진 쪽이 있음(고치는 중 · ${fixPending(u).join(',')})` : '아직 판정 전'; continue }
  }
  const pages = s.page_list.map((p: { page: number; text: string }) => ({ page: p.page, text: p.text,
    image: s.island === 6 ? first(`${ISL6}/${s.story_id}/p${p.page}.png`)
      : d3 ? first(`${D3B}/${s.story_id}/p${p.page}.png`, pub('Vocaflow-play-papercut', s.story_id, p.page))
      : first(pub('Vocaflow-play-papercut', s.story_id, p.page)) }))
  if (!pages.some((p: { image: string | null }) => p.image)) { if (s.island === 3) skipped6[s.story_id] = '그림 없음'; continue }
  stories.push({ island: s.island, story_id: s.story_id, book_id: s.book_id, drawn_by: s.island === 6 ? 'D3(world-b story-isl6 · 미커밋 · D3 판정 통과 편)' : d3 ? 'D3(world-b story-isl3b · p1 은 D1 공개 그림)' : 'D1(papercut 공개 그림)', title: s.title, question: null, pages })
}
const qm = await questionsOf(stories.map((s) => s.book_id!).filter(Boolean))
for (const s of stories) s.question = qm.get(s.book_id!) ?? null

// 섬 1 — 다시 그린 31편(world-b story-isl1b · pages.json 쪽 글) · 물음은 발행된 manual 책에서 쪽 글이 같은 책을 찾아 읽기만
const I1 = `${W}/Vocaflow-play-world-b/art-src/game/story-isl1b`
const P1 = JSON.parse(fs.readFileSync(`${I1}/pages.json`, 'utf8')) as Record<string, { n: number; text: string }[]>
const { data: man, error: me } = await db.from('library_books').select('id,title,illustrations').eq('source', 'manual')
if (me) throw new Error(me.message)
const sig = (ts: string[]) => ts.map(norm).join('|').toLowerCase()
const bySig = new Map((man ?? []).map((b: { id: string; title: string; illustrations: { alt?: string }[] }) => [sig((b.illustrations ?? []).map((i) => i.alt ?? '')), b]))
const i1 = Object.entries(P1)
const q1 = await questionsOf([...bySig.values()].map((b) => b.id))
for (const [slug, pages] of i1) {
  const b = bySig.get(sig(pages.map((p) => p.text)))
  stories.push({ island: 1, story_id: `unit-fit-${slug}`, book_id: b?.id ?? null, drawn_by: 'D3(world-b story-isl1b · 다시 그린 판)', title: b?.title, question: b ? q1.get(b.id) ?? null : null,
    question_note: '발행된 섬 1 코스 — 물음·정답은 바꾸지 않고 목록만', pages: pages.map((p) => ({ page: p.n, text: p.text, image: first(`${I1}/${slug}/p${p.n}.webp`, `${I1}/${slug}/p${p.n}.png`) })) })
}

fs.mkdirSync(out, { recursive: true })
const groups: Record<string, Story[]> = { i1: stories.filter((s) => s.island === 1), i3: stories.filter((s) => s.island === 3), i6: stories.filter((s) => s.island === 6) }
const index: Record<string, unknown> = { skipped: skipped6 }
for (const [k, list] of Object.entries(groups)) {
  const per = 16
  for (let i = 0; i * per < list.length; i++) {
    const f = `${k}-chunk-${i + 1}.json`
    fs.writeFileSync(path.join(out, f), JSON.stringify(list.slice(i * per, i * per + per), null, 1))
    index[f] = { stories: list.slice(i * per, i * per + per).length, pages: list.slice(i * per, i * per + per).reduce((a, s) => a + s.pages.length, 0) }
  }
  index[k] = { stories: list.length, pages: list.reduce((a, s) => a + s.pages.length, 0), images: list.reduce((a, s) => a + s.pages.filter((p) => p.image).length, 0), with_question: list.filter((s) => s.question).length, with_book: list.filter((s) => s.book_id).length }
}
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index, null, 1))
console.log(JSON.stringify(index, null, 1))
