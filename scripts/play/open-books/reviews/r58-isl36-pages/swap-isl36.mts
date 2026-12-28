// scripts/play/open-books/reviews/r58-isl36-pages/swap-isl36.mts — 58차: 섬 6 유닛 이야기 30편(주인공 Ren · 개발 혼자 읽기) · 섬 3 뒤 절반 10편(핍 · 읽어 줄 책)의
//   쪽 그림을 새 그림(art-src/game/story-isl6 · story-isl3b)으로 바꾸는 계획/적용. r57 swap-isl45.mts 와 같은 길에 「쪽 단위」만 더했다.
//   쪽 단위: 그림 판정(pages.json judge — 만들지 않은 Codex 모델)과 이 회차 검수(answer-*.json — claude, 쪽마다 webp sha 결속)를 둘 다 통과한 쪽만 바꾼다.
//            떨어지거나 없는 쪽은 옛 그림 그대로(kept_pages 에 적는다). 질문 보기 두 정답(question_ok)·주인공 일관성(consistent) 탈락이면 그 편 전부 옛 그림.
//   쪽 sha(bookPagesSha = 글 + url)가 바뀌므로 새 sha 에 판정을 더한다(옛 판정은 남김):
//     혼자 읽기(섬 6): solo_read.text_picture_judges · usage_judges 에 claude 검수 1건씩(aiOnce).
//     읽어 줄 책(섬 3): read_aloud.text_picture_judges 에 claude 검수 + 그림 판정(gpt 계열) 2건(aiAgreed — 서로 다른 계열 둘).
//   새 revision 저장(release/dev_gates 뺌) → 개발에 열려 있던 책만 setDevRelease 로 관문을 다시 돌려 연다.
//   Storage 는 내용 주소(own-stories/<id>/<sha>.webp · 새 경로 · 덮지 않음)로 upload-pages.mjs 가 먼저 올린다. 삭제 없음.
//   기본은 계획만(쓰기 0) — review-input.json(검수 장표 입력)도 쓴다. --commit --confirm-sha <sha> --actor <uid> --backup <파일>
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 ../../node_modules/tsx/dist/cli.mjs --conditions=react-server --tsconfig tsconfig.json \
//   ../../scripts/play/open-books/reviews/r58-isl36-pages/swap-isl36.mts [--commit ...]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { checkBundleAgainstBook, savePlayBundle } from '../../../../../apps/web/src/lib/play-factory/book-shelf-server'
import type { PlayBookBundleElements } from '../../../../../apps/web/src/lib/play-factory/book-bundle'
import { bundleSha256 } from '../../../../../apps/web/src/lib/play-factory/book-bundle-hash'
import { evalOpenBook, sortedIlls } from '../../../../../apps/web/src/lib/play-factory/open-book-eval'
import { openBookRightsOk } from '../../../../../apps/web/src/lib/play-factory/play-license'
import { bookPagesSha } from '../../../../../apps/web/src/lib/play-factory/open-book-sha'
import type { AiJudge } from '../../../../../apps/web/src/lib/play-factory/open-book-gate'
import { setDevRelease } from '../../../../../apps/web/src/lib/play-factory/dev-release-server'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const STORAGE = 'https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets'
const ROUND = '58차 섬6(Ren)·섬3 뒤 절반(핍) 쪽 그림'
const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'))
const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex')
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v
const stable = (v: unknown) => JSON.stringify(canon(v))
const norm = (s: string) => s.normalize('NFC').trim().replace(/\s+/g, ' ').replace(/[’‘]/g, "'")

type Row = { page: number; text: string; webp: string; webp_sha256: string; bytes: number; png_sha256: string | null; source: string; judge: { file: string | null; model: string | null; pass: boolean; why: string } }
type PageV = { page: number; sha256: string; match: boolean; extra: boolean; kid_ok: boolean; verdict: string; why?: string }
type StoryV = { id: string; question_ok: boolean; consistent: boolean; usage_ok: boolean; why?: string; pages: PageV[] }
type Review = { model: string; actor: string; reviewed_at: string; stories: StoryV[] }
type Ill = { idx: number; url: string; alt: string; sha256?: string; words?: string[]; art?: unknown }
type Layer = Record<string, unknown> & { text_picture_judges?: AiJudge[]; usage_judges?: AiJudge[] }

const man = JSON.parse(fs.readFileSync(path.join(HERE, 'pages.json'), 'utf8')) as Record<string, Row[]>
const reviewFiles = fs.readdirSync(HERE).filter((f) => /^answer-\d+\.json$/.test(f)).sort().map((f) => path.join(HERE, f))
const reviews = reviewFiles.map((f) => JSON.parse(fs.readFileSync(f, 'utf8')) as Review)
const reviewOf = (id: string) => reviews.flatMap((r) => r.stories.filter((s) => s.id === id).map((s) => ({ r, s })))
const judgeAt = '2026-12-28T03:00:00.000Z' // 그림 판정 커밋(story-isl6 e8 · story-isl3b 3f812bc340) 뒤 — 판정 파일에는 시각이 없다

const stories = Object.keys(man)
const sourceOf = (sid: string) => 'own-' + sid.replace(/^unit-fit/, 'unitfit')
const { data: books, error } = await db.from('library_books').select('id,title,source,license,age_band,source_id,illustrations').in('source_id', stories.map(sourceOf))
if (error || !books) throw new Error(error?.message)

const uploads: { local: string; object: string; sha256: string; bytes: number }[] = []
const swaps: Record<string, unknown>[] = []
const kept: { story: string; why: string[] }[] = []
const keptPages: { story: string; page: number; why: string }[] = []
const reviewInput: Record<string, unknown>[] = []
for (const sid of stories) {
  const rows = man[sid]
  const island = Number(sid.match(/^unit-fit(\d)/)![1])
  const book = books.find((b) => b.source_id === sourceOf(sid))
  if (!book) { kept.push({ story: sid, why: ['책 행 없음'] }); continue }
  const ills = sortedIlls(book.illustrations) as Ill[]
  // 1) 쪽 후보 — 글 같음 · webp 해시 같음 · 그림 판정 통과
  const cand = new Map<number, Row>()
  const pageWhy = new Map<number, string>()
  for (let n = 1; n <= ills.length; n++) {
    const a = rows.find((r) => r.page === n)
    if (!a) { pageWhy.set(n, '새 그림 없음'); continue }
    if (norm(ills[n - 1].alt ?? '') !== norm(a.text)) { pageWhy.set(n, '글 다름'); continue }
    if (sha(fs.readFileSync(a.webp)) !== a.webp_sha256) { pageWhy.set(n, 'webp 해시 다름'); continue }
    if (!a.judge.pass) { pageWhy.set(n, `그림 판정 탈락(${a.judge.file}): ${a.judge.why}`); continue }
    cand.set(n, a)
  }
  if (rows.length !== ills.length && rows.some((r) => r.page > ills.length)) pageWhy.set(0, `쪽 수 다름 DB ${ills.length}`)
  const { data: brs, error: eb } = await db.from('play_book_bundles').select('id,revision,status,elements_sha256,elements').eq('book_id', book.id).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  if (eb || brs?.length !== 1) throw new Error(`꾸러미 하나가 아니다 ${book.title}`)
  const cur = brs[0] as { revision: number; status: string; elements_sha256: string; elements: Record<string, unknown> }
  const layerKey = island === 3 ? 'read_aloud' : 'solo_read'
  const layer = cur.elements[layerKey] as Layer | undefined
  const questions = (layer?.questions ?? []) as { prompt_ko: string; choices: number[]; answer: number; evidence?: unknown }[]
  reviewInput.push({ id: sid, island, title: book.title, questions, pages: ills.map((il, i) => { const a = cand.get(i + 1); return a ? { page: i + 1, text: il.alt, new: true, file: a.webp, sha256: a.webp_sha256 } : { page: i + 1, text: il.alt, new: false, url: il.url, why: pageWhy.get(i + 1) } }) })
  // 2) 이 회차 검수 — 쪽마다 sha 결속
  const hits = reviewOf(sid)
  const why: string[] = []
  if (!layer) why.push(`${layerKey} 층 없음`)
  if (hits.length !== 1) why.push(`검수 ${hits.length}건(하나여야)`)
  const hit = hits[0]
  if (hit) {
    const s = hit.s
    if (!s.question_ok) why.push(`question_ok 아님: ${s.why ?? ''}`)
    if (!s.consistent) why.push(`consistent 아님: ${s.why ?? ''}`)
    if (!s.usage_ok) why.push(`usage_ok 아님: ${s.why ?? ''}`)
    for (const [n, a] of [...cand]) {
      const p = s.pages.find((x) => x.page === n)
      const bad = !p ? '검수 판정 없음' : p.sha256 !== a.webp_sha256 ? '검수 sha 다름' : (p.verdict !== 'pass' || !p.match || p.extra || !p.kid_ok) ? `검수 탈락: ${p.why ?? ''}` : null
      if (bad) { cand.delete(n); pageWhy.set(n, bad) }
    }
  }
  if (!cand.size) why.push('바꿀 쪽 0')
  if (why.length) { kept.push({ story: sid, why }); continue }
  for (const [n, w] of pageWhy) if (n > 0) keptPages.push({ story: sid, page: n, why: w })

  const next: Ill[] = ills.map((il, i) => {
    const a = cand.get(i + 1)
    if (!a) return il
    const object = `own-stories/${sid}/${a.webp_sha256}.webp`
    if (!uploads.some((u) => u.object === object)) uploads.push({ local: a.webp, object, sha256: a.webp_sha256, bytes: a.bytes })
    return { ...il, url: `${STORAGE}/${object}`, sha256: a.webp_sha256, art: { kind: 'scene', source: a.source, png_sha256: a.png_sha256, round: ROUND } }
  })
  const pagesSha = bookPagesSha(next.map((i) => ({ text: i.alt ?? '', url: i.url ?? '' })))
  const r = hit!.r
  const swapped = [...cand.keys()]
  const note = `${ROUND} — 새 쪽 ${swapped.join(',')} 은 쪽마다 새 webp(sha 결속)를 직접 보고 글·그림 대조 통과 · 나머지 쪽은 옛 그림(앞 판정 그대로)`
  const tp: AiJudge = { kind: 'ai_review', model: r.model, actor: r.actor, at: r.reviewed_at, verdict: 'agree', sha: pagesSha, note }
  const models = [...new Set(swapped.map((n) => cand.get(n)!.judge.model).filter(Boolean))] as string[]
  if (models.length !== 1) { kept.push({ story: sid, why: [`그림 판정 모델 ${models.join(',')}`] }); continue }
  const artJudge: AiJudge = { kind: 'ai_review', model: models[0], actor: `codex-story-isl${island === 3 ? '3b' : '6'}-judge`, at: judgeAt, verdict: 'agree', sha: pagesSha, note: `${ROUND} — 그림 판정(art-src/game/story-isl${island === 3 ? '3b' : '6'}/judge 마지막 시도) 통과 쪽 ${swapped.join(',')}` }
  const { release: curRelease, dev_gates: _g, ...base } = cur.elements as Record<string, unknown>
  void _g
  const nextLayer: Layer = island === 3
    ? { ...layer!, text_picture_judges: [...(layer!.text_picture_judges ?? []), tp, artJudge] }
    : { ...layer!, text_picture_judges: [...(layer!.text_picture_judges ?? []), tp], usage_judges: [...(layer!.usage_judges ?? []), { ...tp, note: `${ROUND} — 새 그림으로도 그 섬 구간 혼자 읽기 쓰임 그대로(글 바뀜 없음)` }] }
  const elements = { ...base, [layerKey]: nextLayer } as unknown as PlayBookBundleElements
  const check = await checkBundleAgainstBook(book.id, elements, db)
  if (!check.passed) { kept.push({ story: sid, why: [`꾸러미 검사: ${check.issues.join(' | ')}`] }); continue }
  const row = { license_ok: openBookRightsOk(book.source, book.license), age_band: book.age_band, illustrations: next }
  const before = evalOpenBook(cur.elements, { ...row, illustrations: book.illustrations }, curRelease === 'dev')
  const gate = evalOpenBook(elements as unknown as Record<string, unknown>, row, curRelease === 'dev')
  // 관문 이유가 늘면(새로 막히는 이유) 바꾸지 않는다 — 원래 닫힌 책(소리 등)은 그 이유 그대로면 된다
  const added = gate.reasons.filter((x) => !before.reasons.includes(x))
  if (gate.kind !== before.kind || added.length) { kept.push({ story: sid, why: [`관문 ${before.kind}→${gate.kind}: 새 이유 ${added.join(',')}`] }); continue }
  swaps.push({ bookId: book.id, story: sid, title: book.title, island, swapped, redev: curRelease === 'dev', gate_ok: gate.ok, gate_reasons: gate.reasons, before_illustrations_sha: sha(stable(book.illustrations)), illustrations: next, pagesSha,
    bundle: { expectedRevision: cur.revision, before_sha: cur.elements_sha256, after_sha: bundleSha256(elements), elements } })
}
fs.writeFileSync(path.join(HERE, 'review-input.json'), JSON.stringify(reviewInput, null, 1) + '\n')
const plan = { round: ROUND, manifest_sha256: sha(fs.readFileSync(path.join(HERE, 'pages.json'))), reviews: reviewFiles.map((f) => [path.basename(f), sha(fs.readFileSync(f))]), uploads: uploads.map((u) => [u.object, u.sha256]), swaps: swaps.map((s) => ({ ...s, bundle: { ...(s.bundle as object), elements: undefined } })), kept, kept_pages: keptPages }
const planSha = sha(stable(plan))
fs.writeFileSync(path.join(HERE, 'uploads.json'), JSON.stringify(uploads, null, 1) + '\n')
fs.writeFileSync(path.join(HERE, 'swap-plan.json'), JSON.stringify({ plan_sha: planSha, ...plan, full: swaps }, null, 1) + '\n')
const pagesOf = (isl: number) => swaps.filter((s) => s.island === isl).reduce((n, s) => n + (s.swapped as number[]).length, 0)
console.log(JSON.stringify({ plan_sha: planSha, swap: swaps.length, isl3: swaps.filter((s) => s.island === 3).length, isl6: swaps.filter((s) => s.island === 6).length, pages3: pagesOf(3), pages6: pagesOf(6), kept_pages: keptPages.length, kept: kept.map((k) => `${k.story}: ${k.why.join(' / ').slice(0, 300)}`), uploads: uploads.length, bytes: uploads.reduce((a, u) => a + u.bytes, 0) }, null, 1))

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
