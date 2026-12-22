// scripts/play/open-books/walk-r3.mts
// 열리는 책 6차 §2 — 그림 산책 3회차 결과(decisions-r3.json)로 꾸러미 walk 층을 고치고 관문을 다시 돌려 개발 발행한다.
//   5차에서 한 쪽이 갈려 빠진 책: 초안 행에 walk 층을 새로 · 이미 개발 발행된 책: 그 행의 walk 층만 바꿔 다시 발행(앞 발행 표시는 지우고 관문을 다시 통과해야 붙는다).
//   두 AI 3회차에서도 갈린 쪽은 walk.no_point(「가리킬 것 없음」) — 판정 해시는 walkLayerSha(쪽·없음 쪽 함께).
// 기본은 계획만(쓰기 0) — checkBundleAgainstBook·evalOpenBook 를 돌리고 계획 sha 를 낸다.
// 쓰기: --commit --confirm-sha <계획 sha> --actor <개발 제작자 uid> --backup <앞 모습 파일> (sha 가 같을 때만 · 그 행 UPDATE — 앞 모습을 먼저 파일로 · 삭제 없음 · 어긋나면 멈춤).
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --tsconfig tsconfig.json ../../scripts/play/open-books/walk-r3.mts --decisions <r5/decisions-r3.json>
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { checkBundleAgainstBook, savePlayBundle } from '../../../apps/web/src/lib/play-factory/book-shelf-server'
import type { PlayBookBundleElements } from '../../../apps/web/src/lib/play-factory/book-bundle'
import { bundleSha256 } from '../../../apps/web/src/lib/play-factory/book-bundle-hash'
import { evalOpenBook, sortedIlls } from '../../../apps/web/src/lib/play-factory/open-book-eval'
import { bookPagesSha, walkLayerSha } from '../../../apps/web/src/lib/play-factory/open-book-sha'
import type { AiJudge, WalkLayer } from '../../../apps/web/src/lib/play-factory/open-book-gate'
import { openBookRightsOk } from '../../../apps/web/src/lib/play-factory/play-license'
import { setDevRelease } from '../../../apps/web/src/lib/play-factory/dev-release-server'
import { readPlayUsage, usageHasDevUse } from '../../../apps/web/src/lib/play-content/storyweaver-usage'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient

type Judge = { model: string; actor: string; at: string; note?: string }
type Dec = { bookId: string; title: string; pagesSha: string; title_pages: number[]; points: WalkLayer['points']; no_point: number[]; changes: string[]; was_released: boolean; judges: Judge[] }
const dec = JSON.parse(fs.readFileSync(need('decisions'), 'utf8')) as { walk: Dec[] }
const agree = (j: Judge, sha: string): AiJudge => ({ kind: 'ai_review', model: j.model, actor: j.actor, at: j.at, verdict: 'agree', sha, ...(j.note ? { note: j.note } : {}) }) as AiJudge

const plan: { bundles: unknown[]; releases: unknown[] } = { bundles: [], releases: [] }
const report: string[] = [], fail: string[] = []
for (const d of dec.walk) {
  const { data: b, error: be } = await db.from('library_books').select('id,source,license,age_band,illustrations').eq('id', d.bookId).single()
  if (be || !b) { fail.push(`${d.title}: 책 없음`); continue }
  const ills = sortedIlls(b.illustrations)
  if (bookPagesSha(ills.map((i) => ({ text: i.alt ?? '', url: i.url ?? '' }))) !== d.pagesSha) { fail.push(`${d.title}: 판정 뒤 쪽 글·그림이 바뀜`); continue }
  const { data: rows, error } = await db.from('play_book_bundles').select('id,revision,status,elements,elements_sha256').eq('book_id', d.bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  if (error || !rows?.length) { fail.push(`${d.title}: 꾸러미 없음`); continue }
  const cur = rows[0] as { id: string; revision: number; status: string; elements: Record<string, unknown>; elements_sha256: string }
  // 고치는 행: 초안·검수 대기. 발행 표시는 그림 산책 개발 발행(dev · ['picture_walk'])만 — 운영 발행·이끎/읽어 줄 책 발행 행은 건드리지 않는다.
  const rel = cur.elements.release, gates = cur.elements.dev_gates
  const walkReleased = rel === 'dev' && Array.isArray(gates) && gates.length === 1 && gates[0] === 'picture_walk'
  if (!['draft', 'in_review'].includes(cur.status) || (rel !== undefined && !walkReleased) || (gates !== undefined && !walkReleased)) { fail.push(`${d.title}: 지금 행이 ${cur.status} · release ${String(rel ?? '-')} — 고치지 않음`); continue }
  if (walkReleased !== d.was_released) { fail.push(`${d.title}: 발행 상태가 판정 때와 다름 — 고치지 않음`); continue }
  const layer = { points: d.points, ...(d.no_point.length ? { no_point: d.no_point } : {}) }
  const s = walkLayerSha(layer)
  const walk: WalkLayer = { version: 1, ...layer, judges: d.judges.map((j) => agree(j, s)) }
  const basis = (cur.elements.word_count_basis ?? {}) as Record<string, unknown>
  const { release: _r, dev_gates: _g, ...base } = cur.elements
  void _r; void _g
  const elements = { ...base, walk, word_count_basis: { ...basis, excluded: d.title_pages } } as unknown as PlayBookBundleElements & Record<string, unknown>
  const check = await checkBundleAgainstBook(d.bookId, elements, db)
  const { data: cat } = await db.from('library_seed_catalog').select('curation_meta').eq('imported_book_id', d.bookId).limit(1)
  const usageOk = usageHasDevUse(readPlayUsage(cat?.[0]?.curation_meta))
  const gate = evalOpenBook(elements, { license_ok: openBookRightsOk(b.source, b.license), age_band: b.age_band, illustrations: b.illustrations }, usageOk)
  report.push(`${d.bookId.slice(0, 8)} ${d.title}: r${cur.revision}${walkReleased ? '(개발 발행 중)' : ''} · 검사 ${check.passed ? '통과' : check.issues.join(' | ')} · 관문 ${gate.ok ? '통과' : gate.reasons.join(',')} · 가리킬 것 ${d.points.length}쪽 · 없음 ${d.no_point.join(',') || '-'} · ${d.changes.join(' ; ')}`)
  if (!check.passed || !gate.ok) { fail.push(`${d.title}: ${[...(check.passed ? [] : check.issues), ...gate.reasons].join(' | ')}`); continue }
  plan.bundles.push({ op: 'save', bookId: d.bookId, title: d.title, expectedRevision: cur.revision, before_sha: cur.elements_sha256, elements })
  plan.releases.push({ op: 'dev_release', bookId: d.bookId, title: d.title })
}
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v
const sha = createHash('sha256').update(JSON.stringify(canon(plan))).digest('hex')
for (const r of report) console.log(r)
for (const f of fail) console.log(`✗ ${f}`)
console.log(JSON.stringify({ bundles: plan.bundles.length, dev_release: plan.releases.length, failed: fail.length, plan_sha: sha }))

if (args.includes('--commit')) {
  if (val('confirm-sha') !== sha) { console.error(`계획 sha 가 다르다: 지금 ${sha}`); process.exit(2) }
  if (fail.length) { console.error('실패한 책이 있어 쓰지 않는다'); process.exit(2) }
  const actor = need('actor')
  const ids = (plan.bundles as { bookId: string }[]).map((x) => x.bookId)
  const { data: pre, error: pe } = await db.from('play_book_bundles').select('*').in('book_id', ids).is('edition_id', null)
  if (pe) throw new Error(`앞 모습을 읽지 못함: ${pe.message}`)
  fs.writeFileSync(need('backup'), JSON.stringify({ plan_sha: sha, at: new Date().toISOString(), bundles: pre }, null, 1) + '\n')
  console.log(`앞 모습 저장 (꾸러미 ${pre?.length})`)
  const saved = new Map<string, { id: string; sha: string }>()
  for (const s of plan.bundles as { bookId: string; title: string; expectedRevision: number; before_sha: string; elements: PlayBookBundleElements }[]) {
    const { data: now } = await db.from('play_book_bundles').select('elements_sha256').eq('book_id', s.bookId).is('edition_id', null).eq('revision', s.expectedRevision).single()
    if (!now || now.elements_sha256 !== s.before_sha) throw new Error(`계획 뒤 행이 바뀜 ${s.title} — 멈춤`)
    const r = await savePlayBundle(actor, s.bookId, s.expectedRevision, s.elements, false, db)
    if (!r.bundle) throw new Error(`저장 거절 ${s.title}: ${r.check.issues.join(' | ')} — 멈춤`)
    if (r.bundle.elements_sha256 !== bundleSha256(s.elements)) throw new Error(`저장된 내용이 계획과 다름 ${s.title} — 멈춤`)
    saved.set(s.bookId, { id: r.bundle.id, sha: r.bundle.elements_sha256 })
    console.log(`저장 ${s.bookId.slice(0, 8)} ${s.title}: r${r.bundle.revision}`)
  }
  for (const rel of plan.releases as { bookId: string; title: string }[]) {
    const s = saved.get(rel.bookId)
    if (!s) { console.log(`발행 건너뜀(저장 안 됨) ${rel.title}`); continue }
    try { const x = await setDevRelease(s.id, s.sha, 'release', db); console.log(`개발 발행 ${rel.title}: ${x.release}`) } catch (e) { console.log(`발행 거절 ${rel.title}: ${(e as Error).message}`) }
  }
}
