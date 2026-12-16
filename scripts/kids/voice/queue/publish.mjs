// scripts/kids/voice/queue/publish.mjs
// Q4 올리기(설계 §2): ledger.json 의 통과 쪽 소리만 저장소 play-book-audio 에 올리고, 꾸러미(play_book_bundles.elements.narration)에
// 쪽별 낭독 칸(주소·sha256·길이·문장 시각·모델·말투)을 쓴다. 기본은 DRY-RUN(계획·차이만 출력).
// 실제 쓰기 = --commit + VOICE_PUBLISH_APPROVED=1. 꾸러미 갱신은 읽은 elements_sha256 조건(dev-release-server.ts 와 같은 방식) — 그 사이 바뀌면 0행 → 거부.
// 실패 조각이 하나라도 섞인 쪽은 계획에서 빠진다(올리지 않는다). 키는 출력하지 않는다.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { ROOT } from './config.mjs'

export const BUCKET = 'play-book-audio'
const EDITABLE = ['draft', 'in_review'] // 승인·은퇴 꾸러미는 고치지 않는다

/** apps/web/src/lib/play-factory/book-bundle-hash.ts bundleSha256 과 같은 계산(키 순서 무관). */
export function bundleSha256(elements) {
  const canon = (v) => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v
  return crypto.createHash('sha256').update(JSON.stringify(canon(elements))).digest('hex')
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
export function selectPages(ledger, queue, { set = 'clear', bookIds = null, fileSha = null } = {}) {
  const latest = latestBySegment(queue)
  const clips = Object.values(ledger?.clips ?? {})
  const pages = [], skipped = []
  for (const [key, p] of Object.entries(ledger?.pages ?? {})) {
    const [book_id, pset, pageNo] = key.split('/')
    if (pset !== set || (bookIds && !bookIds.includes(book_id))) continue
    const why = []
    ;(p.sentences ?? []).forEach((sentence, i) => {
      const c = clips.find((x) => x.request === (p.requests?.[i] ?? p.request) && x.book_id === book_id && x.set === pset && x.sentence === sentence)
      if (!c) why.push(`clip_missing:${sentence}`)
      else {
        // 문장별 최신 상태: 그 문장의 마지막 시도가 이 장부 조각을 만든 요청이고 그 판정이 통과여야 한다(고침 요청 통과 포함).
        const l = latest.get(c.id)
        if (l && (l.request !== c.request || !l.pass)) why.push(`clip_failed:${sentence}`)
      }
    })
    if (!(p.sentences ?? []).length || (p.starts ?? []).length !== p.sentences.length) why.push('sentence_times_mismatch')
    if (fileSha) { const got = fileSha(p.out); if (got !== p.sha256) why.push(got ? 'file_sha_mismatch' : 'file_missing') }
    if (why.length) { skipped.push({ key, why }); continue }
    const page = Number(pageNo)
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

/** 책별 계획(순수). bundles = 책마다 고칠 수 있는 최신 꾸러미 행 {id,book_id,revision,status,elements,elements_sha256}. */
export function planPublish(pages, bundles, origin) {
  const byBook = new Map()
  for (const p of pages) { if (!byBook.has(p.book_id)) byBook.set(p.book_id, []); byBook.get(p.book_id).push(p) }
  const plans = []
  for (const [book_id, list] of byBook) {
    const row = bundles.find((b) => b.book_id === book_id)
    if (!row) { plans.push({ book_id, skip: 'no_editable_bundle', uploads: list }); continue }
    if (bundleSha256(row.elements) !== row.elements_sha256) { plans.push({ book_id, skip: 'stored_sha_mismatch', uploads: list }); continue }
    const elements = nextElements(row.elements, list, origin)
    const before = row.elements.narration ?? []
    plans.push({ book_id, bundle_id: row.id, revision: row.revision, expected_sha: row.elements_sha256, uploads: list, elements, sha: bundleSha256(elements), diff: { before: before.length, after: elements.narration.length, pages: list.map((p) => p.page) }, unchanged: bundleSha256(elements) === row.elements_sha256 })
  }
  return plans
}

const fileShaOf = (out) => { try { return crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'apps/web/public', out))).digest('hex') } catch { return null } }

async function client() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('NEXT_PUBLIC_SUPABASE_URL·SUPABASE_SERVICE_ROLE_KEY 필요(.env 로 넘긴다)')
  const { createClient } = await import('@supabase/supabase-js')
  return { origin: url, db: createClient(url, key, { auth: { persistSession: false } }) }
}

/** 책마다 고칠 수 있는 최신 꾸러미(읽기만). */
async function loadBundles(db, bookIds) {
  const { data, error } = await db.from('play_book_bundles').select('id,book_id,revision,status,elements,elements_sha256').in('book_id', bookIds).in('status', EDITABLE).order('revision', { ascending: false })
  if (error) throw new Error(`꾸러미 읽기 실패: ${error.message}`)
  const seen = new Set()
  return (data ?? []).filter((r) => (seen.has(r.book_id) ? false : seen.add(r.book_id)))
}

/** cli.mjs publish. deps 로 클라이언트·파일 해시·로그를 바꿔 끼운다(시험). */
export async function publish({ ledger, queue, set = 'clear', bookIds = null, commit = false }, { env = process.env, log = console.log, connect = client, fileSha = fileShaOf, readFile = (out) => fs.readFileSync(path.join(ROOT, 'apps/web/public', out)) } = {}) {
  const { pages, skipped } = selectPages(ledger, queue, { set, bookIds, fileSha })
  log(`올리기 계획(${commit ? 'COMMIT' : 'DRY-RUN'}) — 벌 ${set} · 올릴 쪽 ${pages.length} · 빠진 쪽 ${skipped.length}`)
  for (const s of skipped.slice(0, 20)) log(`  빠짐 ${s.key}: ${s.why.join(', ')}`)
  if (!pages.length) return { plans: [], skipped, written: 0 }
  if (commit && env.VOICE_PUBLISH_APPROVED !== '1') throw new Error('올리기 잠김: --commit 에는 VOICE_PUBLISH_APPROVED=1 필요')
  const { origin, db } = await connect()
  const plans = planPublish(pages, await loadBundles(db, [...new Set(pages.map((p) => p.book_id))]), origin)
  for (const p of plans) {
    if (p.skip) { log(`  책 ${p.book_id}: 건너뜀 ${p.skip} (쪽 ${p.uploads.length})`); continue }
    log(`  책 ${p.book_id} 꾸러미 ${p.bundle_id} r${p.revision}: 낭독 칸 ${p.diff.before} → ${p.diff.after} · 쪽 [${p.diff.pages.join(',')}] · sha ${p.expected_sha.slice(0, 12)} → ${p.sha.slice(0, 12)}${p.unchanged ? ' (변화 없음)' : ''}`)
    for (const u of p.uploads) log(`    올림 ${BUCKET}/${u.path} ← ${u.out} (${u.seconds}초 · 문장 ${u.sentence_starts.length})`)
  }
  if (!commit) return { plans, skipped, written: 0 }
  let written = 0
  for (const p of plans) {
    if (p.skip || p.unchanged) continue
    for (const u of p.uploads) {
      const bytes = readFile(u.out)
      if (crypto.createHash('sha256').update(bytes).digest('hex') !== u.sha256) throw new Error(`파일 sha 가 장부와 다르다: ${u.out}`)
      const { error } = await db.storage.from(BUCKET).upload(u.path, bytes, { contentType: 'audio/wav', upsert: false, cacheControl: '31536000' })
      if (error && !/exists|duplicate/i.test(error.message ?? '')) throw new Error(`올리기 실패 ${u.path}: ${error.message}`)
    }
    const { data, error } = await db.from('play_book_bundles').update({ elements: p.elements, elements_sha256: p.sha }).eq('id', p.bundle_id).eq('elements_sha256', p.expected_sha).select('id')
    if (error) throw new Error(`꾸러미 쓰기 실패 ${p.bundle_id}: ${error.message}`)
    if (!data?.length) { log(`  책 ${p.book_id}: 꾸러미가 그 사이 바뀜 — 쓰지 않음`); continue }
    written++
  }
  log(`꾸러미 씀 ${written}`)
  return { plans, skipped, written }
}
