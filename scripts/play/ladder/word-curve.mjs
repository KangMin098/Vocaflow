// scripts/play/ladder/word-curve.mjs
//
// 차례 4 W1 낱말 곡선(읽기 전용). 본문(illustrations[].alt)이 있는 그림책 전체를
// 책 사다리(lib/play-factory/book-ladder.ts) 탐욕 순서로 세워 누적 낱말·책별 새 낱말 분포·
// 3권 이상 낱말 비율·사전/kid_safe/dictionary_kid_core 덮음을 출력한다. DB 에 쓰지 않는다.
// 실행: node --tls-max-v1.2 scripts/play/ladder/word-curve.mjs [--out <json>]

import fs from 'node:fs'
import path from 'node:path'

import { buildBookLadder, tokenizeText } from '../../../apps/web/src/lib/play-factory/book-ladder.ts'

function loadEnv() {
  const f = path.resolve('apps/web/.env.local')
  if (!fs.existsSync(f)) return
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}

async function pageAll(q) {
  const out = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await q().range(from, from + 999)
    if (error) throw new Error(error.message)
    out.push(...data)
    if (data.length < 1000) return out
  }
}

const pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : 0)
const quant = (arr, p) => {
  const s = [...arr].sort((x, y) => x - y)
  return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))]
}

loadEnv()
const { createClient } = await import('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
})

const rows = await pageAll(() =>
  db.from('library_books').select('id,title,source,status,illustrations').in('status', ['published', 'ready']).order('id'),
)
const books = []
for (const r of rows) {
  if (!Array.isArray(r.illustrations)) continue
  const text = r.illustrations.map((i) => (typeof i?.alt === 'string' ? i.alt : '')).join(' ')
  const tokens = tokenizeText(text)
  if (tokens.length === 0) continue
  books.push({ id: r.id, title: r.title, source: r.source, status: r.status, tokens })
}

const dict = await pageAll(() => db.from('shared_dictionary').select('word,kid_safe,archived'))
const dictMap = new Map()
for (const d of dict) if (!d.archived) dictMap.set(String(d.word).toLowerCase(), d.kid_safe === true)
const kidCore = new Set((await pageAll(() => db.from('dictionary_kid_core').select('word'))).map((r) => String(r.word).toLowerCase()))

function lookup(w) {
  const cands = [w]
  if (w.endsWith('ies')) cands.push(w.slice(0, -3) + 'y')
  if (w.endsWith('es')) cands.push(w.slice(0, -2))
  if (w.endsWith('s')) cands.push(w.slice(0, -1))
  if (w.endsWith('ed')) cands.push(w.slice(0, -2), w.slice(0, -1))
  if (w.endsWith('ing')) cands.push(w.slice(0, -3), w.slice(0, -3) + 'e')
  for (const c of cands) if (dictMap.has(c)) return { inDict: true, kidSafe: dictMap.get(c), core: kidCore.has(c) || kidCore.has(w) }
  return { inDict: false, kidSafe: false, core: kidCore.has(w) }
}

function summarize(label, set, known) {
  const r = buildBookLadder(set, { known })
  const news = r.steps.map((s) => s.newWords.length)
  const vocab = r.wordBookCounts.size
  const checkpoints = [10, 25, 50, 100, 150, 200, 250, 300].filter((n) => n <= r.steps.length)
  const ge3 = [...r.wordBookCounts].filter(([, n]) => n >= 3).map(([w]) => w)
  const cov = (ws) => {
    let d = 0, k = 0, c = 0
    for (const w of ws) {
      const x = lookup(w)
      if (x.inDict) d++
      if (x.kidSafe) k++
      if (x.core) c++
    }
    return { n: ws.length, inDict: d, kidSafe: k, kidCore: c }
  }
  // 하루 상한 12: 출발 책(첫 책) 제외, 책 하나만 읽는 날의 새 낱말이 12 이하인 비율
  return {
    label,
    books: set.length,
    knownStart: known ? [...known].length : 0,
    vocab,
    curve: Object.fromEntries(checkpoints.map((n) => [n, r.steps[n - 1].cumulativeNew]).concat([[r.steps.length, r.steps.at(-1)?.cumulativeNew ?? 0]])),
    newPerBook: { min: Math.min(...news), p25: quant(news, 0.25), median: quant(news, 0.5), p75: quant(news, 0.75), p90: quant(news, 0.9), max: Math.max(...news) },
    firstBookNew: news[0],
    booksLe8: news.filter((n) => n <= 8).length,
    booksLe12: news.filter((n) => n <= 12).length,
    firstOver8At: r.steps.findIndex((s) => s.needsBridge) + 1,
    singleBookWords: r.singleBookWords.length,
    ge3Words: ge3.length,
    ge3Share: pct(ge3.length, vocab),
    ge3TokenShare: (() => {
      let all = 0, g = 0
      for (const b of set) for (const t of b.tokens) { all++; if ((r.wordBookCounts.get(t) ?? 0) >= 3) g++ }
      return pct(g, all)
    })(),
    covAll: cov([...r.wordBookCounts.keys()]),
    covGe3: cov(ge3),
  }
}

const bySource = {}
for (const b of books) (bySource[b.source] ??= []).push(b)
const out = {
  measuredAt: new Date().toISOString(),
  dictionaryKidCoreRows: kidCore.size,
  all: summarize('all', books),
  allKnownKidCore: kidCore.size ? summarize('all+kidCore', books, kidCore) : null,
  sources: Object.fromEntries(Object.entries(bySource).map(([s, set]) => [s, summarize(s, set)])),
}
const json = JSON.stringify(out, null, 2)
const i = process.argv.indexOf('--out')
if (i >= 0) fs.writeFileSync(process.argv[i + 1], json)
console.log(json)
