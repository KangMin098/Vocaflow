// scripts/play/curation/kid-curate.mjs
//
// 새로 적재된 그림책(아동 원천 · ready · 2026-12-16 이후)의 Play 큐레이션 배치 — 기존 S1~S5 순수 함수를 그대로 돌린다.
//   export : 대상 책을 읽어(SELECT 만) 단계·쓰임 초안·내용 나이·고리 유형 초안·다리 판정·개발 관문을 계산하고
//            두 AI 판정자가 읽을 쪽 글 청크(judge-input.json)와 계획(plan.json)을 쓴다. DB 쓰기 없음.
//   sql    : plan.json + 두 판정 파일(--a --b)로 키 단위 SQL(apply.sql)을 만든다. 두 AI 가 같은 판정일 때만 kid_judge·age_band.
//            jsonb 는 jsonb_set 으로 키 하나만 더하고 이미 있는 키는 건드리지 않는다(where not ? key). 삭제 없음.
// 실행: pnpm dlx tsx scripts/play/curation/kid-curate.mjs export --dir <dir> [--since 2026-12-16]
//       pnpm dlx tsx scripts/play/curation/kid-curate.mjs sql --dir <dir> --a <claude.json> --b <subagent.json> --approval <id>
// 재실행 안전: export 는 아직 큐레이션 안 된 책만 고른다. SQL 은 키가 없을 때만 쓴다.

import fs from 'node:fs'
import path from 'node:path'

import { KID_JUDGE_SOURCES, suggestKidBand } from '../../../apps/web/src/lib/play-factory/kid-judge.ts'
import { classifyBookLoop } from '../../../apps/web/src/lib/play-factory/loop-classify.ts'
import { openSeaStage } from '../../../apps/web/src/lib/play-factory/open-sea-stage.ts'
import { draftContentAge, draftPlayUsage, ladderNewWords } from '../../../apps/web/src/lib/play-factory/usage-draft.ts'
import { checkBookMaterials } from '../../../apps/web/src/lib/play-factory/book-bundle.ts'

const arg = (n) => {
  const i = process.argv.indexOf(`--${n}`)
  return i >= 0 ? process.argv[i + 1] : null
}
const mode = process.argv[2]
const dir = path.resolve(arg('dir') ?? '.')

function loadEnv() {
  const f = path.resolve('apps/web/.env.local')
  if (!fs.existsSync(f)) return
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}

/** 그림 순서대로 alt 쪽 글. */
export function altPages(illustrations) {
  return [...(illustrations ?? [])].sort((x, y) => (x.idx ?? 0) - (y.idx ?? 0)).map((i) => (typeof i.alt === 'string' ? i.alt : ''))
}

/** 판정용 쪽 글 — alt 에 글이 있으면 alt, 없고 저장 본문이 있으면 본문 문단(빈 줄 기준). 둘 다 없으면 빈 alt 그대로(글 없는 책). */
export function bookPages(illustrations, chapterTexts) {
  const alt = altPages(illustrations)
  if (alt.some((t) => t.trim()) || !chapterTexts?.length) return alt
  return chapterTexts.flatMap((t) => String(t).split(/\n\s*\n/)).map((t) => t.trim()).filter(Boolean)
}

async function exportBatch() {
  loadEnv()
  const { createClient } = await import('@supabase/supabase-js')
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const since = arg('since') ?? '2026-12-16'
  // --slate <json>: 500권 선정표(book_id·stage·type·stem·stem_loop) — 표에 든 ready/published 책 전부(원천·적재일 무관).
  const slateFile = arg('slate')
  const slate = slateFile ? new Map(JSON.parse(fs.readFileSync(path.resolve(slateFile), 'utf8')).filter((x) => x.book_id && ['ready', 'published'].includes(x.book_status)).map((x) => [x.book_id, x])) : null
  const COLS = 'id,title,source,license,age_band,curation_metadata,illustrations,word_count'
  let books = []
  if (slate) {
    const ids = [...slate.keys()]
    for (let i = 0; i < ids.length; i += 100) {
      const { data, error } = await db.from('library_books').select(COLS).in('id', ids.slice(i, i + 100)).in('status', ['ready', 'published'])
      if (error) throw new Error(error.message)
      books.push(...data)
    }
  } else {
    const { data, error } = await db.from('library_books').select(COLS)
      .in('source', [...KID_JUDGE_SOURCES]).eq('status', 'ready').gte('created_at', since).order('id').limit(2000)
    if (error) throw new Error(error.message)
    books = data
  }
  // 큐레이션 완료 = play_loop 키가 있다(판정 보류도 kind:null 로 기록된다).
  const has = (b, k) => !!b.curation_metadata && k in b.curation_metadata
  const todo = books.filter((b) => (!has(b, 'play_loop') || !has(b, 'kid_judge_ai') || (slate && !has(b, 'play_slate_p500'))) && Array.isArray(b.illustrations) && b.illustrations.length)
  const ids = todo.map((b) => b.id)
  const cat = new Map()
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error: e } = await db.from('library_seed_catalog').select('id,imported_book_id,word_count,curation_meta').in('imported_book_id', ids.slice(i, i + 100))
    if (e) throw new Error(e.message)
    for (const r of data) cat.set(r.imported_book_id, r)
  }
  const kidCore = []
  for (let from = 0; ; from += 1000) {
    const { data, error: e } = await db.from('dictionary_kid_core').select('word').range(from, from + 999)
    if (e) throw new Error(e.message)
    kidCore.push(...data.map((r) => String(r.word)))
    if (data.length < 1000) break
  }
  // 옛 정적 GDL EPUB 처럼 그림 alt 가 비어 있는데 본문 낱말이 있는 책은 저장 본문(library_chapters_master → content_chunks)을 읽는다.
  const bodies = new Map()
  for (const b of todo.filter((x) => (x.word_count ?? 0) > 0 && !altPages(x.illustrations).some((t) => t.trim()))) {
    const { data: ch, error: e1 } = await db.from('library_chapters_master').select('content_hash').eq('library_book_id', b.id).order('chapter_idx')
    if (e1) throw new Error(e1.message)
    const texts = []
    for (const c of ch) {
      const { data: cc, error: e2 } = await db.from('content_chunks').select('content').eq('hash', c.content_hash).single()
      if (e2) throw new Error(e2.message)
      texts.push(cc.content)
    }
    bodies.set(b.id, texts)
  }
  const now = new Date().toISOString()
  const rows = todo.map((b) => {
    const pages = bookPages(b.illustrations, bodies.get(b.id))
    const c = cat.get(b.id) ?? null
    const cm = c?.curation_meta ?? {}
    const swRaw = b.curation_metadata?.storyweaver?.level ?? cm.storyweaver?.level ?? null
    const swLevel = swRaw == null || swRaw === '' ? null : Number(swRaw)
    // 글 없는 그림책(본문 0단어) = 0단계. 그 밖은 SW level → 원천 수준 → 저장된 open_sea_stage → 낱말 수 대체.
    const stage = b.word_count === 0 ? 0 : openSeaStage({ source: b.source, swLevel: Number.isFinite(swLevel) ? swLevel : null, sourceLevel: cm.reading_level, storedStage: cm.open_sea_stage, wordCount: b.word_count ?? c?.word_count })
    return { b, c, cm, pages, stage }
  })
  const nw = ladderNewWords(rows.map((r) => ({ id: r.b.id, group: r.stage, texts: r.pages })), kidCore)
  const plan = rows.map(({ b, c, cm, pages, stage }) => {
    const n = nw.get(b.id) ?? null
    const tokens = pages.join(' ').split(/\s+/).filter(Boolean).length
    const wordCount = c?.word_count ?? tokens
    const loop = classifyBookLoop({ title: b.title ?? '', pages: pages.map((t) => ({ text: t })) })
    const usage = draftPlayUsage({ stage, wordCount, newWords: n?.newWords ?? null, pictureOnly: false, tokens: n?.tokens ?? tokens, ccBy: /CC[ -]BY[ -][0-9.]+$/i.test(String(b.license ?? '')) }, now)
    const age = draftContentAge({ stage, wordCount, categories: cm.storyweaver?.categories ?? [] }, now)
    const gate = checkBookMaterials(loop.lowest_island ? { level: loop.lowest_island } : {}, pages.length)
    return {
      id: b.id, title: b.title, source: b.source, license: b.license, catalog_id: c?.id ?? null, age_band: b.age_band,
      stage, tokens, newWords: n?.newWords ?? null, rule: suggestKidBand({ source: b.source, title: b.title ?? '', pages }),
      play_loop: loop, play_usage: usage, content_age: age, gate,
      catalog_has: { play_usage: 'play_usage' in cm, content_age: 'content_age' in cm },
      categories: cm.storyweaver?.categories ?? [],
      needs_judge: !has(b, 'kid_judge_ai') && !b.age_band,
      slate: slate?.get(b.id) ? (({ stage: st, type, stem, stem_loop, shelf }) => ({ stage: st, type, stem, stem_loop, shelf }))(slate.get(b.id)) : null,
    }
  })
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'plan.json'), JSON.stringify(plan, null, 1))
  const judge = new Set(plan.filter((p) => p.needs_judge).map((p) => p.id))
  // STEM 맞춤 판정 입력 — 선정표 stem 표시 · 단계 1 이상(단계 0 제외) · 아직 유닛이 없는 책.
  const stemIds = new Set(plan.filter((p) => p.slate?.stem && p.slate.stage > 0).map((p) => p.id))
  fs.writeFileSync(path.join(dir, 'stem-input.json'), JSON.stringify(rows.filter(({ b }) => stemIds.has(b.id) && !has(b, 'play_stem_unit')).map(({ b, pages }) => ({ id: b.id, title: b.title, source: b.source, stage: plan.find((p) => p.id === b.id).slate.stage, stem_loop: plan.find((p) => p.id === b.id).slate.stem_loop, pages })), null, 1))
  fs.writeFileSync(path.join(dir, 'judge-input.json'), JSON.stringify(rows.filter(({ b }) => judge.has(b.id)).map(({ b, pages }) => ({ id: b.id, title: b.title, source: b.source, pages })), null, 1))
  console.log(JSON.stringify({ candidates: books.length, todo: plan.length, dir }, null, 1))
}

const q = (s) => `'${String(s).replace(/'/g, "''")}'`
const j = (o) => `${q(JSON.stringify(o))}::jsonb`

function buildSql() {
  const plan = JSON.parse(fs.readFileSync(path.join(dir, 'plan.json'), 'utf8'))
  const read = (f) => new Map(JSON.parse(fs.readFileSync(path.resolve(f), 'utf8')).map((x) => [x.id, x]))
  const A = arg('a') ? read(arg('a')) : new Map(), B = arg('b') ? read(arg('b')) : new Map()
  const approval = arg('approval') ?? 'play-curation'
  const at = new Date().toISOString()
  const out = []
  const ops = []
  const summary = { books: plan.length, agree_kids: 0, agree_other: 0, disagree_or_hold: 0, loop: {}, stage: {} }
  for (const p of plan) {
    const a = A.get(p.id), b = B.get(p.id)
    if (p.slate) ops.push({ table: 'library_books', id: p.id, key: 'play_slate_p500', value: { ...p.slate, review: 'ai_review', approval, at } })
    const agree = a && b && a.verdict === b.verdict && a.verdict !== 'hold' ? a.verdict : null
    const pl = { ...p.play_loop, review: 'ai_review', ai_model: 'rule:loop-classify', approval, drafted_at: at }
    out.push(`update library_books set curation_metadata = jsonb_set(coalesce(curation_metadata,'{}'::jsonb), '{play_loop}', ${j(pl)}, true) where id = ${q(p.id)} and not (coalesce(curation_metadata,'{}'::jsonb) ? 'play_loop');`)
    ops.push({ table: 'library_books', id: p.id, key: 'play_loop', value: pl })
    const ai = { claude: a ?? null, subagent: b ?? null, agree, review: 'ai_review', approval, at }
    out.push(`update library_books set curation_metadata = jsonb_set(coalesce(curation_metadata,'{}'::jsonb), '{kid_judge_ai}', ${j(ai)}, true) where id = ${q(p.id)} and not (coalesce(curation_metadata,'{}'::jsonb) ? 'kid_judge_ai');`)
    if (a || b) ops.push({ table: 'library_books', id: p.id, key: 'kid_judge_ai', value: ai })
    if (agree && !p.age_band) {
      const kj = { band: agree, basis: 'two_ai_agree', review: 'ai_review', approval, ai_models: [a.ai_model, b.ai_model], decided_at: at, source_file: `scripts/play/curation/runs/${path.basename(dir)}` }
      out.push(`update library_books set age_band = ${q(agree)}, curation_metadata = jsonb_set(coalesce(curation_metadata,'{}'::jsonb), '{kid_judge}', ${j(kj)}, true) where id = ${q(p.id)} and age_band is null and not (coalesce(curation_metadata,'{}'::jsonb) ? 'kid_judge');`)
      ops.push({ table: 'library_books', id: p.id, key: 'kid_judge', value: kj, age_band: agree })
      summary[agree === 'kids' ? 'agree_kids' : 'agree_other']++
    } else summary.disagree_or_hold++
    if (p.catalog_id) {
      for (const k of ['play_usage', 'content_age']) if (!p.catalog_has[k]) ops.push({ table: 'library_seed_catalog', id: p.catalog_id, key: k, value: { ...p[k], review: 'ai_review', approval } }), out.push(`update library_seed_catalog set curation_meta = jsonb_set(coalesce(curation_meta,'{}'::jsonb), '{${k}}', ${j({ ...p[k], review: 'ai_review', approval })}, true) where id = ${q(p.catalog_id)} and not (coalesce(curation_meta,'{}'::jsonb) ? '${k}');`)
    }
    const lk = p.play_loop.kind ?? 'none'
    summary.loop[lk] = (summary.loop[lk] ?? 0) + 1
    summary.stage[String(p.stage)] = (summary.stage[String(p.stage)] ?? 0) + 1
  }
  fs.writeFileSync(path.join(dir, 'apply.sql'), out.join('\n') + '\n')
  fs.writeFileSync(path.join(dir, 'apply.json'), JSON.stringify(ops))
  fs.writeFileSync(path.join(dir, 'summary.json'), JSON.stringify(summary, null, 1))
  console.log(JSON.stringify({ statements: out.length, ...summary }, null, 1))
}

// apply: apply.sql 과 같은 내용을 service role 로 쓴다(키 하나 추가 · 이미 있으면 건너뜀 · 삭제 없음).
// 행마다 방금 읽은 jsonb 에 키 하나만 더하고, 읽은 값과 같을 때만 갱신한다(낙관적 비교 — 다른 세션의 키를 덮지 않는다).
async function applyBatch() {
  loadEnv()
  const { createClient } = await import('@supabase/supabase-js')
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const stmts = JSON.parse(fs.readFileSync(path.join(dir, 'apply.json'), 'utf8'))
  const tally = { written: 0, skipped: 0, conflict: 0 }
  for (const s of stmts) {
    const col = s.table === 'library_books' ? 'curation_metadata' : 'curation_meta'
    const { data, error } = await db.from(s.table).select(`id,${col}${s.age_band ? ',age_band' : ''}`).eq('id', s.id).single()
    if (error) throw new Error(error.message)
    const cur = data[col] && typeof data[col] === 'object' ? data[col] : {}
    if (s.key in cur || (s.age_band && data.age_band)) { tally.skipped++; continue }
    const patch = { [col]: { ...cur, [s.key]: s.value }, ...(s.age_band ? { age_band: s.age_band } : {}) }
    let q = db.from(s.table).update(patch).eq('id', s.id)
    q = data[col] == null ? q.is(col, null) : q.eq(col, JSON.stringify(data[col]))
    if (s.age_band) q = q.is('age_band', null)
    const { data: upd, error: uErr } = await q.select('id')
    if (uErr) throw new Error(uErr.message)
    if (upd.length) tally.written++
    else tally.conflict++
  }
  console.log(JSON.stringify(tally))
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
if (!isMain) { /* 모듈로 불러올 때(테스트)는 실행하지 않는다 */ }
else if (mode === 'export') await exportBatch()
else if (mode === 'apply') await applyBatch()
else if (mode === 'sql') buildSql()
else { console.error('mode: export | sql'); process.exit(2) }
