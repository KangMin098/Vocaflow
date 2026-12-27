// scripts/play/open-books/reviews/r27/isl1-old-art.mts
// 27차-6 — 섬 1 유닛 맞춤 이야기 31편 쪽 그림 다시 셈(옛 낱말 카드 그림이 남은 이야기 → 그래픽 요청 / 어드민 바꿈 후보).
// 읽기만: DB(library_books.illustrations · play_book_bundles 최신 revision) 조회 · Storage 그림 바이트 sha · 그래픽 가지 git 읽기(커밋된 것만).
// 쓰기 0(DB·Storage·그래픽 저장소 어디에도 안 씀). 출력은 이 폴더의 isl1-old-art.json 뿐(표 .md 는 손으로 이 json 에서 옮김).
//   쪽 판정(R17 — r23/isl1-story-motion/build.mts 와 같은 넷): art 출처 = 그래픽 가지 · 커밋 manifest 같은 쪽 webp_sha256 = DB sha · pass ·
//   커밋 webp 바이트 sha = DB sha · Storage 바이트 sha = DB sha → 새. 그래픽 출처 없음 → 옛.
//   옛 쪽마다: 그래픽 커밋 manifest 에 pass 로 있고 커밋 webp 바이트 sha 가 manifest 와 같음 → 「그래픽에 새 그림 있음(DB 에 아직 안 바꿈)」.
//   바꿈 후보 = 책 단위(swap-pages-r9.mts 규칙: 한 책의 모든 쪽이 그래픽 pass 여야 그 책을 바꾼다). 쪽 일부만 pass 면 후보 아님(기다림).
// 실행(apps/web):
//   node --env-file=D:/workspace/Vocaflow-main-serving/apps/web/.env.local --tls-max-v1.2 ../../node_modules/tsx/dist/cli.mjs --conditions=react-server \
//     --tsconfig tsconfig.json ../../scripts/play/open-books/reviews/r27/isl1-old-art.mts [--art D:/workspace/Vocaflow-play-papercut] [--art-ref feat/play-papercut] [--since 3dd243192]
// 재실행 안전: 읽기만. 같은 DB·같은 커밋이면 같은 값(made_at 만 다름).
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { sortedIlls } from '../../../../../apps/web/src/lib/play-factory/open-book-eval'

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
const REPO = path.resolve(HERE, '../../../../..')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const ART = val('art') ?? 'D:/workspace/Vocaflow-play-papercut'
const ART_REF = val('art-ref') ?? 'feat/play-papercut'
const SINCE = val('since') ?? '3dd243192'
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex')
const must = <T>(r: { data: T; error: { message: string } | null }, w: string): T => { if (r.error) throw new Error(`${w}: ${r.error.message}`); return r.data }

const passed = JSON.parse(fs.readFileSync(path.join(REPO, 'scripts/play/own-stories/unit-fit-passed-20261223.json'), 'utf8')) as { stories: { id: string; unitNo: number; unit: string; title: string; pages: { n: number; text: string }[] }[] }
const stories = passed.stories.slice().sort((a, b) => a.unitNo - b.unitNo)

const git = (...a: string[]) => execFileSync('git', ['-C', ART, ...a], { maxBuffer: 64 << 20 })
const artCommit = git('rev-parse', ART_REF).toString().trim()
const sinceCommit = git('rev-parse', SINCE).toString().trim()
type Art = { story_id: string; page: number; verdict: string; webp: string; webp_sha256: string; round?: string }
const manifestRaw = git('show', `${artCommit}:art-src/game/story/manifest.json`)
const manifest = JSON.parse(manifestRaw.toString()) as Art[]
const sinceManifest = JSON.parse(git('show', `${sinceCommit}:art-src/game/story/manifest.json`).toString()) as Art[]
const blob = new Map<string, string>()
const committedSha = (p: string) => { const k = `${artCommit}:${p}`; if (!blob.has(k)) { try { blob.set(k, sha(git('cat-file', 'blob', k))) } catch { blob.set(k, '') } } return blob.get(k)! }
const ids = new Set(stories.map((s) => s.id))
const changedSince = manifest.filter((a) => ids.has(a.story_id)).filter((a) => { const o = sinceManifest.find((x) => x.story_id === a.story_id && x.page === a.page); return !o || o.webp_sha256 !== a.webp_sha256 || o.verdict !== a.verdict }).map((a) => ({ story_id: a.story_id, page: a.page, verdict: a.verdict }))
const commitsSince = git('log', '--format=%h %s', `${sinceCommit}..${artCommit}`).toString().trim().split('\n').filter(Boolean).length

const books = must(await db.from('library_books').select('id,source_id,title,status,illustrations').eq('source', 'manual').like('source_id', 'own-unitfit-%'), 'library_books') as { id: string; source_id: string; title: string; status: string; illustrations: unknown }[]
const bundles = must(await db.from('play_book_bundles').select('id,book_id,revision,status,elements_sha256,elements').in('book_id', books.map((b) => b.id)).is('edition_id', null), 'play_book_bundles') as { id: string; book_id: string; revision: number; status: string; elements_sha256: string; elements: Record<string, any> }[]
const latest = new Map<string, (typeof bundles)[number]>()
for (const b of bundles) { const o = latest.get(b.book_id); if (!o || b.revision > o.revision) latest.set(b.book_id, b) }

const rows: any[] = []
for (const st of stories) {
  const book = books.find((b) => b.source_id === `own-unitfit-${st.unit}`)
  if (!book) { rows.push({ unitNo: st.unitNo, story_id: st.id, title: st.title, error: '책 행 없음' }); continue }
  const bun = latest.get(book.id)
  const ills = sortedIlls(book.illustrations) as { idx: number; url: string; sha256?: string; art?: { source?: string; round?: string } }[]
  const pages: any[] = []
  for (const [i, ill] of ills.entries()) {
    const page = i + 1
    const fromArt = /Vocaflow-play-papercut/.test(String(ill.art?.source ?? ''))
    const m = manifest.find((a) => a.story_id === st.id && a.page === page)
    const buf = Buffer.from(await (await fetch(ill.url)).arrayBuffer())
    const storageOk = sha(buf) === ill.sha256
    const why: string[] = []
    if (!fromArt) why.push('옛 그림(그래픽 출처 없음)')
    else if (!m) why.push('manifest 에 그 쪽 없음')
    else {
      if (m.webp_sha256 !== ill.sha256) why.push('manifest sha ≠ DB sha')
      if (m.verdict !== 'pass') why.push(`manifest ${m.verdict}`)
      if (committedSha(m.webp) !== ill.sha256) why.push('커밋 webp 바이트 ≠ DB sha')
    }
    if (!storageOk) why.push('Storage 바이트 ≠ DB sha')
    const kind = why.length === 0 ? 'new' : !fromArt ? 'old' : 'unverified'
    const artReady = kind !== 'new' && !!m && m.verdict === 'pass' && committedSha(m.webp) === m.webp_sha256 && m.webp_sha256 !== ill.sha256
    pages.push({ page, db_sha256: ill.sha256 ?? null, storage_ok: storageOk, kind, manifest_verdict: m?.verdict ?? null, manifest_sha256: m?.webp_sha256 ?? null, manifest_round: m?.round ?? null, art_ready_not_swapped: artReady, why })
  }
  const n = pages.length
  const newP = pages.filter((p) => p.kind === 'new').map((p) => p.page)
  const oldP = pages.filter((p) => p.kind !== 'new').map((p) => p.page)
  const readyP = pages.filter((p) => p.art_ready_not_swapped).map((p) => p.page)
  const missingP = oldP.filter((p) => !readyP.includes(p))
  const verdicts: Record<string, number> = {}
  for (const p of pages) if (p.kind !== 'new') verdicts[p.manifest_verdict ?? 'none'] = (verdicts[p.manifest_verdict ?? 'none'] ?? 0) + 1
  const status = oldP.length === 0 ? 'new_complete' : readyP.length === oldP.length ? 'swap_candidate' : readyP.length ? 'partial_art_wait' : 'graphics_request'
  rows.push({
    unitNo: st.unitNo, story_id: st.id, title: st.title, book_id: book.id,
    bundle: bun ? { id: bun.id, revision: bun.revision, status: bun.status, release: bun.elements?.release ?? null, elements_sha256: bun.elements_sha256 } : null,
    pages: n, story_pages: st.pages.length, new_pages: newP, old_pages: oldP, art_ready_not_swapped: readyP, truly_missing: missingP, old_manifest_verdicts: verdicts, status, page_detail: pages,
  })
}

const summary = {
  stories: rows.length,
  new_complete: rows.filter((r) => r.status === 'new_complete').length,
  with_old_art: rows.filter((r) => r.status !== 'new_complete').length,
  swap_candidate_books: rows.filter((r) => r.status === 'swap_candidate').length,
  partial_art_wait_books: rows.filter((r) => r.status === 'partial_art_wait').length,
  graphics_request_books: rows.filter((r) => r.status === 'graphics_request').length,
  pages_total: rows.reduce((a, r) => a + (r.pages ?? 0), 0),
  pages_new: rows.reduce((a, r) => a + (r.new_pages?.length ?? 0), 0),
  pages_old: rows.reduce((a, r) => a + (r.old_pages?.length ?? 0), 0),
  pages_art_ready_not_swapped: rows.reduce((a, r) => a + (r.art_ready_not_swapped?.length ?? 0), 0),
  pages_truly_missing: rows.reduce((a, r) => a + (r.truly_missing?.length ?? 0), 0),
  storage_mismatch_pages: rows.reduce((a, r) => a + (r.page_detail?.filter((p: any) => !p.storage_ok).length ?? 0), 0),
  art: { repo: 'Vocaflow-play-papercut', ref: ART_REF, commit: artCommit, since: sinceCommit, commits_since: commitsSince, manifest_sha256: sha(manifestRaw), isl1_manifest_changes_since: changedSince },
}
const made_at = new Date().toISOString()
fs.writeFileSync(path.join(HERE, 'isl1-old-art.json'), JSON.stringify({ schema: 'isl1-old-art/1', made_at, rule: { new: 'r23 build.mts R17 넷(출처·manifest sha·pass·커밋 바이트·Storage 바이트)', art_ready_not_swapped: '옛 쪽인데 그래픽 커밋 manifest 에 pass · 커밋 webp 바이트 sha = manifest sha', swap_candidate: '책의 옛 쪽 전부가 art_ready (swap-pages-r9 책 단위 규칙) — 두 AI 쪽 판정 + 계획 sha 뒤에만', partial_art_wait: '옛 쪽 일부만 그래픽 pass — 책 단위로 남은 쪽을 기다림(남은 쪽은 그래픽 요청)', graphics_request: '옛 쪽에 그래픽 pass 그림 없음' }, summary, rows }, null, 1) + '\n')
console.log(JSON.stringify(summary))
for (const r of rows) console.log(r.unitNo, r.story_id, `${r.new_pages?.length}/${r.pages}`, 'old', r.old_pages?.join(','), 'ready', r.art_ready_not_swapped?.join(','), r.status, JSON.stringify(r.old_manifest_verdicts), r.bundle?.revision, r.bundle?.release)
