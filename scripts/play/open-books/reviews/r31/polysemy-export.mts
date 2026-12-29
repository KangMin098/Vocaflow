// scripts/play/open-books/reviews/r31/polysemy-export.mts
// 31차 ⑤ — 섬 3·4·5·6 낱말 표(에이전트가 정한 아이 뜻)에서 「뜻이 둘 이상인 낱말」만 뽑아 다시 볼 청크를 만든다(읽기만 · DB 쓰기 0).
//   표: phonics-island.ts TABLE · frequent-words.ts KO_TABLE(섬 3) · word-island.draft.ts TABLE/SIGHT_TABLE/FREQUENT_TABLE(섬 4) ·
//       sentence-island-words.ts 세 표(섬 5) · story-island-words.ts(섬 6). 꼴 = word:뜻[:품사표].
//   뜻 둘 이상 = shared_dictionary 의 senses 가 2개 이상이거나 meanings_ko 가 2개 이상이거나 pos_set 이 2개 이상(아카이브 뺌).
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --tsconfig tsconfig.json ../../scripts/play/open-books/reviews/r31/polysemy-export.mts --src <play-content 폴더> --out <폴더> [--chunk 60]
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const src = val('src'); const out = val('out')
if (!src || !out) throw new Error('--src <play-content> --out <폴더>')
const size = Number(val('chunk') ?? 60)
const tables: { island: number; file: string; names: string[] }[] = [
  { island: 3, file: 'phonics-island.ts', names: ['TABLE'] },
  { island: 3, file: 'frequent-words.ts', names: ['KO_TABLE'] },
  { island: 4, file: 'word-island.draft.ts', names: ['TABLE', 'SIGHT_TABLE', 'FREQUENT_TABLE'] },
  { island: 5, file: 'sentence-island-words.ts', names: ['SENTENCE_ISLAND_TABLE', 'SENTENCE_ISLAND_SIGHT_TABLE', 'SENTENCE_ISLAND_FREQUENT_TABLE'] },
  { island: 6, file: 'story-island-words.ts', names: ['STORY_ISLAND_TABLE', 'STORY_ISLAND_SIGHT_TABLE', 'STORY_ISLAND_FREQUENT_TABLE'] },
]
type Entry = { island: number; file: string; table: string; word: string; ko: string; tag: string | null }
const entries: Entry[] = []
for (const t of tables) {
  const s = fs.readFileSync(path.join(src, t.file), 'utf8')
  for (const name of t.names) {
    const m = s.match(new RegExp(`const ${name} = \`([^\`]*)\``))
    if (!m) continue
    for (const tok of m[1].split(/\s+/).filter(Boolean)) {
      const parts = tok.split(':')
      if (parts.length < 2) continue
      entries.push({ island: t.island, file: t.file, table: name, word: parts[0], ko: parts[1].replace(/_/g, ' '), tag: parts[2] ?? null })
    }
  }
}
const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const words = [...new Set(entries.map((e) => e.word.toLowerCase()))]
const dict = new Map<string, { meaning_ko: string | null; meanings_ko: unknown; senses: unknown; pos_set: string[] | null; example_en: string | null }>()
for (let i = 0; i < words.length; i += 200) {
  const { data, error } = await db.from('shared_dictionary').select('word,meaning_ko,meanings_ko,senses,pos_set,example_en').in('word', words.slice(i, i + 200)).or('archived.is.null,archived.eq.false')
  if (error) throw new Error(error.message)
  for (const r of data ?? []) if (!dict.has(r.word)) dict.set(r.word, r)
}
const len = (v: unknown) => Array.isArray(v) ? v.length : 0
const senseList = (v: unknown) => Array.isArray(v) ? v.slice(0, 6).map((x) => typeof x === 'string' ? x : JSON.stringify(x).slice(0, 220)) : []
const poly = entries.flatMap((e) => {
  const d = dict.get(e.word.toLowerCase())
  if (!d) return []
  const n = Math.max(len(d.senses), len(d.meanings_ko), (d.pos_set ?? []).length)
  if (n < 2) return []
  return [{ ...e, dict: { meaning_ko: d.meaning_ko, meanings_ko: senseList(d.meanings_ko), senses: senseList(d.senses), pos_set: d.pos_set, example_en: d.example_en } }]
})
fs.mkdirSync(out, { recursive: true })
for (let i = 0; i < poly.length; i += size) fs.writeFileSync(path.join(out, `chunk-${String(i / size + 1).padStart(2, '0')}.json`), JSON.stringify({ items: poly.slice(i, i + size) }, null, 1) + '\n')
const by = Object.fromEntries([3, 4, 5, 6].map((k) => [k, { all: entries.filter((e) => e.island === k).length, poly: poly.filter((e) => e.island === k).length }]))
console.log(JSON.stringify({ entries: entries.length, noDict: entries.filter((e) => !dict.has(e.word.toLowerCase())).length, poly: poly.length, by, chunks: Math.ceil(poly.length / size) }))
