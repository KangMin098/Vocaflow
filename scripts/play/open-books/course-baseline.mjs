// scripts/play/open-books/course-baseline.mjs
// 열리는 책 7차 §4 — 섬 1~2 코스 불변 대조 기준(읽기만 · DB 쓰기 0).
// 기준 = ① 운영 채널(play_bundle_releases channel default)이 가리키는 발행 콘텐츠 묶음(play_content_bundles.manifest)의
//        묶음 전체·코스·단원·섬·퀴즈별 정규 JSON sha256 ② 운영 승인 책 꾸러미(play_book_bundles status approved) id·elements_sha256
//        ③ 섬 1~2 저장소 파일(main 정본) 바이트 sha256.
// 실행: node --env-file=<main>/apps/web/.env.local --tls-max-v1.2 scripts/play/open-books/course-baseline.mjs [--out <json>] [--check <기준 json>]
//   --check: 지금 모습을 기준 파일과 견줘 바뀐 항목을 출력하고 다르면 exit 1.
import crypto from 'node:crypto'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { createRequire } from 'node:module'

const MAIN = 'D:/workspace/Vocaflow-main-serving'
const { createClient } = createRequire(MAIN + '/apps/web/package.json')('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const canon = (v) => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v
const sha = (v) => crypto.createHash('sha256').update(typeof v === 'string' || Buffer.isBuffer(v) ? v : JSON.stringify(canon(v))).digest('hex')
const must = ({ data, error }, what) => { if (error) throw new Error(`${what}: ${error.message}`); return data }

const rel = must(await db.from('play_bundle_releases').select('channel,bundle_id,bundle_revision').order('channel'), 'releases')
const content = {}
for (const r of rel) {
  const b = must(await db.from('play_content_bundles').select('id,revision,status,manifest').eq('id', r.bundle_id).single(), `bundle ${r.bundle_id}`)
  const m = b.manifest ?? {}
  const per = (k, id = (x) => x.id ?? x.unitId) => Object.fromEntries((m[k] ?? []).map((x) => [`${id(x)}@${x.revision ?? ''}`, sha(x)]))
  content[r.channel] = { bundle_id: b.id, revision: b.revision, status: b.status, release_revision: r.bundle_revision, manifest_sha256: sha(m), islands: per('islands'), units: per('units'), courses: per('courses'), quizzes: per('quizzes', (x) => x.unitId ?? x.id) }
}
const approved = must(await db.from('play_book_bundles').select('id,book_id,edition_id,revision,elements_sha256').eq('status', 'approved').order('id'), 'approved')
const FILES = ['apps/web/src/lib/play-content/island-one.ts', 'apps/web/src/lib/play-factory/guide-words.ts', 'apps/web/src/lib/play-content/voice-g1.json', 'apps/web/src/lib/play-content/narration-directions.json', 'apps/web/src/lib/play-content/today-book-shelf.ts', 'apps/web/src/lib/play-content/picture-walk.ts']
const files = Object.fromEntries(FILES.map((f) => { const p = path.join(MAIN, f); return [f, fs.existsSync(p) ? sha(fs.readFileSync(p)) : null] }))
// ④ 옛 녹음(19차 · R13): main 에 커밋된 아이 화면 소리 파일(apps/web/public/kids/media 아래 wav·mp3·m4a·ogg) 바이트 sha256 — 「옛 녹음 해시 불변」을 직접 보인다.
const tracked = execFileSync('git', ['-C', MAIN, 'ls-files', 'apps/web/public/kids/media'], { maxBuffer: 64 << 20 }).toString('utf8').split(/\r?\n/).filter((p) => /\.(wav|mp3|m4a|ogg)$/i.test(p)).sort()
const recordings = Object.fromEntries(tracked.map((p) => { const full = path.join(MAIN, p); return [p, fs.existsSync(full) ? sha(fs.readFileSync(full)) : null] }))
const now = { made_at: new Date().toISOString(), content, approved_books: Object.fromEntries(approved.map((a) => [a.id, a.elements_sha256])), files, recordings }

if (val('check')) {
  const base = JSON.parse(fs.readFileSync(val('check'), 'utf8'))
  const diff = []
  const cmp = (a, b, at) => {
    const keys = new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])
    for (const k of keys) {
      const x = a?.[k], y = b?.[k]
      if (x && y && typeof x === 'object' && typeof y === 'object') cmp(x, y, `${at}.${k}`)
      else if (x !== y) diff.push(`${at}.${k}: ${x ?? '없음'} → ${y ?? '없음'}`)
    }
  }
  cmp({ content: base.content, approved_books: base.approved_books, files: base.files }, { content: now.content, approved_books: now.approved_books, files: now.files }, '')
  // 옛 기준(12-22)에는 recordings 가 없다 — 있을 때만 견준다(없던 칸을 「다름」으로 세지 않음). 새로 생긴 녹음 파일은 다름이 아니라 더함으로 따로 센다.
  let addedRec = 0
  if (base.recordings) { for (const [p, v] of Object.entries(base.recordings)) if (now.recordings[p] !== v) diff.push(`.recordings.${p}: ${v ?? '없음'} → ${now.recordings[p] ?? '없음'}`); addedRec = Object.keys(now.recordings).filter((p) => !(p in base.recordings)).length }
  if (!base.recordings) console.log(`(기준에 녹음 칸 없음 — 녹음 ${Object.keys(now.recordings).length}개는 새 기준에서부터 본다)`)
  else console.log(`녹음 ${Object.keys(base.recordings).length}개 견줌 · 새로 더한 녹음 ${addedRec}`)
  console.log(diff.length ? diff.join('\n') : `같음 — 기준 ${base.made_at}`)
  process.exit(diff.length ? 1 : 0)
}
const out = val('out')
if (out) fs.writeFileSync(out, JSON.stringify(now, null, 1) + '\n')
console.log(JSON.stringify({ channels: Object.keys(content), ...Object.fromEntries(Object.entries(content).map(([c, v]) => [c, { bundle: `${v.bundle_id}@${v.revision}`, manifest: v.manifest_sha256.slice(0, 12), islands: Object.keys(v.islands).length, units: Object.keys(v.units).length, courses: Object.keys(v.courses).length, quizzes: Object.keys(v.quizzes).length }])), approved_books: approved.length, recordings: Object.keys(recordings).length, files: Object.fromEntries(Object.entries(files).map(([f, s]) => [path.basename(f), s?.slice(0, 12) ?? null])) }, null, 1))
