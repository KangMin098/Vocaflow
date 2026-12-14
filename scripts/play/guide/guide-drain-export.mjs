// scripts/play/guide/guide-drain-export.mjs
//
// **이끎 초안 드레인 ①/② — Claude Code 가 쓸 몫을 청크로 뽑는다.**
// 정본 docs/vocaflow-2.0/PLAY_GUIDE_PACK_CURATION_DESIGN.md §5 · 지시문 §2.
//
// 청크의 책 재료는 **오직** `buildGuideDraftInput`(허용 목록) 을 거쳐 만든다 — 본문·쪽별 그림 설명·
// 섬 낱말·주제·활동 유형 후보·능력 표시 후보뿐. 수업안·교사 안내 문장은 읽지도 넣지도 않는다
// (카탈로그 curation_meta 에서는 유형·표시 같은 신호 낱말만 고른다).
// 이미 elements.guide 가 있는 꾸러미는 뽑지 않는다(덮어쓰지 않는다).
// 2판: 항목마다 고리 유형 판정 초안(loopGuess: kind·signals·reason)과 그 유형의 틀, 섬 1~3 이면 섬 낱말을 싣는다.
//
// 재실행 안전: DB 는 읽기만 한다. 청크 파일은 덮어쓴다.
//
// 실행:
//   pnpm dlx tsx scripts/play/guide/guide-drain-export.mjs --size 5 [--book <uuid>] [--dir scripts/play/guide/drain]
//   → <dir>/chunk-00.json …  (에이전트가 _PROMPT.md 를 따라 chunk-00.out.json 을 쓴다)

import fs from 'node:fs'
import path from 'node:path'

import { buildGuideDraftInput, classifyLoop } from '../../../apps/web/src/lib/play-factory/guide-draft-input.ts'
import { ABILITY_TAGS, ACTIVITY_KINDS } from '../../../apps/web/src/lib/play-factory/guide-pack.ts'
import { ISLAND_WORDS, pickLoopTemplate } from '../../../apps/web/src/lib/play-factory/guide-templates.ts'

function loadEnv() {
  const f = path.resolve('apps/web/.env.local')
  if (!fs.existsSync(f)) return
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}
loadEnv()

const arg = (n) => {
  const i = process.argv.indexOf(`--${n}`)
  return i >= 0 ? process.argv[i + 1] : null
}
const SIZE = Number(arg('size') ?? 5)
const ONLY = arg('book')
const DIR = path.resolve(arg('dir') ?? 'scripts/play/guide/drain')

const { createClient } = await import('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

/** 카탈로그 신호에서 허용된 낱말만 고른다(문장은 버린다). */
function pickSignals(meta) {
  const kinds = new Set()
  const tags = new Set()
  const walk = (v) => {
    if (typeof v === 'string') {
      const s = v.trim().toLowerCase()
      if (ACTIVITY_KINDS.includes(s)) kinds.add(s)
      if (ABILITY_TAGS.includes(s)) tags.add(s)
    } else if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === 'object') Object.values(v).forEach(walk)
  }
  walk(meta?.storyweaver_teacher?.activity_kinds ?? meta?.storyweaver_teacher?.activities)
  walk(meta?.storyweaver_stem?.abilities ?? meta?.storyweaver_stem?.ability_tags)
  return { kinds: [...kinds], tags: [...tags] }
}

function topicOf(meta, title) {
  const t = meta?.storyweaver_stem?.topic ?? meta?.storyweaver_stem?.topic_ko ?? meta?.topic
  // 주제는 짧은 꼬리표만 — 자유 문장(수업안 문장이 섞일 수 있음)은 넣지 않는다.
  const s = typeof t === 'string' ? t.trim() : ''
  return s && s.length <= 40 && !/[.!?。]/.test(s) ? s : title
}

let q = db.from('play_book_bundles').select('id,book_id,revision,elements').order('book_id').limit(1000)
if (ONLY) q = q.eq('book_id', ONLY)
const { data: bundles, error } = await q
if (error) throw new Error(`play_book_bundles: ${error.message}`)
const todo = (bundles ?? []).filter((b) => !b.elements?.guide)
console.log(`꾸러미 ${bundles?.length ?? 0} · guide 없음 ${todo.length}`)

const items = []
const skipped = []
for (const b of todo) {
  const { data: book, error: e2 } = await db.from('library_books').select('id,title,illustrations,curation_metadata').eq('id', b.book_id).single()
  if (e2 || !book) { skipped.push({ bookId: b.book_id, why: e2?.message ?? 'book_missing' }); continue }
  const ills = Array.isArray(book.illustrations) ? [...book.illustrations].sort((x, y) => (x.idx ?? 0) - (y.idx ?? 0)) : []
  const island = Number(b.elements?.level)
  const { kinds, tags } = pickSignals(book.curation_metadata?.play_slate ?? book.curation_metadata)
  try {
    const input = buildGuideDraftInput({
      bookId: book.id,
      island,
      topic: topicOf(book.curation_metadata, book.title),
      pages: ills.map((x, i) => ({ page: i, text: String(x.text ?? x.alt ?? ''), alt: String(x.alt ?? '') })),
      islandWords: Array.isArray(b.elements?.words) ? b.elements.words.map(String) : [],
      activityKinds: kinds.length ? kinds : ['observe'],
      abilityTags: tags,
    })
    // 2판(C3): 고리 유형 판정이 먼저 — 세 순간은 import 가 이 고리의 틀에서 끌어낸다.
    const loopGuess = classifyLoop(input)
    const template = pickLoopTemplate(loopGuess.kind)
    const islandWords = input.island <= 3 ? ISLAND_WORDS[input.island] : null
    items.push({ bundleId: b.id, revision: b.revision, input, loopGuess, template, islandWords })
  } catch (err) {
    skipped.push({ bookId: b.book_id, why: String(err.message ?? err) })
  }
}

fs.mkdirSync(DIR, { recursive: true })
for (const f of fs.readdirSync(DIR)) if (/^chunk-\d+\.json$/.test(f)) fs.rmSync(path.join(DIR, f))
let n = 0
for (let i = 0; i < items.length; i += SIZE) {
  const file = path.join(DIR, `chunk-${String(n++).padStart(2, '0')}.json`)
  fs.writeFileSync(file, JSON.stringify({ prompt: 'scripts/play/guide/_PROMPT.md', items: items.slice(i, i + SIZE) }, null, 2))
}
console.log(`청크 ${n} · 책 ${items.length} · 건너뜀 ${skipped.length}`)
for (const s of skipped) console.log(`  건너뜀 ${s.bookId}: ${s.why}`)
