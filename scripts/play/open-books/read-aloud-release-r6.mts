// scripts/play/open-books/read-aloud-release-r6.mts
// 열리는 책 6차 §1 — 낭독을 올린 뒤 읽어 줄 책 관문(devGateFor · 파일 sha 대조 포함)을 다시 돌려, 통과한 책만 개발 발행한다.
// 대상: 판 없는 책 꾸러미(edition_id null)의 책마다 최신 개정 · draft/in_review · read_aloud 층이 있고 아직 발행 표시가 없는 것.
// 기본은 계획만(쓰기 0) — 책마다 관문 결과와 계획 sha 를 낸다.
// 계약 판 16: 꾸러미마다 듣기 판정 기록 audit-records/<bundle_id>.json(narration-audit.mts 가 만든다)을 읽어 관문에 넘긴다 — 없으면 narration.audit_missing 으로 후보에서 빠진다.
// 쓰기: --commit --confirm-sha <계획 sha> (sha 가 같을 때만 · setDevRelease 가 elements_sha256 조건으로 그 행만 UPDATE · 삭제 없음).
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/open-books/read-aloud-release-r6.mts [--out <파일>] [--course-fit <course-fit.mts --out 결과>]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { SupabaseClient } from '@supabase/supabase-js'
import { devGateFor, setDevRelease } from '../../../apps/web/src/lib/play-factory/dev-release-server'

const AUDIT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'audit-records')
/** 듣기 판정 기록(파일) — 없으면 null(관문이 audit_missing), JSON 이 깨졌으면 그 값 그대로 넘겨 audit_invalid. */
const auditOf = (bundleId: string): unknown => { const f = path.join(AUDIT_DIR, `${bundleId}.json`); if (!fs.existsSync(f)) return null; try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return { broken: true } } }
const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient

type Row = { id: string; book_id: string; revision: number; status: string; elements: Record<string, unknown>; elements_sha256: string; book?: { title?: string } }
const rows: Row[] = []
for (let from = 0; ; from += 500) {
  const { data, error } = await db.from('play_book_bundles').select('id,book_id,revision,status,elements,elements_sha256,book:library_books(title)').is('edition_id', null).order('revision', { ascending: false }).range(from, from + 499)
  if (error) throw new Error(error.message)
  rows.push(...((data ?? []) as unknown as Row[]))
  if (!data || data.length < 500) break
}
const latest = new Map<string, Row>()
for (const r of rows) if (!latest.has(r.book_id)) latest.set(r.book_id, r)
// 30차(계약 판 19 §46): 혼자 읽기 층(solo_read)이 있는 책도 후보 — 관문 kind 가 solo_read 면 그 관문으로 발행(낭독 듣기 기록 없음)
const cand = [...latest.values()].filter((r) => (r.elements.read_aloud || r.elements.solo_read) && ['draft', 'in_review'].includes(r.status) && r.elements.release === undefined)
// 19·20차 4번 규칙: --only <책 id 목록 파일(줄마다)> — 그 책만 후보(유닛 맞춤·구간 가·나만 바로 발행 · 다·라는 그 섬 코스가 서기 전 발행 안 함)
const only = val('only') ? new Set(fs.readFileSync(val('only')!, 'utf8').split(/\r?\n/).map((x) => x.trim()).filter(Boolean)) : null
if (only) cand.splice(0, cand.length, ...cand.filter((r) => only.has(r.book_id)))

// 9차: 책마다 처음 나오는 섬 1 코스(course-fit.mts --out 결과 · 앱 readAloudChoice) — 표시용, 계획 sha 에는 넣지 않는다
type Fit = { id: string; first: number | null; unitNo?: number | null; day?: number | null }
const fits = new Map<string, Fit>(val('course-fit') ? (JSON.parse(fs.readFileSync(val('course-fit')!, 'utf8')).rows as Fit[]).map((r) => [r.id, r]) : [])
const courseOf = (bookId: string) => { const f = fits.get(bookId); return !fits.size ? '' : !f ? ' · 처음 코스 잼 없음' : f.first == null ? ' · 섬 1 안 나옴' : ` · 처음 코스 ${f.first}(유닛 ${f.unitNo}·${f.day}일)` }
const pass: { id: string; bookId: string; title: string; sha: string; first_course?: number | null; first_unit?: number | null }[] = []
const lines: string[] = []
const reasons = new Map<string, number>()
for (const r of cand) {
  const g = await devGateFor(r as never, db, { verifyFiles: true, audit: auditOf(r.id) })
  const title = r.book?.title ?? r.book_id.slice(0, 8)
  if (g.ok && (g.kind === 'read_aloud' || g.kind === 'solo_read')) { const f = fits.get(r.book_id); pass.push({ id: r.id, bookId: r.book_id, title, sha: r.elements_sha256, ...(fits.size ? { first_course: f?.first ?? null, first_unit: f?.unitNo ?? null } : {}) }); lines.push(`✓ ${r.book_id.slice(0, 8)} ${title} r${r.revision}${courseOf(r.book_id)}`) }
  else { for (const x of g.reasons) reasons.set(x.split(':')[0], (reasons.get(x.split(':')[0]) ?? 0) + 1); lines.push(`· ${r.book_id.slice(0, 8)} ${title}: ${g.reasons.slice(0, 4).join(', ')}`) }
}
const sha = createHash('sha256').update(JSON.stringify(pass.map((p) => [p.id, p.sha]).sort())).digest('hex') // 처음 코스는 sha 밖(표시용)
for (const l of lines) console.log(l)
console.log(JSON.stringify({ candidates: cand.length, pass: pass.length, fail_reasons: Object.fromEntries(reasons), plan_sha: sha }))
if (val('out')) fs.writeFileSync(val('out')!, JSON.stringify({ plan_sha: sha, pass, lines }, null, 1) + '\n')

if (args.includes('--commit')) {
  if (val('confirm-sha') !== sha) { console.error(`계획 sha 가 다르다: 지금 ${sha}`); process.exit(2) }
  for (const p of pass) {
    try { const x = await setDevRelease(p.id, p.sha, 'release', db, { audit: auditOf(p.id) }); console.log(`개발 발행 ${p.title}: ${x.release}`) } catch (e) { console.log(`발행 거절 ${p.title}: ${(e as Error).message}`) }
  }
}
