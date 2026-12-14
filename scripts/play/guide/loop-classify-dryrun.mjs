// scripts/play/guide/loop-classify-dryrun.mjs
//
// **고리 유형 판정 드라이런(지시 C6) — 읽기만 한다.** 은행 그림책 전체(발행·대기, 쪽 그림 있음)에
// loop-classify.ts 의 classifyBookLoop 를 돌려 유형 × 가장 낮은 섬 수를 센다.
// curation_metadata.play_loop 에 **쓰지 않는다** — 값 쓰기는 일괄 실행 승인 규칙을 따른다.
//
// 입력: 기본은 DB(service role, SELECT 만). --input <json> 을 주면 [{id,title,illustrations:[{alt,idx}]}] 파일을 읽는다
//       (Supabase MCP SELECT 결과를 저장해 넘길 때).
// 실행: pnpm dlx tsx scripts/play/guide/loop-classify-dryrun.mjs [--input rows.json] [--out result.json]
// 재실행 안전: DB 쓰기 없음. --out 파일은 덮어쓴다.

import fs from 'node:fs'
import path from 'node:path'

import { classifyBookLoop } from '../../../apps/web/src/lib/play-factory/loop-classify.ts'

const arg = (n) => {
  const i = process.argv.indexOf(`--${n}`)
  return i >= 0 ? process.argv[i + 1] : null
}

function loadEnv() {
  const f = path.resolve('apps/web/.env.local')
  if (!fs.existsSync(f)) return
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}

const SOURCES = ['storyweaver', 'book_dash', 'african_storybook', 'lets_read', 'gdl', 'bloom', 'room_to_read']

async function loadRows() {
  const input = arg('input')
  if (input) return JSON.parse(fs.readFileSync(path.resolve(input), 'utf8'))
  loadEnv()
  const { createClient } = await import('@supabase/supabase-js')
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const out = []
  for (let from = 0; ; from += 200) {
    const { data, error } = await db.from('library_books').select('id,title,illustrations')
      .or(`source.in.(${SOURCES.join(',')}),and(source.eq.gutenberg,age_band.eq.kids,is_picture_book.eq.true)`)
      .in('status', ['published', 'ready']).order('id').range(from, from + 199)
    if (error) throw new Error(error.message)
    out.push(...data)
    if (data.length < 200) break
  }
  return out
}

const rows = (await loadRows()).filter((r) => Array.isArray(r.illustrations) && r.illustrations.length > 0)
const tally = {}
const results = []
for (const r of rows) {
  const pages = [...r.illustrations].sort((a, b) => (a.idx ?? 0) - (b.idx ?? 0)).map((i) => ({ text: i.alt ?? '' }))
  const meta = classifyBookLoop({ title: r.title ?? '', pages })
  const k = `${meta.kind ?? 'none'}|${meta.lowest_island ?? '-'}`
  tally[k] = (tally[k] ?? 0) + 1
  results.push({ id: r.id, title: r.title, ...meta })
}
const usable = Object.fromEntries(['find_count', 'sort_pattern', 'compare_order'].map((k) => [k, results.filter((x) => x.kind === k).length]))
console.log(JSON.stringify({ books: rows.length, byKindIsland: tally, usableIslands1to3: usable }, null, 2))
const out = arg('out')
if (out) fs.writeFileSync(path.resolve(out), JSON.stringify(results, null, 2))
