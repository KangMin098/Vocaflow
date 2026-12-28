// pages57/swap-isl45.mts — 57차: 섬 4·5 유닛 이야기 60편(개발 혼자 읽기 · 미발행)의 쪽 그림을 papercut 새 그림(주인공 Bix · art-src/game/story-isl45)으로 바꾸는 계획/적용.
//   swap-pages-r9.mts 의 혼자 읽기(solo_read) 판: 쪽 sha(bookPagesSha = 글 + url)가 바뀌므로 solo_read.text_picture_judges · usage_judges 에
//   새 쪽 sha 의 AI 판정(이번 검수 — 쪽마다 webp sha 결속)을 더하고(옛 판정은 남김) 새 revision 저장 → setDevRelease 로 관문을 다시 돌려 연다.
//   Storage 는 내용 주소(own-stories/<id>/<sha>.webp · 새 경로 · 덮지 않음)로 upload-pages.mjs 가 먼저 올린다. 삭제 없음.
//   기본은 계획만(쓰기 0). --commit --confirm-sha <sha> --actor <uid> --backup <파일>
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { checkBundleAgainstBook, savePlayBundle } from 'file:///D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/apps/web/src/lib/play-factory/book-shelf-server.ts'
import type { PlayBookBundleElements } from 'file:///D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/apps/web/src/lib/play-factory/book-bundle.ts'
import { bundleSha256 } from 'file:///D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/apps/web/src/lib/play-factory/book-bundle-hash.ts'
import { evalOpenBook, sortedIlls } from 'file:///D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/apps/web/src/lib/play-factory/open-book-eval.ts'
import { openBookRightsOk } from 'file:///D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/apps/web/src/lib/play-factory/play-license.ts'
import { bookPagesSha } from 'file:///D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/apps/web/src/lib/play-factory/open-book-sha.ts'
import type { AiJudge } from 'file:///D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/apps/web/src/lib/play-factory/open-book-gate.ts'
import { setDevRelease } from 'file:///D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/apps/web/src/lib/play-factory/dev-release-server.ts'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const STORAGE = 'https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets'
const ROUND = '57차 섬4·5 쪽 그림(papercut · Bix)'
const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'))
const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex')
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v
const stable = (v: unknown) => JSON.stringify(canon(v))
const norm = (s: string) => s.normalize('NFC').trim().replace(/\s+/g, ' ').replace(/[’‘]/g, "'")

type Row = { page: number; text: string; words: string[]; webp: string; webp_sha256: string; bytes: number; png_sha256: string; fixed: boolean }
type PageV = { page: number; sha256: string; match: boolean; extra: boolean; kid_ok: boolean; verdict: string; why?: string }
type StoryV = { id: string; question_ok: boolean; consistent: boolean; usage_ok: boolean; why?: string; pages: PageV[] }
type Review = { model: string; actor: string; reviewed_at: string; stories: StoryV[] }
type Ill = { idx: number; url: string; alt: string; sha256?: string; words?: string[]; art?: unknown }

const man = JSON.parse(fs.readFileSync(path.join(HERE, 'pages.json'), 'utf8')) as Record<string, Row[]>
const reviewFiles = fs.readdirSync(path.join(HERE, 'review')).filter((f) => /^answer-.*\.json$/.test(f)).map((f) => path.join(HERE, 'review', f))
const reviews = reviewFiles.map((f) => JSON.parse(fs.readFileSync(f, 'utf8')) as Review)
const reviewOf = (id: string) => { const hits = reviews.flatMap((r) => r.stories.filter((s) => s.id === id).map((s) => ({ r, s }))); return hits }

const stories = Object.keys(man)
const sourceOf = (sid: string) => 'own-' + sid.replace(/^unit-fit/, 'unitfit')
const { data: books, error } = await db.from('library_books').select('id,title,source,license,age_band,source_id,illustrations').in('source_id', stories.map(sourceOf))
if (error || !books) throw new Error(error?.message)

const uploads: { local: string; object: string; sha256: string; bytes: number }[] = []
const swaps: Record<string, unknown>[] = []
const kept: { story: string; why: string[] }[] = []
for (const sid of stories) {
  const rows = man[sid]
  const book = books.find((b) => b.source_id === sourceOf(sid))
  const why: string[] = []
  if (!book) { kept.push({ story: sid, why: ['책 행 없음'] }); continue }
  const ills = sortedIlls(book.illustrations) as Ill[]
  if (ills.length !== rows.length) why.push(`쪽 수 다름 DB ${ills.length} · 그림 ${rows.length}`)
  rows.forEach((a, i) => {
    if (ills[i] && norm(ills[i].alt) !== norm(a.text)) why.push(`p${a.page} 글 다름`)
    if (sha(fs.readFileSync(a.webp)) !== a.webp_sha256) why.push(`p${a.page} webp 해시 다름`)
  })
  const hits = reviewOf(sid)
  if (hits.length !== 1) why.push(`검수 ${hits.length}건(하나여야)`)
  const hit = hits[0]
  if (hit) {
    const s = hit.s
    if (!s.question_ok) why.push(`question_ok 아님: ${s.why ?? ''}`)
    if (!s.consistent) why.push(`consistent 아님: ${s.why ?? ''}`)
    if (!s.usage_ok) why.push(`usage_ok 아님: ${s.why ?? ''}`)
    for (const a of rows) {
      const p = s.pages.find((x) => x.page === a.page)
      if (!p) { why.push(`p${a.page} 판정 없음`); continue }
      if (p.sha256 !== a.webp_sha256) { why.push(`p${a.page} 판정 sha 다름`); continue }
      if (p.verdict !== 'pass' || !p.match || p.extra || !p.kid_ok) why.push(`p${a.page} fail: ${p.why ?? ''}`)
    }
  }
  if (why.length) { kept.push({ story: sid, why }); continue }

  const next: Ill[] = ills.map((il, i) => {
    const a = rows[i]
    const object = `own-stories/${sid}/${a.webp_sha256}.webp`
    if (!uploads.some((u) => u.object === object)) uploads.push({ local: a.webp, object, sha256: a.webp_sha256, bytes: a.bytes })
    return { ...il, url: `${STORAGE}/${object}`, sha256: a.webp_sha256, art: { kind: 'scene', source: 'art-src/game/story-isl45 (papercut · hero Bix)', png_sha256: a.png_sha256, round: ROUND } }
  })
  const pagesSha = bookPagesSha(next.map((i) => ({ text: i.alt ?? '', url: i.url ?? '' })))
  const { data: brs, error: eb } = await db.from('play_book_bundles').select('id,revision,status,elements_sha256,elements').eq('book_id', book.id).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  if (eb || brs?.length !== 1) throw new Error(`꾸러미 하나가 아니다 ${book.title}`)
  const cur = brs[0] as { revision: number; status: string; elements_sha256: string; elements: Record<string, unknown> }
  const solo = cur.elements.solo_read as Record<string, unknown> | undefined
  if (!solo) { kept.push({ story: sid, why: ['solo_read 층 없음'] }); continue }
  const r = hit!.r
  const at = r.reviewed_at
  const tp: AiJudge = { kind: 'ai_review', model: r.model, actor: r.actor, at, verdict: 'agree', sha: pagesSha, note: `${ROUND} — 쪽마다 새 webp(sha 결속)를 직접 보고 글·그림 대조 통과` }
  const us: AiJudge = { kind: 'ai_review', model: r.model, actor: r.actor, at, verdict: 'agree', sha: pagesSha, note: `${ROUND} — 새 그림으로도 그 섬 구간 혼자 읽기 쓰임 그대로(글 바뀜 없음)` }
  const { release: curRelease, dev_gates: _g, ...base } = cur.elements as Record<string, unknown>
  void _g
  const elements = { ...base, solo_read: { ...solo, text_picture_judges: [...((solo.text_picture_judges as AiJudge[]) ?? []), tp], usage_judges: [...((solo.usage_judges as AiJudge[]) ?? []), us] } } as unknown as PlayBookBundleElements
  const check = await checkBundleAgainstBook(book.id, elements, db)
  if (!check.passed) { kept.push({ story: sid, why: [`꾸러미 검사: ${check.issues.join(' | ')}`] }); continue }
  const gate = evalOpenBook(elements as unknown as Record<string, unknown>, { license_ok: openBookRightsOk(book.source, book.license), age_band: book.age_band, illustrations: next }, false)
  if (gate.kind !== 'solo_read' || !gate.ok) { kept.push({ story: sid, why: [`관문 ${gate.kind}: ${gate.reasons.join(',')}`] }); continue }
  swaps.push({ bookId: book.id, story: sid, title: book.title, island: Number(sid[8]), redev: curRelease === 'dev', before_illustrations_sha: sha(stable(book.illustrations)), illustrations: next, pagesSha,
    bundle: { expectedRevision: cur.revision, before_sha: cur.elements_sha256, after_sha: bundleSha256(elements), elements } })
}
const plan = { round: ROUND, manifest_sha256: sha(fs.readFileSync(path.join(HERE, 'pages.json'))), reviews: reviewFiles.map((f) => [path.basename(f), sha(fs.readFileSync(f))]), uploads: uploads.map((u) => [u.object, u.sha256]), swaps: swaps.map((s) => ({ ...s, bundle: { ...(s.bundle as object), elements: undefined } })), kept }
const planSha = sha(stable(plan))
fs.writeFileSync(path.join(HERE, 'uploads.json'), JSON.stringify(uploads, null, 1) + '\n')
fs.writeFileSync(path.join(HERE, 'swap-plan.json'), JSON.stringify({ plan_sha: planSha, ...plan, full: swaps }, null, 1) + '\n')
console.log(JSON.stringify({ plan_sha: planSha, swap: swaps.length, isl4: swaps.filter((s) => s.island === 4).length, isl5: swaps.filter((s) => s.island === 5).length, pages: swaps.reduce((n, s) => n + (s.illustrations as unknown[]).length, 0), kept: kept.map((k) => `${k.story}: ${k.why.join(' / ')}`), uploads: uploads.length, bytes: uploads.reduce((a, u) => a + u.bytes, 0) }, null, 1))

if (args.includes('--commit')) {
  if (val('confirm-sha') !== planSha) { console.error(`계획 sha 가 다르다: 지금 ${planSha}`); process.exit(2) }
  const actor = need('actor')
  const ids = swaps.map((s) => s.bookId as string)
  const { data: preBooks } = await db.from('library_books').select('id,source_id,illustrations').in('id', ids)
  const { data: preB } = await db.from('play_book_bundles').select('*').in('book_id', ids).is('edition_id', null)
  fs.writeFileSync(need('backup'), JSON.stringify({ plan_sha: planSha, at: new Date().toISOString(), books: preBooks, bundles: preB }, null, 1) + '\n')
  for (const dir of [...new Set(uploads.map((u) => path.posix.dirname(u.object)))]) {
    const { data } = await db.storage.from('book-reader-assets').list(dir, { limit: 1000 })
    const have = new Set((data ?? []).map((o: { name: string }) => `${dir}/${o.name}`))
    const miss = uploads.filter((u) => path.posix.dirname(u.object) === dir && !have.has(u.object))
    if (miss.length) throw new Error(`Storage 에 없음 ${miss.length}개 (${dir}) — upload-pages.mjs 먼저`)
  }
  let done = 0, reopened = 0
  const refused: string[] = []
  for (const s of swaps as { bookId: string; title: string; redev: boolean; before_illustrations_sha: string; illustrations: Ill[]; bundle: { expectedRevision: number; before_sha: string; after_sha: string; elements: PlayBookBundleElements } }[]) {
    const pb = (preBooks ?? []).find((b: { id: string }) => b.id === s.bookId) as { illustrations: unknown } | undefined
    if (!pb || sha(stable(pb.illustrations)) !== s.before_illustrations_sha) throw new Error(`계획 뒤 책 행이 바뀜 ${s.title} — 멈춤(${done}권 씀)`)
    const { data: now } = await db.from('play_book_bundles').select('elements_sha256').eq('book_id', s.bookId).is('edition_id', null).eq('revision', s.bundle.expectedRevision).single()
    if (!now || now.elements_sha256 !== s.bundle.before_sha) throw new Error(`계획 뒤 꾸러미가 바뀜 ${s.title} — 멈춤(${done}권 씀)`)
    const { error: eu } = await db.from('library_books').update({ illustrations: s.illustrations }).eq('id', s.bookId)
    if (eu) throw new Error(`책 행 쓰기 ${s.title}: ${eu.message}`)
    const r = await savePlayBundle(actor, s.bookId, s.bundle.expectedRevision, s.bundle.elements, false, db)
    if (!r.bundle || r.bundle.elements_sha256 !== s.bundle.after_sha) throw new Error(`꾸러미 저장 거절·다름 ${s.title}: ${r.check.issues.join(' | ')} — 멈춤(책 행은 바뀜)`)
    done++
    if (s.redev) { try { await setDevRelease(r.bundle.id, r.bundle.elements_sha256, 'release', db); reopened++ } catch (e) { refused.push(`${s.title}: ${(e as Error).message}`) } }
  }
  console.log(JSON.stringify({ done, reopened, refused, plan_sha: planSha }))
}
