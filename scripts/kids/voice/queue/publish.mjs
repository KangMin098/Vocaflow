// scripts/kids/voice/queue/publish.mjs
// Q4 올리기(설계 §2): ledger.json 의 통과 쪽 소리만 저장소 play-book-audio 에 올리고, 꾸러미(play_book_bundles.elements.narration)에
// 쪽별 낭독 칸(주소·sha256·길이·문장 시각·모델·말투)을 쓴다. 기본은 DRY-RUN(계획·차이만 출력).
// 실제 쓰기 = --commit + VOICE_PUBLISH_APPROVED=1. 꾸러미 갱신은 읽은 elements_sha256 조건(dev-release-server.ts 와 같은 방식) — 그 사이 바뀌면 0행 → 거부.
// 실패 조각이 하나라도 섞인 쪽은 계획에서 빠진다(올리지 않는다). 키는 출력하지 않는다.
// V2(계약 판 2 §10~§12): 연출표가 있으면 문장 클립(두 벌)도 내용 해시 주소 <책>/<벌>/<sha256>.wav 로 올리고
// elements.narration_v2(연출표·문장별 url·sha256·길이·시작 시각)와 page_words(쪽 글)를 쓴다. 장부만 읽어 다시 돌려도 같은 결과.
// 색인 voice-g1.json 의 sha256 맵(클립 id → 파일 sha256)은 indexSha256 으로 채운다(cli publish --index).
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { ROOT } from './config.mjs'

export const BUCKET = 'play-book-audio'
const EDITABLE = ['draft', 'in_review'] // 승인·은퇴 꾸러미는 고치지 않는다

/** apps/web/src/lib/play-factory/book-bundle-hash.ts bundleSha256 과 같은 계산(키 순서 무관, 판 8 카탈로그 칸 제외). */
const HASH_EXCLUDED = ['word_count', 'word_count_basis', 'series', 'narration_sets'] // book-bundle.ts BUNDLE_HASH_EXCLUDED_KEYS 와 같게
export function bundleSha256(elements) {
  const canon = (v) => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v
  const top = { ...elements }
  for (const k of HASH_EXCLUDED) delete top[k]
  return crypto.createHash('sha256').update(JSON.stringify(canon(top))).digest('hex')
}

/**
 * 조각 id 의 최신 상태(대기열 차례 = 시도 차례). 시도된(queued·blocked 아닌) 마지막 요청과 그 요청에서의 판정.
 * 반환 Map<id, { request, pass }> — pass 는 그 요청 판정이 통과(판정 기록이 없으면 done)일 때만 true(실패·고침·전송 중·검증 안 됨 = false).
 * 대기열에 시도 기록이 없는 조각은 장부 기록(통과 조각만 쓰인다)을 그대로 믿는다.
 */
function latestBySegment(queue) {
  const out = new Map()
  for (const it of queue?.items ?? []) {
    if (it.state === 'queued' && !it.unverified && !(it.history ?? []).some((h) => h.event === 'sent')) continue
    if (it.state === 'blocked' || it.state === 'split') continue
    for (const s of it.segments ?? []) {
      const v = (it.verdicts ?? []).find((x) => x.id === s.id)
      out.set(s.id, { request: it.id, pass: it.state !== 'queued' && (v ? v.pass === true : it.state === 'done') })
    }
  }
  return out
}
/**
 * 올릴 쪽 고르기(순수). 반환 { pages:[{book_id,set,page,out,sha256,seconds,sentence_starts,model,style,request,path}], skipped:[{key,why}] }.
 * 쪽이 들어가려면: 쪽 문장 모두에 쪽을 만든 요청의 장부 조각이 있고, 문장마다 대기열의 최신 시도(고침 요청 포함)가 그 요청이며 판정 통과이고, 파일 sha 가 장부와 같다.
 */
export function selectPages(ledger, queue, { set = 'clear', bookIds = null, fileSha = null, tailNoise = null, directions = [] } = {}) {
  const latest = latestBySegment(queue)
  const byBook = new Map(directions.map(d => [d.book_id, d]))
  const clips = Object.values(ledger?.clips ?? {})
  const pages = [], skipped = []
  for (const [key, p] of Object.entries(ledger?.pages ?? {})) {
    const [book_id, pset, pageNo] = key.split('/')
    const page = Number(pageNo)
    if (pset !== set || (bookIds && !bookIds.includes(book_id))) continue
    const why = []
    // 재시도 묶음에 없던 문장이나 되풀이 구절이 빠진 쪽을 완성본으로 올리지 않는다.
    const direction = byBook.get(book_id)
    const lines = direction?.sentences.filter(s => s.page === page)
    const expected = lines?.map(s => s.id)
    if (expected && (expected.length !== p.sentences?.length || expected.some((id, i) => p.sentences[i] !== id))) {
      why.push('page_sentence_mismatch')
    }
    ;(p.sentences ?? []).forEach((sentence, i) => {
      const source = p.sourceSentences?.[i] ?? sentence
      if (source !== sentence) {
        const first = direction?.sentences.find(s => s.id === source)
        const repeat = lines?.[i]
        if (!first?.say_text || first.refrain_of || repeat?.refrain_of !== source ||
          first.say_text !== repeat.say_text || direction.sentences.indexOf(first) >= direction.sentences.indexOf(repeat)) {
          why.push(`invalid_refrain:${sentence}`)
          return
        }
      }
      const c = clips.find((x) => x.request === (p.requests?.[i] ?? p.request) && x.book_id === book_id && x.set === pset && x.sentence === source)
      if (!c) why.push(`clip_missing:${sentence}`)
      else {
        // 문장별 최신 상태: 그 문장의 마지막 시도가 이 장부 조각을 만든 요청이고 그 판정이 통과여야 한다(고침 요청 통과 포함).
        const l = latest.get(c.id)
        if (l && (l.request !== c.request || !l.pass)) why.push(`clip_failed:${sentence}`)
        // 문장 클립 끝에 소리 아닌 바이트(끝 잡음)가 붙었으면 이어 붙인 쪽 가운데에도 남는다.
        else if (tailNoise?.(c.out)) why.push(`tail_noise:${sentence}`)
      }
    })
    if (!(p.sentences ?? []).length || (p.starts ?? []).length !== p.sentences.length) why.push('sentence_times_mismatch')
    if (fileSha) { const got = fileSha(p.out); if (got !== p.sha256) why.push(got ? 'file_sha_mismatch' : 'file_missing') }
    if (!why.length && tailNoise?.(p.out)) why.push('tail_noise')
    if (why.length) { skipped.push({ key, why }); continue }
    pages.push({ book_id, set: pset, page, out: p.out, sha256: p.sha256, seconds: p.seconds, sentence_starts: p.starts.map((s, i) => ({ sentence: p.sentences[i], start: s })), model: p.model ?? null, style: p.style ?? null, request: p.request, path: `${book_id}/${pset}/page-${String(page).padStart(2, '0')}-${p.sha256.slice(0, 12)}.wav` })
  }
  pages.sort((a, b) => a.book_id.localeCompare(b.book_id) || a.page - b.page)
  return { pages, skipped }
}

export const publicUrl = (origin, objectPath) => `${String(origin ?? '').replace(/\/$/, '')}/storage/v1/object/public/${BUCKET}/${objectPath}`

/** 꾸러미 낭독 칸 새 값(순수). 같은 쪽·같은 벌 칸만 바꾸고 나머지 쪽·다른 벌은 그대로. */
export function nextElements(elements, pages, origin) {
  const old = Array.isArray(elements?.narration) ? elements.narration : []
  const mine = new Map(pages.map((p) => [p.page, p]))
  const set = pages[0]?.set
  const keep = old.filter((n) => !(mine.has(n.page) && (n.set ?? 'clear') === set))
  const add = pages.map((p) => ({ page: p.page, set: p.set, audio: publicUrl(origin, p.path), sha256: p.sha256, seconds: p.seconds, sentence_starts: p.sentence_starts, model: p.model, style: p.style }))
  const narration = [...keep, ...add].sort((a, b) => a.page - b.page || String(a.set ?? '').localeCompare(String(b.set ?? '')))
  return { ...elements, narration }
}

/** 꾸러미 연출표(없으면 통과)와 올릴 연출표의 문장 id·글·되풀이가 같은가. */
export function sameDirection(stored, next) {
  const s = stored?.sentences
  if (!Array.isArray(s) || !s.length) return true
  const k = (x) => JSON.stringify([x?.id, x?.page, x?.text, x?.refrain_of ?? null])
  return s.length === (next?.sentences ?? []).length && s.every((x, i) => k(x) === k(next.sentences[i]))
}

/** 책별 계획(순수). bundles = 책마다 고칠 수 있는 최신 꾸러미 행 {id,book_id,revision,status,elements,elements_sha256}. */
export function planPublish(pages, bundles, origin, { v2 = new Map() } = {}) {
  const byBook = new Map()
  for (const p of pages) { if (!byBook.has(p.book_id)) byBook.set(p.book_id, []); byBook.get(p.book_id).push(p) }
  for (const b of v2.keys()) if (!byBook.has(b)) byBook.set(b, [])
  const plans = []
  for (const [book_id, list] of byBook) {
    const v = v2.get(book_id)
    const clipUploads = v ? uniqueClipUploads(v.clips) : []
    const row = bundles.find((b) => b.book_id === book_id)
    if (!row) { plans.push({ book_id, skip: 'no_editable_bundle', uploads: list, clipUploads }); continue }
    if (bundleSha256(row.elements) !== row.elements_sha256) { plans.push({ book_id, skip: 'stored_sha_mismatch', uploads: list, clipUploads }); continue }
    // 10차: 연출표 파일이 여럿이 됐다 — 꾸러미에 이미 연출표가 있으면 문장(id·글)이 같을 때만 쓴다(다른 연출표로 덮지 않는다).
    if (v && !sameDirection(row.elements?.narration_v2?.direction, v.direction)) { plans.push({ book_id, skip: 'direction_mismatch', uploads: list, clipUploads }); continue }
    let elements = list.length ? nextElements(row.elements, list, origin) : { ...row.elements }
    if (v) elements = nextElementsV2(elements, v.direction, v.clips, list, origin)
    const before = row.elements.narration ?? []
    const v2Count = (e) => (e?.narration_v2?.sentences ?? []).reduce((n, x) => n + (x.story ? 1 : 0) + (x.clear ? 1 : 0), 0)
    plans.push({ book_id, bundle_id: row.id, revision: row.revision, expected_sha: row.elements_sha256, uploads: list, clipUploads, elements, sha: bundleSha256(elements), diff: { before: before.length, after: (elements.narration ?? []).length, pages: list.map((p) => p.page), v2_before: v2Count(row.elements), v2_after: v2Count(elements) }, unchanged: bundleSha256(elements) === row.elements_sha256 })
  }
  return plans
}

// ---------- V2: 문장 클립 · narration_v2 · page_words · 색인 sha256 ----------

const V2_SCHEMA = 'vocaflow/play-narration@2' // apps/web/src/lib/play-content/narration.ts NARRATION_SCHEMA
const SETS = ['story', 'clear']
/** 내용 해시 주소 — 같은 바이트는 같은 주소(되풀이 구절·재실행이 같은 파일을 가리킨다). */
export const clipPath = (book_id, set, sha256) => `${book_id}/${set}/${sha256}.wav`

/**
 * 책 하나의 문장 클립 고르기(순수). 반환 { clips: Map<문장 id, { story?, clear? }>, skipped }.
 * 들어가려면: 장부에 그 클립 id(또는 별칭)가 있고, 대기열 최신 시도가 그 장부 요청이며 통과, 파일 sha 가 장부와 같다.
 * 되풀이 구절(refrain_of)은 첫 문장의 클립을 그대로 쓴다(없으면 자기 클립).
 */
export function selectSentenceClips(ledger, queue, direction, { fileSha = null, tailNoise = null, latest = latestBySegment(queue), keys = null } = {}) {
  const byId = new Map()
  for (const c of Object.values(ledger?.clips ?? {})) for (const id of [c.id, ...(c.aliases ?? [])]) if (!byId.has(id)) byId.set(id, c)
  const clips = new Map(), skipped = []
  const book = direction.book_id
  const pick = (sid, set) => {
    const id = `narr/${book}/${sid}-${set}`
    // 10차(2026-12-23): 담기(dedupe)가 장부에 같은 열쇠(글+목소리+말투+모델)가 있어 만들지 않은 문장은 별칭이 남지 않았다 —
    // 같은 열쇠 = 같은 소리이므로 그 장부 클립을 쓴다(keys: 문장 id → { clear, story } 열쇠). 아래 검사(최신 통과·sha·끝 잡음)는 같다.
    const c = byId.get(id) ?? (keys?.get(sid)?.[set] ? ledger?.clips?.[keys.get(sid)[set]] : null)
    if (!c) return null
    const l = latest.get(c.id)
    if (l && (l.request !== c.request || !l.pass)) { skipped.push({ id, why: 'clip_failed' }); return null }
    if (!/^[0-9a-f]{64}$/.test(c.sha256 ?? '') || !(c.seconds > 0)) { skipped.push({ id, why: 'clip_incomplete' }); return null }
    if (fileSha) { const got = fileSha(c.out); if (got !== c.sha256) { skipped.push({ id, why: got ? 'file_sha_mismatch' : 'file_missing' }); return null } }
    if (tailNoise?.(c.out)) { skipped.push({ id, why: 'tail_noise' }); return null }
    return { id, out: c.out, sha256: c.sha256, seconds: c.seconds, model: c.model ?? null, voice: c.voice ?? null, style: c.style ?? null, made: c.made ?? null, path: clipPath(book, set, c.sha256) }
  }
  for (const s of direction.sentences ?? []) {
    const src = s.refrain_of ?? s.id
    const got = {}
    for (const set of SETS) { const c = pick(src, set) ?? (src !== s.id ? pick(s.id, set) : null); if (c) got[set] = c }
    if (Object.keys(got).length) clips.set(s.id, got)
  }
  return { clips, skipped }
}

function uniqueClipUploads(clips) {
  const seen = new Map()
  for (const v of clips.values()) for (const set of SETS) if (v[set] && !seen.has(v[set].path)) seen.set(v[set].path, { ...v[set], set })
  return [...seen.values()].sort((a, b) => a.path.localeCompare(b.path))
}

const asClip = (c, origin) => ({ url: publicUrl(origin, c.path), sha256: c.sha256, seconds: c.seconds, model: c.model, voice: c.voice, style: c.style, made_at: c.made })
/**
 * 쪽 글 → 낱말 목록(소문자·중복 없음·나온 순서). 둥근 아포스트로피(’ ‘ ʼ)는 곧은 ' 로 바꾼 뒤 자른다 —
 * 예전 규칙은 ’ 를 경계로 봐 It’s → it, s · don’t → don, t 처럼 한 글자 조각을 만들었다(review-s1b 2026-12-19).
 * 축약형은 한 낱말로 둔다(it's · don't · i'm · can't · o'clock — 곧은 ' 쓰던 책의 기존 결과와 같다).
 * 철자 말놀이(o, n, l, y)처럼 글에 실제로 낱자로 적힌 것은 그대로 남긴다.
 */
export const pageWords = (text) => [...new Set(String(text ?? '').toLowerCase().replace(/[‘’ʼ]/g, "'").match(/[a-z]+(?:'[a-z]+)*/g) ?? [])]

/**
 * 꾸러미 narration_v2 · page_words 새 값(순수). 이번에 없는 벌의 클립은 이전 값을 그대로 둔다(한 벌씩 올려도 다른 벌이 지워지지 않는다).
 * start = 이번에 올리는 clear 쪽 이어 붙임 안의 시작 초(없으면 이전 값). page_words 는 쪽 글을 연출표 text 로 쓰고 낱말 목록은 이전 값을 지킨다.
 */
export function nextElementsV2(elements, direction, clips, pages = [], origin = '') {
  const prev = new Map((elements?.narration_v2?.schema === V2_SCHEMA ? elements.narration_v2.sentences ?? [] : []).map((s) => [s.id, s]))
  const starts = new Map()
  for (const p of pages) if (p.set === 'clear') for (const x of p.sentence_starts ?? []) starts.set(x.sentence, x.start)
  const { island: _island, bundle_revision: _rev, ...dir } = direction
  const sentences = (direction.sentences ?? []).map((s) => {
    const old = prev.get(s.id) ?? {}
    const got = clips.get(s.id) ?? {}
    const out = { id: s.id, page: s.page, text: s.text, speaker: s.speaker ?? 'narrator' }
    for (const set of SETS) { const c = got[set] ? asClip(got[set], origin) : old[set]; if (c) out[set] = c }
    const start = starts.has(s.id) ? starts.get(s.id) : old.start
    if (typeof start === 'number') out.start = start
    return out
  })
  const byPage = new Map()
  for (const s of direction.sentences ?? []) byPage.set(s.page, [...(byPage.get(s.page) ?? []), s.text])
  const oldPw = new Map((Array.isArray(elements?.page_words) ? elements.page_words : []).map((p) => [p.page, p]))
  const pw = [...byPage].map(([page, texts]) => { const text = texts.join(' '); const o = oldPw.get(page); return { page, text, words: Array.isArray(o?.words) && o.words.length ? o.words : pageWords(text) } })
  for (const [page, p] of oldPw) if (!byPage.has(page)) pw.push(p)
  pw.sort((a, b) => a.page - b.page)
  // 계약 판 9 narration_sets — 모든 문장(연출표 문장)에 클립이 있는 벌(해시 밖 표시).
  const clipOf = (id, set) => sentences.find((x) => x.id === id)?.[set]?.sha256
  const full = (set) => dir?.sentences?.length > 0 && dir.sentences.every((d) => clipOf(d.id, set) || (d.refrain_of && clipOf(d.refrain_of, set)))
  const narration_sets = full('clear') ? (full('story') ? ['clear', 'story'] : ['clear']) : []
  return { ...elements, narration_v2: { schema: V2_SCHEMA, direction: dir, sentences }, page_words: pw, narration_sets }
}

/**
 * 색인 sha256 맵(순수, 계약 판 3 §7): 키 = 클립 id, 값 = 파일 바이트 sha256. 이미 있는 맵 + 색인 clips 의 sha256 + 장부의 통과 클립(별칭 포함).
 * 대기열에서 실패·고침 중인 클립은 넣지 않는다. 반환 { sha256, added }.
 */
export function indexSha256(index, ledger, queue) {
  const latest = latestBySegment(queue)
  const map = { ...(index?.sha256 ?? {}) }
  const before = Object.keys(map).length
  for (const [id, c] of Object.entries(index?.clips ?? {})) if (/^[0-9a-f]{64}$/.test(c?.sha256 ?? '') && !map[id]) map[id] = c.sha256
  for (const c of Object.values(ledger?.clips ?? {})) {
    if (!/^[0-9a-f]{64}$/.test(c?.sha256 ?? '')) continue
    const l = latest.get(c.id)
    if (l && (l.request !== c.request || !l.pass)) continue
    for (const id of [c.id, ...(c.aliases ?? [])]) map[id] = c.sha256
  }
  const sorted = Object.fromEntries(Object.keys(map).sort().map((k) => [k, map[k]]))
  return { sha256: sorted, added: Object.keys(sorted).length - before }
}

/**
 * 수 이어 세기 클립 색인 항목(순수, 계약 판 5): 장부의 통과 `count/1-<n>`(n = 1~20)을 색인 clips 에 { text, role, voice, seconds, sha256 } 로.
 * 파일은 장부 out(`/kids/media/<revision>/count/1-<n>.wav`). 이미 같은 sha 면 그대로. 반환 { clips(새 clips 맵), added }.
 */
export function numberIndexClips(index, ledger, queue, numberWords) {
  const latest = latestBySegment(queue)
  const clips = { ...(index?.clips ?? {}) }
  let added = 0
  for (const c of Object.values(ledger?.clips ?? {})) {
    const m = /^count\/1-(\d+)$/.exec(c?.id ?? '')
    const n = m ? Number(m[1]) : 0
    if (!(n >= 1 && n <= numberWords.length) || !/^[0-9a-f]{64}$/.test(c.sha256 ?? '')) continue
    const l = latest.get(c.id)
    if (l && (l.request !== c.request || !l.pass)) continue
    if (clips[c.id]?.sha256 === c.sha256) continue
    const text = numberWords.slice(0, n).map((w, j) => (j === 0 ? w[0].toUpperCase() + w.slice(1) : w)).join(', ') + '.'
    clips[c.id] = { text, role: 'model', voice: c.voice, seconds: c.seconds, sha256: c.sha256 }
    added++
  }
  return { clips, added } // 기존 항목 차례는 그대로(뒤에 더한다)
}

const fileShaOf = (out) => { try { return crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'apps/web/public', out))).digest('hex') } catch { return null } }

/**
 * 끝 잡음(2026-12-19 확인): 요청 응답의 소리 뒤 바이트까지 PCM 으로 읽혀 마지막 조각 끝 약 0.18초에 넓은 대역 잡음이 붙었다.
 * toWav 는 마지막 소리 뒤 0.06초 무음을 남기므로 정상 클립의 마지막 20ms 는 조용하다(장부 455개 중 403개 < 0.1, 잡음 52개 ≥ 0.6).
 * 마지막 20ms 최고값이 0.3 이상이면 끝 잡음으로 본다. WAV 가 아니거나 data 가 없으면 false(다른 검사가 막는다).
 */
export function endsWithNoise(buf, { ms = 20, limit = 0.3 } = {}) {
  if (!buf || buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF') return false
  let at = 12, rate = 24000
  while (at + 8 <= buf.length) {
    const id = buf.toString('ascii', at, at + 4), size = buf.readUInt32LE(at + 4)
    if (id === 'fmt ') rate = buf.readUInt32LE(at + 12)
    if (id === 'data') {
      const n = Math.floor(Math.min(size, buf.length - at - 8) / 2)
      let peak = 0
      for (let i = Math.max(0, n - Math.floor(rate * ms / 1000)); i < n; i++) peak = Math.max(peak, Math.abs(buf.readInt16LE(at + 8 + i * 2)) / 32768)
      return peak >= limit
    }
    at += 8 + size + (size % 2)
  }
  return false
}
const tailNoiseOf = (out) => { try { return endsWithNoise(fs.readFileSync(path.join(ROOT, 'apps/web/public', out))) } catch { return false } }

async function client() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('NEXT_PUBLIC_SUPABASE_URL·SUPABASE_SERVICE_ROLE_KEY 필요(.env 로 넘긴다)')
  const { createClient } = await import('@supabase/supabase-js')
  return { origin: url, db: createClient(url, key, { auth: { persistSession: false } }) }
}

/** 책마다 고칠 수 있는 최신 꾸러미(읽기만). */
async function loadBundles(db, bookIds) {
  const { data, error } = await db.from('play_book_bundles').select('id,book_id,revision,status,elements,elements_sha256').in('book_id', bookIds).is('edition_id', null).order('revision', { ascending: false })
  if (error) throw new Error(`꾸러미 읽기 실패: ${error.message}`)
  const seen = new Set()
  // 최신 원서가 이미 승인됐으면 과거 초안으로 돌아가 쓰지 않는다.
  return (data ?? []).filter(r => {
    if (seen.has(r.book_id)) return false
    seen.add(r.book_id)
    return EDITABLE.includes(r.status)
  })
}

/** cli.mjs publish. deps 로 클라이언트·파일 해시·로그를 바꿔 끼운다(시험). */
export async function publish({ ledger, queue, set = 'clear', bookIds = null, commit = false, directions = [], keysOf = null }, { env = process.env, log = console.log, connect = client, fileSha = fileShaOf, tailNoise = tailNoiseOf, readFile = (out) => fs.readFileSync(path.join(ROOT, 'apps/web/public', out)) } = {}) {
  // 7차(2026-12-22 사용자 결정): 책 목록이 없으면 거절한다 — 6차에 목록 없이 돌려 장부의 쌓인 통과분이 승인 범위 밖 38권에 올라갔다.
  if (!Array.isArray(bookIds) || !bookIds.length || bookIds.some((b) => typeof b !== 'string' || !b)) throw new Error('올리기 거절: 책 목록(bookIds)이 없다 — cli 는 --book <id[,id…]> 또는 --books <파일>')
  const { pages, skipped } = selectPages(ledger, queue, { set, bookIds, fileSha, tailNoise, directions })
  const latest = latestBySegment(queue)
  const v2 = new Map(), clipSkipped = []
  for (const d of directions ?? []) {
    if (bookIds && !bookIds.includes(d.book_id)) continue
    const r = selectSentenceClips(ledger, queue, d, { fileSha, tailNoise, latest, keys: keysOf ? keysOf(d) : null })
    clipSkipped.push(...r.skipped)
    if (r.clips.size) v2.set(d.book_id, { direction: d, clips: r.clips })
  }
  log(`올리기 계획(${commit ? 'COMMIT' : 'DRY-RUN'}) — 벌 ${set} · 올릴 쪽 ${pages.length} · 빠진 쪽 ${skipped.length} · 문장 클립 책 ${v2.size} · 빠진 클립 ${clipSkipped.length}`)
  for (const s of skipped.slice(0, 20)) log(`  빠짐 ${s.key}: ${s.why.join(', ')}`)
  for (const s of clipSkipped.slice(0, 20)) log(`  빠진 클립 ${s.id}: ${s.why}`)
  if (!pages.length && !v2.size) return { plans: [], skipped, written: 0 }
  if (commit && env.VOICE_PUBLISH_APPROVED !== '1') throw new Error('올리기 잠김: --commit 에는 VOICE_PUBLISH_APPROVED=1 필요')
  const { origin, db } = await connect()
  const plans = planPublish(pages, await loadBundles(db, [...new Set([...pages.map((p) => p.book_id), ...v2.keys()])]), origin, { v2 })
  for (const p of plans) {
    if (p.skip) { log(`  책 ${p.book_id}: 건너뜀 ${p.skip} (쪽 ${p.uploads.length})`); continue }
    log(`  책 ${p.book_id} 꾸러미 ${p.bundle_id} r${p.revision}: 낭독 칸 ${p.diff.before} → ${p.diff.after} · 쪽 [${p.diff.pages.join(',')}] · narration_v2 클립 ${p.diff.v2_before} → ${p.diff.v2_after} · sha ${p.expected_sha.slice(0, 12)} → ${p.sha.slice(0, 12)}${p.unchanged ? ' (변화 없음)' : ''}`)
    for (const u of p.uploads) log(`    올림 ${BUCKET}/${u.path} ← ${u.out} (${u.seconds}초 · 문장 ${u.sentence_starts.length})`)
    if (p.clipUploads.length) log(`    문장 클립 올림 ${p.clipUploads.length}개(내용 해시 주소 ${BUCKET}/${p.book_id}/<벌>/<sha256>.wav)`)
  }
  if (!commit) return { plans, skipped, written: 0 }
  let written = 0
  for (const p of plans) {
    if (p.skip || p.unchanged) continue
    for (const u of [...p.uploads, ...p.clipUploads]) {
      const bytes = readFile(u.out)
      if (crypto.createHash('sha256').update(bytes).digest('hex') !== u.sha256) throw new Error(`파일 sha 가 장부와 다르다: ${u.out}`)
      const { error } = await db.storage.from(BUCKET).upload(u.path, bytes, { contentType: 'audio/wav', upsert: false, cacheControl: '31536000' })
      if (error && !/exists|duplicate/i.test(error.message ?? '')) throw new Error(`올리기 실패 ${u.path}: ${error.message}`)
    }
    const { data, error } = await db.from('play_book_bundles').update({ elements: p.elements, elements_sha256: p.sha }).eq('id', p.bundle_id).eq('revision', p.revision).in('status', EDITABLE).eq('elements_sha256', p.expected_sha).select('id')
    if (error) throw new Error(`꾸러미 쓰기 실패 ${p.bundle_id}: ${error.message}`)
    if (!data?.length) { log(`  책 ${p.book_id}: 꾸러미가 그 사이 바뀜 — 쓰지 않음`); continue }
    written++
  }
  log(`꾸러미 씀 ${written}`)
  return { plans, skipped, written }
}
