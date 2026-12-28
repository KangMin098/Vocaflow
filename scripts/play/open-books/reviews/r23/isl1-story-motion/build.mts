// scripts/play/open-books/reviews/r23/isl1-story-motion/build.mts
// 23차-2 — 섬 1 유닛 맞춤 이야기 31편 「보는 이야기」 넘김표(움직임 공장용). 읽기만: DB 조회 · Storage 그림 내려받아 sha · 그래픽 가지 git 읽기.
// 쓰기 0(DB·Storage·대기열·장부 어디에도 안 씀). 출력은 이 폴더의 timetable.json · table.md 뿐.
//   ① 쪽 그림(R17): library_books.illustrations 쪽마다 — art 출처가 그래픽 가지 · 그래픽 가지 커밋의 manifest 가 같은 쪽 webp_sha256·pass ·
//      그 커밋의 webp 바이트 sha 가 같음 · Storage 바이트 sha 가 같음 — 넷 다 맞아야 새 그림. 꾸러미 read_aloud.text_picture_judges 의 sha 가
//      지금 쪽 sha(bookPagesSha)와 같은지도 본다.
//   ② 낭독 뜻 검증(R14): audit-records/<bundle_id>.json 을 narrationAuditGate(앱과 같은 함수)에 지금 꾸러미와 함께 넣는다.
//   ③ 문장 시간: narration_v2.sentences[].start = clear 쪽 이어 붙임(elements.narration[set=clear] 쪽 소리) 안의 시작 초(publish.mjs nextElementsV2).
//      끝 = 같은 쪽 다음 문장 start(마지막 문장은 쪽 소리 seconds). 문장 클립 자체는 0..seconds 로 따로 적는다(clear · story 두 벌).
// 실행(apps/web):
//   node --env-file=D:/workspace/Vocaflow-main-serving/apps/web/.env.local --tls-max-v1.2 ../../node_modules/tsx/dist/cli.mjs --conditions=react-server \
//     --tsconfig tsconfig.json ../../scripts/play/open-books/reviews/r23/isl1-story-motion/build.mts [--art D:/workspace/Vocaflow-play-papercut] [--art-ref feat/play-papercut]
// 재실행 안전: 읽기만. 같은 DB·같은 커밋이면 같은 표(made_at 만 다름).
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { narrationAuditGate, auditClips } from '../../../../../../apps/web/src/lib/play-factory/narration-audit'
import { bookPagesSha } from '../../../../../../apps/web/src/lib/play-factory/open-book-sha'
import { sortedIlls } from '../../../../../../apps/web/src/lib/play-factory/open-book-eval'
import { bundleSha256 } from '../../../../../../apps/web/src/lib/play-factory/book-bundle-hash'

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
const REPO = path.resolve(HERE, '../../../../../..')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const ART = val('art') ?? 'D:/workspace/Vocaflow-play-papercut'
const ART_REF = val('art-ref') ?? 'feat/play-papercut'
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex')
const must = <T>(r: { data: T; error: { message: string } | null }, w: string): T => { if (r.error) throw new Error(`${w}: ${r.error.message}`); return r.data }
const r3 = (x: number) => Math.round(x * 1000) / 1000

// 대상 31편 = 8차 두 AI 통과본(유닛 1~31) — library_books source 'manual' · source_id 'own-unitfit-<unit>'
const passed = JSON.parse(fs.readFileSync(path.join(REPO, 'scripts/play/own-stories/unit-fit-passed-20261223.json'), 'utf8')) as { stories: { id: string; unitNo: number; unit: string; title: string; pages: { n: number; text: string }[] }[] }
const stories = passed.stories.slice().sort((a, b) => a.unitNo - b.unitNo)

// 그래픽 가지 커밋(R17 — 커밋된 것만)
const git = (...a: string[]) => execFileSync('git', ['-C', ART, ...a], { maxBuffer: 64 << 20 })
const artCommit = git('rev-parse', ART_REF).toString().trim()
type Art = { story_id: string; page: number; verdict: string; webp: string; webp_sha256: string; round?: string; judge?: string }
const manifest = JSON.parse(git('show', `${artCommit}:art-src/game/story/manifest.json`).toString()) as Art[]
const blobSha = new Map<string, string>()
const committedSha = (p: string, c = artCommit) => { const k = `${c}:${p}`; if (!blobSha.has(k)) { try { blobSha.set(k, sha(git('cat-file', 'blob', k))) } catch { blobSha.set(k, '') } } return blobSha.get(k)! }
// 앞 판: manifest 를 바꾼 커밋마다 그 때의 manifest — DB 그림이 지금 판이 아니면, 예전 커밋에 판정과 바이트가 같은 sha 로 있었는지 본다.
const history = git('log', '--format=%H', ART_REF, '--', 'art-src/game/story/manifest.json').toString().trim().split(/\s+/).filter(Boolean)
const oldManifests = history.filter((c) => c !== artCommit).map((c) => ({ commit: c, items: JSON.parse(git('show', `${c}:art-src/game/story/manifest.json`).toString()) as Art[] }))
const findOld = (story: string, page: number, s: string) => { for (const m of oldManifests) { const a = m.items.find((x) => x.story_id === story && x.page === page && x.webp_sha256 === s); if (a) return { commit: m.commit, verdict: a.verdict, round: a.round ?? null, bytes_ok: committedSha(a.webp, m.commit) === s } } return null }

const books = must(await db.from('library_books').select('id,source_id,title,status,illustrations').eq('source', 'manual').like('source_id', 'own-unitfit-%'), 'library_books') as { id: string; source_id: string; title: string; status: string; illustrations: unknown }[]
const ids = books.map((b) => b.id)
const bundles = must(await db.from('play_book_bundles').select('id,book_id,revision,status,elements_sha256,elements').in('book_id', ids).is('edition_id', null), 'play_book_bundles') as { id: string; book_id: string; revision: number; status: string; elements_sha256: string; elements: Record<string, any> }[]
const latest = new Map<string, (typeof bundles)[number]>()
for (const b of bundles) { const o = latest.get(b.book_id); if (!o || b.revision > o.revision) latest.set(b.book_id, b) }

const rows: any[] = []
const timetable: any[] = []
for (const st of stories) {
  const book = books.find((b) => b.source_id === `own-unitfit-${st.unit}`)
  const row: any = { unitNo: st.unitNo, story_id: st.id, title: st.title, book_id: book?.id ?? null }
  if (!book) { rows.push({ ...row, unusable: ['책 행 없음'] }); continue }
  const bun = latest.get(book.id)
  const el = bun?.elements ?? {}
  row.bundle = bun ? { id: bun.id, revision: bun.revision, status: bun.status, release: el.release ?? null, elements_sha256: bun.elements_sha256, stored_sha_ok: bundleSha256(el as any) === bun.elements_sha256 } : null

  // ① 쪽 그림
  const ills = sortedIlls(book.illustrations) as { idx: number; url: string; alt: string; sha256?: string; art?: { source?: string; round?: string } }[]
  const pages: any[] = []
  for (const [i, ill] of ills.entries()) {
    const pageNo = i + 1
    const why: string[] = []
    const fromArt = /Vocaflow-play-papercut/.test(String(ill.art?.source ?? ''))
    if (!fromArt) why.push('옛 그림(그래픽 출처 없음)')
    const m = manifest.find((a) => a.story_id === st.id && a.page === pageNo)
    let older: ReturnType<typeof findOld> = null
    if (fromArt && m && m.webp_sha256 !== ill.sha256) older = findOld(st.id, pageNo, ill.sha256 ?? '')
    if (fromArt) {
      if (!m) why.push('그래픽 manifest 에 그 쪽 없음')
      else {
        if (m.webp_sha256 !== ill.sha256) why.push('manifest sha ≠ DB sha')
        if (m.verdict !== 'pass') why.push(`manifest 판정 ${m.verdict}`)
        if (committedSha(m.webp) !== ill.sha256) why.push('커밋된 webp 바이트 sha ≠ DB sha')
      }
      const buf = Buffer.from(await (await fetch(ill.url)).arrayBuffer())
      if (sha(buf) !== ill.sha256) why.push('Storage 바이트 sha ≠ DB sha')
    }
    const kind = why.length === 0 ? 'current' : !fromArt ? 'old' : older && older.verdict === 'pass' && older.bytes_ok ? 'superseded' : 'unverified'
    pages.push({ page: pageNo, url: ill.url, sha256: ill.sha256 ?? null, art_round: ill.art?.round ?? null, manifest_round: m?.round ?? null, manifest_verdict: m?.verdict ?? null, manifest_sha256: m?.webp_sha256 ?? null, older_commit: older, kind, new_art: why.length === 0, why })
  }
  const pagesSha = bookPagesSha(ills.map((i) => ({ text: i.alt ?? '', url: i.url ?? '' })))
  const tpj = (el.read_aloud?.text_picture_judges ?? []) as { sha?: string; verdict?: string; model?: string }[]
  const tpjOk = tpj.filter((j) => j.sha === pagesSha && j.verdict === 'agree').length
  const pendingInArt = manifest.filter((a) => a.story_id === st.id && a.verdict === 'pass' && !pages.find((p) => p.page === a.page && p.sha256 === a.webp_sha256)).map((a) => a.page)
  row.art = { pages: ills.length, story_pages: st.pages.length, new_pages: pages.filter((p) => p.new_art).length, superseded_pages: pages.filter((p) => p.kind === 'superseded').length, old_pages: pages.filter((p) => p.kind === 'old').length, unverified_pages: pages.filter((p) => p.kind === 'unverified').length, rounds: [...new Set(pages.map((p) => p.art_round).filter(Boolean))], text_picture_judges_on_current_pages: tpjOk, art_pass_not_in_db: pendingInArt, page_detail: pages }

  // ② 낭독 뜻 검증(R14)
  const recFile = bun ? path.join(REPO, 'scripts/play/open-books/audit-records', `${bun.id}.json`) : null
  let rec: any = null
  if (recFile && fs.existsSync(recFile)) rec = JSON.parse(fs.readFileSync(recFile, 'utf8'))
  const gate = bun ? narrationAuditGate(rec, el, bun.elements_sha256) : { ok: false, reasons: ['꾸러미 없음'] }
  const v2 = (el.narration_v2?.sentences ?? []) as any[]
  const dirS = new Map(((el.narration_v2?.direction?.sentences ?? []) as any[]).map((s) => [s.id, s]))
  row.r14 = {
    ok: gate.ok, reasons: gate.reasons, record: rec ? path.relative(REPO, recFile!).replace(/\\/g, '/') : null,
    model: rec?.model ?? null, served_models: rec?.served_models ?? null, heard: rec?.heard ?? null, clips_in_record: rec?.clips ?? null, clips_now: auditClips(el).length,
    meaning_changes: rec?.meaning_changes?.length ?? null, name_only: rec?.name_only?.length ?? null,
    no_clip_clear: v2.filter((s) => !s.clear).map((s) => s.id), no_clip_story: v2.filter((s) => !s.story).map((s) => s.id),
  }

  // ③ 문장 시간표
  const pageAudio = new Map<number, any>(((el.narration ?? []) as any[]).filter((n) => (n.set ?? 'clear') === 'clear').map((n) => [Number(n.page), n]))
  const sents = v2.map((s, i) => {
    const pa = pageAudio.get(Number(s.page))
    const next = v2.slice(i + 1).find((x) => x.page === s.page && typeof x.start === 'number')
    const startsMatch = pa ? (pa.sentence_starts ?? []).some((x: any) => x.sentence === s.id && x.start === s.start) : false
    const pageEnd = typeof s.start === 'number' && pa ? (next ? next.start : pa.seconds) : null
    return {
      id: s.id, page: s.page, text: s.text, speaker: s.speaker, refrain_of: dirS.get(s.id)?.refrain_of ?? null,
      page_clear: typeof s.start === 'number' && pa ? { audio: pa.audio, audio_sha256: pa.sha256, page_seconds: pa.seconds, start: r3(s.start), end: r3(pageEnd!), starts_match_page_audio: startsMatch } : null,
      clear: s.clear ? { url: s.clear.url, sha256: s.clear.sha256, start: 0, end: s.clear.seconds, seconds: s.clear.seconds, model: s.clear.model, voice: s.clear.voice } : null,
      story: s.story ? { url: s.story.url, sha256: s.story.sha256, start: 0, end: s.story.seconds, seconds: s.story.seconds, model: s.story.model, voice: s.story.voice } : null,
    }
  })
  // 이어 듣기 줄(seq): 문장 클립을 차례대로 틈 0 으로 이은 시각 — 클립 하나라도 없으면 그 벌의 seq 는 그 문장에서 끊긴다(null).
  for (const set of ['clear', 'story'] as const) {
    let t = 0, broken = false
    for (const s of sents as any[]) {
      const c = s[set]
      if (!c || broken) { broken = true; s[`seq_${set}`] = null; continue }
      s[`seq_${set}`] = { start: r3(t), end: r3(t + c.seconds) }; t += c.seconds
    }
  }
  const timed = sents.filter((s) => s.clear).length
  const pageTimed = sents.filter((s) => s.page_clear && s.page_clear.starts_match_page_audio).length
  const pagesWithAudio = [...new Set(v2.map((s) => Number(s.page)))].filter((p) => pageAudio.has(p))
  const pageTotal = pagesWithAudio.reduce((a, p) => a + Number(pageAudio.get(p).seconds), 0)
  row.time = {
    sentences: sents.length, timed, page_timed: pageTimed, clear_clips: sents.filter((s) => s.clear).length, story_clips: sents.filter((s) => s.story).length,
    pages_with_clear_audio: pagesWithAudio.length, pages_in_narration: new Set(v2.map((s) => s.page)).size,
    clear_page_seconds_total: r3(pageTotal), clear_clip_seconds_total: r3(sents.reduce((a, s) => a + (s.clear?.seconds ?? 0), 0)), story_clip_seconds_total: r3(sents.reduce((a, s) => a + (s.story?.seconds ?? 0), 0)),
  }

  const unusable: string[] = []
  if (!bun) unusable.push('꾸러미 없음')
  else if (!row.bundle.stored_sha_ok) unusable.push('꾸러미 저장 sha 불일치')
  if (row.art.new_pages !== row.art.pages) {
    const parts = [`새 그림 ${row.art.new_pages}/${row.art.pages}`]
    if (row.art.superseded_pages) parts.push(`그래픽이 다시 그린 앞 판 ${row.art.superseded_pages}`)
    if (row.art.old_pages) parts.push(`옛 낱말 카드 그림 ${row.art.old_pages}`)
    if (row.art.unverified_pages) parts.push(`근거 못 찾음 ${row.art.unverified_pages}`)
    unusable.push(parts.join(' — '))
  }
  if (row.art.pages !== row.art.story_pages) unusable.push(`쪽 수 ${row.art.pages} ≠ 이야기 ${row.art.story_pages}`)
  if (!gate.ok) unusable.push(`R14 ${gate.reasons.join(',').replace(/narration\./g, '')}`)
  if (timed !== sents.length || !sents.length) unusable.push(`clear 클립 없는 문장 ${sents.length - timed}/${sents.length}`)
  row.usable = unusable.length === 0
  row.r14_usable = gate.ok && timed === sents.length && sents.length > 0
  row.unusable = unusable
  rows.push(row)
  timetable.push({ unitNo: st.unitNo, story_id: st.id, title: st.title, book_id: book.id, bundle_id: bun?.id ?? null, revision: bun?.revision ?? null, elements_sha256: bun?.elements_sha256 ?? null, r14_ok: gate.ok, new_art_complete: row.art.new_pages === row.art.pages, usable: row.usable, totals: row.time, sentences: sents })
}

const summary = {
  stories: rows.length,
  new_art_complete: rows.filter((r) => r.art && r.art.pages > 0 && r.art.new_pages === r.art.pages).length,
  r14_pass: rows.filter((r) => r.r14?.ok).length,
  fully_timed: rows.filter((r) => r.time && r.time.sentences > 0 && r.time.timed === r.time.sentences).length,
  fully_page_timed: rows.filter((r) => r.time && r.time.sentences > 0 && r.time.page_timed === r.time.sentences).length,
  r14_and_timed: rows.filter((r) => r.r14_usable).length,
  usable: rows.filter((r) => r.usable).length,
  art: { repo: 'Vocaflow-play-papercut', ref: ART_REF, commit: artCommit, manifest: 'art-src/game/story/manifest.json', manifest_commits_checked: history.length },
}
const made_at = new Date().toISOString()
const basis = {
  page_clear: 'start·end = clear 쪽 소리(elements.narration[set=clear, page] 의 audio wav) 안의 초. start 는 narration_v2.sentences[].start(publish.mjs nextElementsV2 가 그 쪽 소리 sentence_starts 에서 옮김), end = 같은 쪽 다음 문장 start · 마지막 문장은 쪽 소리 seconds. starts_match_page_audio = 쪽 소리의 sentence_starts 와 같은지.',
  clear_story: '문장 클립(clear·story) 기준: 각 클립 파일 0 .. seconds. seq_clear·seq_story = 같은 벌 클립을 문장 차례대로 틈 0 으로 이은 줄의 시각(클립이 빠지면 거기서 null). 쪽 소리 wav 는 R14 듣기 판정(auditClips = 문장 클립만)에 들어 있지 않다 — 검증된 낭독만 쓰려면 문장 클립을 쓴다. story 벌은 쪽 소리가 없다.',
  r14: 'narrationAuditGate(audit-records/<bundle_id>.json, 지금 elements, 지금 elements_sha256).ok — elements_sha256·clips_sha 같음 · served_models 가 러너(gemini-3.8-flash) 아님 · 클립 전수 들음 · meaning_changes 0.',
  r17: '쪽마다 art 출처 = 그래픽 가지 · 그 가지 커밋 manifest 의 같은 쪽 webp_sha256 = DB sha · 판정 pass · 커밋된 webp 바이트 sha = DB sha · Storage 바이트 sha = DB sha.',
  use: '움직임 공장은 r14_ok=true 행의 문장 클립만 쓴다. usable=true = R14 + 새 그림 다 됨(R17) + 문장마다 clear 클립.',
}
fs.writeFileSync(path.join(HERE, 'timetable.json'), JSON.stringify({ schema: 'isl1-story-motion/1', made_at, basis, summary, stories: timetable }, null, 1) + '\n')
fs.writeFileSync(path.join(HERE, 'rows.json'), JSON.stringify({ made_at, summary, rows: rows.map((r) => ({ ...r, art: r.art ? { ...r.art, page_detail: r.art.page_detail.map((p: any) => ({ page: p.page, sha256: p.sha256, kind: p.kind, art_round: p.art_round, manifest_sha256: p.manifest_sha256, manifest_round: p.manifest_round, older_commit: p.older_commit, why: p.why })) } : null })) }, null, 1) + '\n')

// 표(.md)
const L: string[] = []
L.push('# 섬 1 유닛 맞춤 이야기 31편 — 보는 이야기 낭독 넘김표', '')
L.push(`> 23차-2 · 만든 때 ${made_at} · 도구 \`build.mts\`(읽기만) · 문장별 시간표 [timetable.json](./timetable.json) · 행 상세 [rows.json](./rows.json)`, '')
L.push(`- 그림 근거: 그래픽 가지 \`${ART_REF}\` 커밋 \`${artCommit.slice(0, 9)}\` 의 \`art-src/game/story/manifest.json\` + 커밋된 webp 바이트 + Storage 바이트 sha`)
L.push(`- 낭독 근거: \`scripts/play/open-books/audit-records/<bundle_id>.json\` → \`narrationAuditGate\``)
L.push(`- 시각 기준: ${basis.page_clear} ${basis.clear_story}`, '')
L.push(`요약: 이야기 **${summary.stories}** · 새 그림 다 됨 **${summary.new_art_complete}** · R14 통과 **${summary.r14_pass}** · 문장 시각 다 있음(문장 클립 기준) **${summary.fully_timed}** · 쪽 소리 기준까지 다 있음 **${summary.fully_page_timed}** · R14+시각 **${summary.r14_and_timed}** · 셋 다(R14·R17·시각) **${summary.usable}**`, '')
L.push('그림 칸: 새 = 지금 그래픽 커밋과 sha·바이트·판정 pass 가 같은 쪽 · 앞 판 = 그래픽 앞 커밋에 pass 로 있었으나 그 뒤 다시 그려 지금 manifest 와 sha 가 다른 쪽 · 옛 = 그래픽 출처 없는 낱말 카드 나란히 그림.', '')
L.push('| 유닛 | 이야기 | 꾸러미 rev | 새/쪽 | 앞 판 | 옛 | R14 | 문장 | clear 클립 | 쪽 소리 시각 | clear 합(초) | story 클립 | R14+시각 | 셋 다 | 못 쓰는 까닭 |')
L.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |')
for (const r of rows) {
  L.push(`| ${r.unitNo} | ${r.title} | ${r.bundle ? `${r.bundle.revision} ${r.bundle.release ?? r.bundle.status}` : '—'} | ${r.art ? `${r.art.new_pages}/${r.art.pages}` : '—'} | ${r.art?.superseded_pages ?? '—'} | ${r.art?.old_pages ?? '—'} | ${r.r14?.ok ? '통과' : (r.r14?.reasons ?? []).join(', ').replace(/narration\./g, '')} | ${r.time?.sentences ?? '—'} | ${r.time?.timed ?? '—'} | ${r.time?.page_timed ?? '—'} | ${r.time?.clear_clip_seconds_total ?? '—'} | ${r.time?.story_clips ?? '—'} | ${r.r14_usable ? '예' : '아니오'} | ${r.usable ? '예' : '아니오'} | ${r.unusable.join(' · ') || '—'} |`)
}
fs.writeFileSync(path.join(HERE, 'table.md'), L.join('\n') + '\n')
console.log(JSON.stringify(summary))
for (const r of rows) console.log(r.unitNo, r.title, r.art?.new_pages + '/' + r.art?.pages, r.r14?.ok, r.r14?.reasons?.join(','), r.time?.timed + '/' + r.time?.sentences, r.time?.page_timed, r.unusable.join(' · '))
