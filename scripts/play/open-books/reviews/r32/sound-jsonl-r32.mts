// scripts/play/open-books/reviews/r32/sound-jsonl-r32.mts
// 32차 ④ (12-27 23:05 조율 4) — 소리를 다시 열 때 바로 보낼 배치 JSONL 을 마지막 글 기준으로 다시 맞춘다. 보내지 않는다 · DB 쓰기 0 · 대기열 쓰기 0.
//   ① 코스 소리: r29/jsonl-ready 1754줄을 main 대기열(queue.json)의 같은 id 항목 글과 대조 — 글이 다르거나 항목이 없으면 셈(그대로 옮김).
//   ② 섬 4~6 유닛 이야기 낭독(clear · 목소리 하나): r30/isl{N}/directions.json 의 문장을 DB 쪽 글(library_books.illustrations.alt)로 맞춘 뒤
//      cli.mjs buildScope(build-unit-fit 과 같은 인자)로 조각을 만들고 조각 하나 = 배치 한 줄(batch-clip 의 「클립 하나 = 요청 하나」).
//      쪽 글이 바뀐 쪽만 문장을 다시 나눈다(id pNNsK · speaker narrator · kind statement) — 나머지 문장(말투·인물)은 그대로.
//   출력 --out <dir>: part-NN.jsonl(200줄씩) · index.json(줄 수 · 초 · 어림값) · directions-isl{N}.json(맞춘 연출).
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --tsconfig tsconfig.json ../../scripts/play/open-books/reviews/r32/sound-jsonl-r32.mts --out <dir>
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const MAIN_Q = 'D:/workspace/projects/vocaflow/main/scripts/kids/voice/queue'
const { loadConfig } = await import(`file:///${MAIN_Q}/config.mjs`)
const { buildScope } = await import(`file:///${MAIN_Q}/cli.mjs`)
const { batchEstimate } = await import(`file:///${MAIN_Q}/batch.mjs`)
const { readJsonFile } = await import(`file:///${MAIN_Q}/queue.mjs`)
const args = process.argv.slice(2)
const out = args[args.indexOf('--out') + 1]
if (args.indexOf('--out') < 0 || !out) throw new Error('--out <dir>')
const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const sentences = (s: string) => s.match(/[^.!?]+[.!?]+["')]*|[^.!?]+$/g)?.map((x) => x.trim()).filter(Boolean) ?? []
const norm = (s: string) => s.trim().replace(/\s+/g, ' ')

type Line = { key: string; request: { contents: { parts: { text: string; speechMetadata?: { style?: string } }[] }[]; generationConfig: { speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: string } } } } } }
type Sent = { id: string; page: number; text: string; say_text: string; kind: string; speaker: string; style?: string }
type Dir = { book_id: string; title: string; sentences: Sent[]; [k: string]: unknown }
const { cfg, cast } = loadConfig()

// ① 코스 소리
const r29 = path.join(here, '..', 'r29', 'jsonl-ready')
const course: Line[] = fs.readdirSync(r29).filter((f) => /^part-\d+\.jsonl$/.test(f)).sort().flatMap((f) => fs.readFileSync(path.join(r29, f), 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Line))
const q = readJsonFile(path.join(MAIN_Q, 'queue.json'), { items: [] }) as { items: { id: string; state: string; segments: { id: string; text: string }[] }[] }
const qById = new Map(q.items.map((i) => [i.id, i]))
const courseCheck = { lines: course.length, same: 0, text_differs: [] as string[], no_item: [] as string[], states: {} as Record<string, number> }
for (const l of course) {
  const it = qById.get(l.key)
  if (!it) { courseCheck.no_item.push(l.key); continue }
  courseCheck.states[it.state] = (courseCheck.states[it.state] ?? 0) + 1
  const want = norm(it.segments.map((s) => s.text).join(' '))
  const have = norm(l.request.contents[0].parts.map((p) => p.text).join(' ').replace(new RegExp(`\\s*${cfg.pause_mark.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'g'), ''))
  if (want === have) courseCheck.same++; else courseCheck.text_differs.push(l.key)
}

// ② 섬 4~6 낭독
const { data: books, error } = await db.from('library_books').select('id,source_id,illustrations').eq('source', 'manual').or('source_id.like.own-unitfit4-%,source_id.like.own-unitfit5-%,source_id.like.own-unitfit6-%').neq('status', 'archived')
if (error) throw new Error(error.message)
const pagesOf = new Map((books ?? []).map((b: { id: string; illustrations: { idx?: number; alt?: string }[] }) => [b.id, b.illustrations.slice().sort((x, y) => (x.idx ?? 0) - (y.idx ?? 0)).map((i) => norm(i.alt ?? ''))]))
const ledger = readJsonFile(path.join(MAIN_Q, 'ledger.json'), { clips: {} })
const narr: Line[] = []
const narrCheck: Record<number, { books: number; pages_rebuilt: number; sentences: number; requests: number; seconds: number }> = {}
fs.mkdirSync(out, { recursive: true })
for (const isl of [4, 5, 6]) {
  const dj = JSON.parse(fs.readFileSync(path.join(here, '..', 'r30', `isl${isl}`, 'directions.json'), 'utf8')) as { source: string; directions: Dir[] }
  let rebuilt = 0
  const dirs = dj.directions.map((d) => {
    const pages = pagesOf.get(d.book_id)
    if (!pages) throw new Error(`DB 에 책 없음 ${d.book_id}`)
    const byPage = new Map<number, Sent[]>()
    for (const s of d.sentences) byPage.set(s.page, [...(byPage.get(s.page) ?? []), s])
    const next: Sent[] = []
    pages.forEach((text, i) => {
      const n = i + 1
      const old = byPage.get(n) ?? []
      if (norm(old.map((s) => s.text).join(' ')) === text) { next.push(...old); return }
      rebuilt++
      sentences(text).forEach((t, k) => {
        const same = old.find((s) => norm(s.text) === t)
        next.push(same ? { ...same, id: `p${String(n).padStart(2, '0')}s${k + 1}` } : { id: `p${String(n).padStart(2, '0')}s${k + 1}`, page: n, text: t, say_text: t, kind: /\?$/.test(t) ? 'wh' : /!$/.test(t) ? 'exclaim' : 'statement', speaker: 'narrator' })
      })
    })
    return { ...d, sentences: next }
  })
  fs.writeFileSync(path.join(out, `directions-isl${isl}.json`), JSON.stringify({ source: `${dj.source} · 32차 DB 쪽 글로 맞춤`, directions: dirs }, null, 1) + '\n')
  const scope = buildScope({ cfg: { ...cfg, sentences_per_request_max: 4 }, cast, ledger, guideLines: { clips: [] }, index: {}, directions: dirs, sets: ['clear'], include: { narration: true, number: false, guide: false, check: false } })
  let segs = 0
  let secs = 0
  for (const r of scope.requests as { id: string; voices?: string[]; voice?: string; seconds?: number; segments: { id: string; text: string; style?: string; voice?: string }[] }[]) {
    const per = (r.seconds ?? 0) / Math.max(1, r.segments.length)
    for (const s of r.segments) {
      const voice = s.voice ?? r.voices?.[0] ?? r.voice
      if (!voice) throw new Error(`목소리 없음 ${r.id}`)
      narr.push({ key: s.id, request: { contents: [{ role: 'user', parts: [{ text: s.text, speechMetadata: { style: s.style } }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } } as unknown as Line['request'] } as Line)
      segs++; secs += per
    }
  }
  narrCheck[isl] = { books: dirs.length, pages_rebuilt: rebuilt, sentences: dirs.reduce((a, d) => a + d.sentences.length, 0), requests: scope.requests.length, seconds: Math.round(secs) }
}
const dupKeys = narr.length - new Set(narr.map((l) => l.key)).size
// 코스 줄은 r29/jsonl-ready 그대로(대조만 · 옮겨 쓰지 않음) — 여기에는 낭독 줄만 narr-NN.jsonl 로 쓴다.
const all = [...course, ...narr]
const parts: { file: string; lines: number }[] = [...fs.readdirSync(r29).filter((f) => /^part-\d+\.jsonl$/.test(f)).sort().map((f) => ({ file: `../../r29/jsonl-ready/${f}`, lines: fs.readFileSync(path.join(r29, f), 'utf8').trim().split('\n').length }))]
for (let i = 0; i * 200 < narr.length; i++) {
  const g = narr.slice(i * 200, i * 200 + 200)
  const file = `narr-${String(i + 1).padStart(2, '0')}.jsonl`
  fs.writeFileSync(path.join(out, file), g.map((l) => JSON.stringify(l)).join('\n') + '\n')
  parts.push({ file, lines: g.length })
}
const r29idx = JSON.parse(fs.readFileSync(path.join(r29, 'index.json'), 'utf8')) as { parts: { seconds: number }[] }
const courseSeconds = r29idx.parts.reduce((a, p) => a + p.seconds, 0)
const narrSeconds = Object.values(narrCheck).reduce((a, x) => a + x.seconds, 0)
const est = batchEstimate([{ seconds: courseSeconds + narrSeconds, segments: [] }], cfg)
const index = { made: '2026-12-27 32차(23:05 조율 4) · 보내지 않음', model: cfg.model ?? null, lines: all.length, course: { lines: course.length, seconds: courseSeconds, ...courseCheck, text_differs: courseCheck.text_differs.length, no_item: courseCheck.no_item.length, text_differs_keys: courseCheck.text_differs.slice(0, 50), no_item_keys: courseCheck.no_item.slice(0, 50) }, story_narration: { lines: narr.length, dup_keys: dupKeys, by_island: narrCheck }, estimate: { seconds: est.seconds, dollars_batch: est.dollars_batch, dollars_interactive: est.dollars_interactive }, parts }
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index, null, 1) + '\n')
console.log(JSON.stringify({ lines: all.length, course: { lines: course.length, same: courseCheck.same, text_differs: courseCheck.text_differs.length, no_item: courseCheck.no_item.length, states: courseCheck.states }, narr: { lines: narr.length, dupKeys, narrCheck }, estimate: index.estimate, parts: parts.length }))
