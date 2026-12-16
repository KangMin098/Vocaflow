// scripts/play/ladder/word-curve.mjs
//
// 차례 4 W1 낱말 곡선(읽기 전용). 본문(illustrations[].alt)이 있는 그림책 전체를
// 책 사다리(lib/play-factory/book-ladder.ts) 탐욕 순서로 세워 누적 낱말·책별 새 낱말 분포·
// 3권 이상 낱말 비율·사전/kid_safe/dictionary_kid_core 덮음을 출력한다. DB 에 쓰지 않는다.
// 원형 묶기(--lemma 기본 함께 출력): book-ladder.ts lemmatize — 불규칙 표 + -s/-es/-ies/-ed/-ing 를 걷은 꼴이
// 사전(shared_dictionary) 또는 본문 낱말에 있을 때만 묶는다(run/runs/ran → run).
// 다리 판정 보정용으로 책별 「문맥 노출 낱말」 = 새 낱말 − 미리 만나기 8 의 분포와 본문 대비 비율도 낸다.
// S4(범위 재설계 §4.1·§7): 열린 바다 사다리 — StoryWeaver 2~3단계 책(curation_metadata.storyweaver.level)만 원형으로 묶어
// 한 사다리로 세운다. StoryWeaver 가 아닌 책은 카탈로그의 원천 수준(ASB·Let's Read reading_level)을 open-sea-stage.ts 로 단계에 옮긴다(아는 낱말 = dictionary_kid_core). 다리 없이 이어지는 권수(문맥 낱말 ≤ 본문 5% · 출발값 contextMaxPct)와 책당 새 낱말.
// 실행: node --tls-max-v1.2 scripts/play/ladder/word-curve.mjs [--out <json>] [--open-sea-only]

import fs from 'node:fs'
import path from 'node:path'

import { BOOK_LADDER_DEFAULTS, buildBookLadder, lemmatize, tokenizeText } from '../../../apps/web/src/lib/play-factory/book-ladder.ts'
import { openSeaStage } from '../../../apps/web/src/lib/play-factory/open-sea-stage.ts'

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
  db.from('library_books').select('id,title,source,status,illustrations,sw_level:curation_metadata->storyweaver->>level').in('status', ['published', 'ready']).order('id'),
)
const levelRows = await pageAll(() =>
  db.from('library_seed_catalog').select('imported_book_id,source,rl:curation_meta->>reading_level,os:curation_meta->>open_sea_stage').not('imported_book_id', 'is', null).or('curation_meta->>reading_level.not.is.null,curation_meta->>open_sea_stage.not.is.null').order('id'),
)
const sourceLevel = new Map(levelRows.map((r) => [r.imported_book_id, r.rl]))
const storedStage = new Map(levelRows.filter((r) => r.os != null).map((r) => [r.imported_book_id, Number(r.os)]))
const books = []
for (const r of rows) {
  if (!Array.isArray(r.illustrations)) continue
  const text = r.illustrations.map((i) => (typeof i?.alt === 'string' ? i.alt : '')).join(' ')
  const tokens = tokenizeText(text)
  if (tokens.length === 0) continue
  books.push({ id: r.id, title: r.title, source: r.source, status: r.status, swLevel: r.sw_level == null ? null : Number(r.sw_level), stage: openSeaStage({ source: r.source, swLevel: r.sw_level == null ? null : Number(r.sw_level), sourceLevel: sourceLevel.get(r.id), storedStage: storedStage.get(r.id) }), tokens })
}

const dict = await pageAll(() => db.from('shared_dictionary').select('word,kid_safe,archived').order('word'))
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
    context: (() => {
      // 미리 만나기(8) 뒤 문맥으로만 만나는 새 낱말 — 수와 본문 낱말 대비 비율(%)
      const byId = new Map(set.map((b) => [b.id, b.tokens.length]))
      const ctx = r.steps.map((s) => Math.max(0, s.newWords.length - BOOK_LADDER_DEFAULTS.maxNewWords))
      const dens = r.steps.map((s) => (100 * Math.max(0, s.newWords.length - BOOK_LADDER_DEFAULTS.maxNewWords)) / Math.max(1, byId.get(s.id)))
      const q = (a) => ({ p50: quant(a, 0.5), p75: quant(a, 0.75), p90: quant(a, 0.9), max: Math.max(...a) })
      return { count: q(ctx), zero: ctx.filter((n) => n === 0).length, over5pct: dens.filter((d) => d > 5).length, over12: ctx.filter((n) => n > 12).length, densityPct: Object.fromEntries(Object.entries(q(dens)).map(([k, v]) => [k, Math.round(v * 10) / 10])), tokens: q(set.map((b) => b.tokens.length)) }
    })(),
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

// 원형 묶기 — 사전 낱말·본문 낱말을 원형 후보의 인정 집합으로 쓴다.
const corpus = new Set(books.flatMap((b) => b.tokens))
const isWord = (w) => dictMap.has(w) || corpus.has(w)
const lemmaCache = new Map()
const lem = (w) => { let x = lemmaCache.get(w); if (x === undefined) { x = lemmatize(w, isWord); lemmaCache.set(w, x) } return x }
const lemmaBooks = books.map((b) => ({ ...b, tokens: b.tokens.map(lem) }))
const kidCoreLemma = new Set([...kidCore].map(lem))

// 열린 바다(S4) — 2~3단계 한 사다리 + 단계별.
function openSea(stages) {
  const set = lemmaBooks.filter((b) => stages.includes(b.stage))
  if (!set.length) return { stages, books: 0 }
  const base = summarize(`sw${stages.join('+')}+kidCore`, set, kidCoreLemma)
  const r = buildBookLadder(set, { known: kidCoreLemma })
  const len = new Map(set.map((b) => [b.id, b.tokens.length]))
  const bridge = r.steps.map((s) => { const ctx = Math.max(0, s.newWords.length - BOOK_LADDER_DEFAULTS.maxNewWords); return ctx > 0 && (100 * ctx) / Math.max(1, len.get(s.id)) > 5 })
  const firstBridge = bridge.indexOf(true)
  return { ...base, bridgeFreeRun: firstBridge < 0 ? set.length : firstBridge, bridgeFreeTotal: bridge.filter((b) => !b).length, byStage: Object.fromEntries(stages.map((st) => [st, set.filter((b) => b.stage === st).length])), bySource: Object.fromEntries(Object.entries(Object.groupBy(set, (b) => b.source)).map(([k, v]) => [k, v.length])) }
}
const openSeaOut = { sw1: openSea([1]), sw2: openSea([2]), sw3: openSea([3]), sw2and3: openSea([2, 3]) }
if (process.argv.includes('--open-sea-only')) {
  console.log(JSON.stringify({ measuredAt: new Date().toISOString(), dictionaryKidCoreRows: kidCore.size, openSea: openSeaOut }, null, 2))
  process.exit(0)
}

const bySource = {}
for (const b of books) (bySource[b.source] ??= []).push(b)
const out = {
  measuredAt: new Date().toISOString(),
  dictionaryKidCoreRows: kidCore.size,
  all: summarize('all', books),
  allKnownKidCore: kidCore.size ? summarize('all+kidCore', books, kidCore) : null,
  lemma: {
    surfaceVocab: corpus.size,
    lemmaVocab: new Set(lemmaBooks.flatMap((b) => b.tokens)).size,
    all: summarize('lemma', lemmaBooks),
    allKnownKidCore: kidCore.size ? summarize('lemma+kidCore', lemmaBooks, kidCoreLemma) : null,
    sources: Object.fromEntries(Object.entries(Object.groupBy(lemmaBooks, (b) => b.source)).map(([s, set]) => [s, summarize(s, set)])),
  },
  sources: Object.fromEntries(Object.entries(bySource).map(([s, set]) => [s, summarize(s, set)])),
  openSea: openSeaOut,
}
const json = JSON.stringify(out, null, 2)
const i = process.argv.indexOf('--out')
if (i >= 0) fs.writeFileSync(process.argv[i + 1], json)
console.log(json)
