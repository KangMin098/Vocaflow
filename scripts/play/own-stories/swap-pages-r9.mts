// scripts/play/own-stories/swap-pages-r9.mts
// 열리는 책 9차 — 유닛 1~5 이야기 다섯 편의 쪽 그림(낱말 카드 나란히)을 그래픽 가지(Vocaflow-play-papercut, 읽기만)의 새 그림으로 바꾸는 계획.
//   입력: 그래픽 manifest(art-src/game/story/manifest.json · png/webp sha256) · 두 AI 글그림 대조(_PAGE_ART_REVIEW_PROMPT.md 결과 둘).
//   규칙: 한 책의 모든 쪽이 두 AI 모두 pass + 두 AI 모두 question_ok 여야 그 책을 바꾼다(일부 쪽만 통과면 그 책은 그대로).
//   바꾸는 것: ① Storage book-reader-assets/own-stories/<이야기>/<webp sha>.webp 올리기(upload-pages.mjs · 덮지 않음)
//             ② library_books.illustrations — 쪽마다 url·sha256 만 새 것으로, focus(옛 카드 배치 설명) 빼고, art(출처) 더함. alt·idx·words 그대로.
//             ③ 꾸러미 새 revision(draft · 제출 안 함) — read_aloud.text_picture_judges 를 새 쪽 sha 의 두 AI 판정으로. 다른 요소 그대로.
//   쪽 sha(bookPagesSha = 글 + url)가 바뀌므로 ③ 없이 ② 만 하면 관문 text_picture 가 걸린다 — 둘을 한 계획으로 묶는다.
// 11차부터: --stories 로 대상만 · --round/--tag 로 회차 표시 · 개발에 열린 책은 표시 없이 새 revision 저장 → setDevRelease 로 다시 연다.
// 23차부터: 판정 쪽의 sha256 이 manifest 쪽 webp_sha256 과 다르면 그 쪽은 판정 없음(다른 그림을 본 판정) · --require-sha 면 sha 없는 쪽도 판정 없음(page-art-review.mjs).
// 기본은 계획만(쓰기 0). 쓰기: --commit --confirm-sha <sha> --actor <개발 제작자 uid> --backup <앞 모습 파일> (Storage 는 먼저 upload-pages.mjs 로).
// 실행(apps/web):
//   node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/own-stories/swap-pages-r9.mts \
//     --art <papercut 저장소> --reviews <claude.json>,<codex.json> --out <계획 폴더>
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { checkBundleAgainstBook, savePlayBundle } from '../../../apps/web/src/lib/play-factory/book-shelf-server'
import type { PlayBookBundleElements } from '../../../apps/web/src/lib/play-factory/book-bundle'
import { bundleSha256 } from '../../../apps/web/src/lib/play-factory/book-bundle-hash'
import { evalOpenBook, sortedIlls } from '../../../apps/web/src/lib/play-factory/open-book-eval'
import { openBookRightsOk } from '../../../apps/web/src/lib/play-factory/play-license'
import { bookPagesSha } from '../../../apps/web/src/lib/play-factory/open-book-sha'
import type { AiJudge } from '../../../apps/web/src/lib/play-factory/open-book-gate'
import { setDevRelease } from '../../../apps/web/src/lib/play-factory/dev-release-server'
import { storyReviewProblems } from './page-art-review.mjs'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const STORAGE = 'https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets'
// 회차 옵션(기본값 = 9차 그대로): --round <표시 이름> --tag <판정자 actor 꼬리> --stories <이야기 id,…>(manifest 중 대상만 · 없으면 전부)
const ROUND = val('round') ?? '열리는 책 9차'
const TAG = val('tag') ?? 'r9'
const ONLY = val('stories')?.split(',').filter(Boolean)
const REQUIRE_SHA = args.includes('--require-sha') // 23차~: 쪽 sha 없는 판정은 판정 없음
const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex')
const stable = (v: unknown): string => Array.isArray(v) ? `[${v.map(stable).join(',')}]` : v && typeof v === 'object'
  ? `{${Object.keys(v as object).sort().map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`).join(',')}}` : JSON.stringify(v)

type Art = { story_id: string; unitNo: number; page: number; text: string; verdict: string; webp: string; webp_sha256: string; png_sha256: string }
type PageV = { page: number; match: boolean; extra: boolean; kid_ok: boolean; verdict: string; why?: string; sha256?: string }
type Review = { model: string; reviewed_at: string; stories: { id: string; question_ok: boolean; consistent: boolean; why?: string; pages: PageV[] }[] }
type Ill = { idx: number; url: string; alt: string; sha256?: string; focus?: string; words?: string[]; art?: unknown }

const artRoot = need('art')
const out = need('out')
const manifestRaw = fs.readFileSync(path.join(artRoot, 'art-src/game/story/manifest.json'), 'utf8')
const manifest = JSON.parse(manifestRaw) as Art[]
const reviewFiles = need('reviews').split(',')
if (reviewFiles.length !== 2) throw new Error('--reviews 는 두 파일(Claude, Codex)')
const reviews = reviewFiles.map((f) => {
  const r = JSON.parse(fs.readFileSync(f, 'utf8')) as Review & { at: string; who: string }
  const m = fs.statSync(f).mtime
  const t = new Date(r.reviewed_at)
  r.at = !Number.isFinite(t.getTime()) || t > m ? m.toISOString() : t.toISOString() // 지어 쓴 시각은 파일 시각
  r.who = /claude/i.test(r.model) ? 'claude' : 'codex'
  return r
})
if (new Set(reviews.map((r) => r.who)).size !== 2) throw new Error('두 판정이 서로 다른 AI 가 아니다')

const allStories = [...new Set(manifest.map((a) => a.story_id))]
if (ONLY?.some((s) => !allStories.includes(s))) throw new Error(`manifest 에 없는 이야기: ${ONLY.filter((s) => !allStories.includes(s)).join(',')}`)
const stories = ONLY ?? allStories
const { data: books, error } = await db.from('library_books').select('id,title,source,license,age_band,source_id,illustrations').in('source_id', stories.map((s) => s.replace(/^unit-fit-/, 'own-unitfit-')))
if (error || !books) throw new Error(error?.message)

const uploads: { local: string; object: string; sha256: string; bytes: number }[] = []
const swaps: unknown[] = []
const kept: { story: string; why: string[] }[] = []
const rollbackSql: string[] = []
for (const story of stories) {
  const art = manifest.filter((a) => a.story_id === story).sort((a, b) => a.page - b.page)
  const book = books.find((b) => b.source_id === story.replace(/^unit-fit-/, 'own-unitfit-'))
  if (!book) throw new Error(`책 행 없음 ${story}`)
  const ills = sortedIlls(book.illustrations) as Ill[]
  const why: string[] = []
  if (ills.length !== art.length) why.push(`쪽 수 다름 DB ${ills.length} · 그림 ${art.length}`)
  art.forEach((a, i) => {
    if (a.page !== i + 1) why.push(`쪽 번호 빠짐 ${a.page}`)
    if (ills[i] && ills[i].alt !== a.text) why.push(`p${a.page} 글 다름`)
    if (a.verdict !== 'pass') why.push(`p${a.page} 그래픽 판정 ${a.verdict}`)
    const buf = fs.readFileSync(path.join(artRoot, a.webp))
    if (sha(buf) !== a.webp_sha256) why.push(`p${a.page} webp 해시 다름`)
  })
  // 11차: 권 전체 통과 = 쪽·질문·같은 사물 일관 모두 · 23차: 쪽 sha 결속
  for (const r of reviews) why.push(...storyReviewProblems(r.who, r.stories.find((x) => x.id === story), art, { requireSha: REQUIRE_SHA }))
  if (why.length) { kept.push({ story, why }); console.log(`건너뜀 ${story}:\n  - ${why.join('\n  - ')}`); continue }

  const next: Ill[] = ills.map((il, i) => {
    const a = art[i]
    const object = `own-stories/${story}/${a.webp_sha256}.webp`
    const buf = fs.readFileSync(path.join(artRoot, a.webp))
    if (!uploads.some((u) => u.object === object)) uploads.push({ local: path.join(artRoot, a.webp), object, sha256: a.webp_sha256, bytes: buf.length })
    const { focus: _focus, ...rest } = il
    return { ...rest, url: `${STORAGE}/${object}`, sha256: a.webp_sha256, art: { kind: 'scene', source: 'Vocaflow-play-papercut art-src/game/story', png_sha256: a.png_sha256, round: ROUND } }
  })
  const pagesSha = bookPagesSha(next.map((i) => ({ text: i.alt ?? '', url: i.url ?? '' })))
  const { data: rows, error: eb } = await db.from('play_book_bundles').select('id,revision,status,elements_sha256,elements').eq('book_id', book.id).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  if (eb || rows?.length !== 1) throw new Error(`꾸러미 하나가 아니다 ${book.title}`)
  const cur = rows[0] as { revision: number; status: string; elements_sha256: string; elements: PlayBookBundleElements }
  const ra = (cur.elements as unknown as { read_aloud?: Record<string, unknown> }).read_aloud
  if (!ra) throw new Error(`읽어 줄 책 층 없음 ${book.title}`)
  const judges: AiJudge[] = reviews.map((r) => ({ kind: 'ai_review', model: r.model, actor: `${r.who}-${TAG}-page-art`, at: r.at, sha: pagesSha, verdict: 'agree' } as AiJudge))
  // 개발에 열린 꾸러미(elements.release = 'dev')는 표시를 새 revision 에 그대로 옮기지 않는다(관문 없이 열린 채가 된다) —
  // 표시 없이 저장한 뒤 setDevRelease 로 관문을 다시 돌려 연다. 그래서 바꾼 그림으로 관문 걸림이 0 이어야 한다.
  const { release: curRelease, ...curBase } = cur.elements as PlayBookBundleElements & { release?: string }
  const redev = curRelease === 'dev'
  const elements = { ...curBase, read_aloud: { ...ra, text_picture_judges: judges } } as PlayBookBundleElements
  const check = await checkBundleAgainstBook(book.id, elements, db)
  if (!check.passed) throw new Error(`꾸러미 검사 실패 ${book.title}: ${check.issues.join(' | ')}`)
  // 바꾼 그림으로 관문을 돌린다 — 남는 걸림이 낭독(narration.*)뿐이어야 한다(text_picture 가 새 sha 로 산다)
  const gate = evalOpenBook(elements, { license_ok: openBookRightsOk(book.source, book.license), age_band: book.age_band, illustrations: next }, true)
  const notNarr = gate.reasons.filter((r) => !r.startsWith('narration'))
  if (notNarr.length) throw new Error(`관문 걸림(낭독 밖) ${book.title}: ${notNarr.join(',')}`)
  if (redev && gate.reasons.length) throw new Error(`개발에 열린 책인데 바꾼 그림으로 관문 걸림 ${book.title}: ${gate.reasons.join(',')} — 바꾸면 닫힌다`)
  swaps.push({ bookId: book.id, story, title: book.title, before_illustrations_sha: sha(stable(book.illustrations)), illustrations: next, pagesSha, gate_after: gate.reasons, ...(redev ? { redev: true } : {}),
    bundle: { expectedRevision: cur.revision, before_sha: cur.elements_sha256, after_sha: bundleSha256(elements), elements } })
  rollbackSql.push(`update library_books set illustrations = '${JSON.stringify(book.illustrations).replace(/'/g, "''")}'::jsonb where id = '${book.id}'::uuid;`)
}

const plan = { round: ROUND, manifest_sha256: sha(manifestRaw), ...(REQUIRE_SHA ? { require_sha: true } : {}), reviews: reviews.map((r) => ({ model: r.model, at: r.at, file_sha256: sha(fs.readFileSync(reviewFiles[reviews.indexOf(r)])) })), uploads: uploads.map((u) => [u.object, u.sha256]), swaps, kept }
const planSha = sha(stable(plan))
const rollback = [
  `-- ${ROUND} 쪽 그림 바꾸기 되돌리기 (계획 sha ${planSha}) — 따로 승인`,
  '-- ① 책 행 illustrations 를 앞 모습으로',
  ...rollbackSql,
  '-- ② 꾸러미: 바꾼 revision 위에 앞 revision 의 elements 를 새 revision 으로 저장(savePlayBundle · --backup 파일의 bundles[].elements). 행 삭제 없음.',
  ...((swaps as { redev?: boolean }[]).some((x) => x.redev) ? ['--    개발에 열렸던 책(swap-plan.json redev)은 release 표시를 뺀 앞 elements 로 저장한 뒤 setDevRelease 로 관문을 다시 돌려 연다(표시를 그대로 옮기지 않는다).'] : []),
  `-- ③ Storage: book-reader-assets 의 새 객체 ${uploads.length}개(uploads.json)는 옛 객체를 덮지 않았으므로 남겨도 무해. 지우려면 따로 승인.`,
].join('\n') + '\n'
fs.mkdirSync(out, { recursive: true })
fs.writeFileSync(path.join(out, 'uploads.json'), JSON.stringify(uploads, null, 1) + '\n')
fs.writeFileSync(path.join(out, 'swap-plan.json'), JSON.stringify({ plan_sha: planSha, ...plan }, null, 1) + '\n')
fs.writeFileSync(path.join(out, 'rollback.sql'), rollback)
console.log(JSON.stringify({ plan_sha: planSha, swap: (swaps as { title: string }[]).map((s) => s.title), kept: kept.map((k) => `${k.story}: ${k.why.length}건`), uploads: uploads.length, bytes: uploads.reduce((a, u) => a + u.bytes, 0), rollback_sha256: sha(rollback) }))

if (args.includes('--commit')) {
  if (val('confirm-sha') !== planSha) { console.error(`계획 sha 가 다르다: 지금 ${planSha}`); process.exit(2) }
  const actor = need('actor')
  const ids = (swaps as { bookId: string }[]).map((s) => s.bookId)
  const { data: preBooks } = await db.from('library_books').select('id,illustrations').in('id', ids)
  const { data: preB } = await db.from('play_book_bundles').select('*').in('book_id', ids).is('edition_id', null)
  fs.writeFileSync(need('backup'), JSON.stringify({ plan_sha: planSha, at: new Date().toISOString(), books: preBooks, bundles: preB }, null, 1) + '\n')
  // Storage 객체가 모두 있어야 바꾼다(없는 그림을 가리키지 않게)
  for (const dir of [...new Set(uploads.map((u) => path.posix.dirname(u.object)))]) {
    const { data } = await db.storage.from('book-reader-assets').list(dir, { limit: 1000 })
    const have = new Set((data ?? []).map((o: { name: string }) => `${dir}/${o.name}`))
    const miss = uploads.filter((u) => path.posix.dirname(u.object) === dir && !have.has(u.object))
    if (miss.length) throw new Error(`Storage 에 없음 ${miss.length}개 (${dir}) — upload-pages.mjs 먼저`)
  }
  for (const s of swaps as { bookId: string; title: string; redev?: boolean; before_illustrations_sha: string; illustrations: Ill[]; bundle: { expectedRevision: number; before_sha: string; after_sha: string; elements: PlayBookBundleElements } }[]) {
    const pb = (preBooks ?? []).find((b: { id: string }) => b.id === s.bookId) as { illustrations: unknown } | undefined
    if (!pb || sha(stable(pb.illustrations)) !== s.before_illustrations_sha) throw new Error(`계획 뒤 책 행이 바뀜 ${s.title} — 멈춤`)
    const { data: now } = await db.from('play_book_bundles').select('elements_sha256').eq('book_id', s.bookId).is('edition_id', null).eq('revision', s.bundle.expectedRevision).single()
    if (!now || now.elements_sha256 !== s.bundle.before_sha) throw new Error(`계획 뒤 꾸러미가 바뀜 ${s.title} — 멈춤(계획 다시)`)
    const { error: eu } = await db.from('library_books').update({ illustrations: s.illustrations }).eq('id', s.bookId)
    if (eu) throw new Error(`책 행 쓰기 ${s.title}: ${eu.message}`)
    const r = await savePlayBundle(actor, s.bookId, s.bundle.expectedRevision, s.bundle.elements, false, db)
    if (!r.bundle || r.bundle.elements_sha256 !== s.bundle.after_sha) throw new Error(`꾸러미 저장 거절·다름 ${s.title}: ${r.check.issues.join(' | ')} — 멈춤(책 행은 바뀜, rollback.sql ①)`)
    console.log(`바꿈 ${s.title}: 쪽 ${s.illustrations.length} · 꾸러미 r${r.bundle.revision}`)
    if (s.redev) { // 앞 revision 이 개발에 열려 있었으면 새 revision 을 관문을 다시 돌려 연다(우회 없음 · 파일 확인 포함)
      try { const x = await setDevRelease(r.bundle.id, r.bundle.elements_sha256, 'release', db); console.log(`개발 다시 열기 ${s.title}: ${x.release}`) } catch (e) { console.log(`개발 다시 열기 거절 ${s.title}: ${(e as Error).message} — 닫힌 채(rollback ②)`) }
    }
  }
}
