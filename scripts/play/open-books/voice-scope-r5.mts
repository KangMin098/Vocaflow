// scripts/play/open-books/voice-scope-r5.mts
// 열리는 책 5차 §3 — 새 음성 범위를 한 건으로 고정한다(승인 요청용 · TTS 호출 없음 · 대기열 쓰기는 --enqueue 일 때만).
//   ① 새 본문 16권(섬 1 · ASB) 또렷한 벌 낭독 — 연출표는 draftDirection(섬 1)로 scripts/kids/voice/asb-r5-directions.json 에 쓴다
//   ② 이끎 책 영어 클립(book-guide-lines.json 영어 model 줄 중 실행자 색인 guide 맵·파일에 없는 것)
//   ③ 미리 만나기 낱말 클립 word/<w> — 자체 이야기 미리 만나기 낱말(premeet-teach-words.json)
// 색인·장부·파일 확인은 실행자 위치(--runner, 기본 main-serving)의 것을 쓴다 — 이 가지의 색인은 비어 있다.
// 실행(apps/web):
//   node --env-file=<.env.local> <tsx> --tsconfig tsconfig.json ../../scripts/play/open-books/voice-scope-r5.mts [--runner D:/workspace/Vocaflow-main-serving]
//   … --only <책 id,…>   두 AI 일치 책만
//   … --enqueue --confirm-sha <sha> --by <누가>   sha 가 같을 때만 실행자 대기열 잠금을 잡고 넣고 그 항목만 approved
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { draftDirection } from '../../../apps/web/src/lib/play-content/narration'
import { loadConfig } from '../../kids/voice/queue/config.mjs'
import { buildScope, scopeSha } from '../../kids/voice/queue/cli.mjs'
import { assemble, dedupe, totals } from '../../kids/voice/queue/assemble.mjs'
import { guideTargets, textCheck } from '../../kids/voice/queue/targets.mjs'
import { enqueue, readJsonFile, writeJsonFile } from '../../kids/voice/queue/queue.mjs'
import { acquireLock } from '../../kids/voice/queue/lock.mjs'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
const RUNNER = val('runner') ?? 'D:/workspace/Vocaflow-main-serving'
const QDIR = path.join(RUNNER, 'scripts/kids/voice/queue')
const ROOT = path.resolve('../..')
const ROUND = 'play-open-books-r5'
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

// ① 16권 연출표
const { data, error } = await db.from('library_books').select('id,title,illustrations').eq('source', 'african_storybook').eq('status', 'ready').eq('curation_metadata->sourcing->>round', 'play-open-books-r4').order('title')
if (error || !data) throw new Error(`16권 조회 실패: ${error?.message}`)
if (data.length !== 16) throw new Error(`새 본문 ready 가 16 이 아니다: ${data.length}`)
type Ill = { idx: number; alt?: string }
// --only <id,…> — 두 AI 가 아이용·쓰임·글그림 대조 모두 일치한 책만(5차 판정 · 나머지는 낭독 몫을 쓰지 않는다)
const ONLY = val('only')?.split(',').map((x) => x.trim()).filter(Boolean) ?? null
const picked = ONLY ? data.filter((b: { id: string }) => ONLY.includes(b.id)) : data
if (ONLY && picked.length !== ONLY.length) throw new Error(`--only 중 16권에 없는 id: ${ONLY.length - picked.length}`)
const dirs = picked.map((b: { id: string; title: string; illustrations: Ill[] }) => {
  const pages = [...b.illustrations].sort((a, c) => a.idx - c.idx).map((i) => (i.alt ?? '').trim()).filter(Boolean)
  return { ...draftDirection({ id: b.id, title: b.title, pages, island: 1 }), island: 1 }
})
writeJsonFile(path.join(ROOT, 'scripts/kids/voice/asb-r5-directions.json'), { source: 'library_books african_storybook play-open-books-r4 ready (열리는 책 5차)', directions: dirs })

const { cfg, cast } = loadConfig()
const ledger = readJsonFile(path.join(QDIR, 'ledger.json'), { clips: {} })
const index = readJsonFile(path.join(RUNNER, 'apps/web/src/lib/play-content/voice-g1.json'), {})
const base = { cfg, cast, ledger, guideLines: { clips: [] }, index, sets: ['clear'] }
const narration = buildScope({ ...base, directions: dirs, include: { narration: true, number: false, guide: false, check: false } })

// ② 이끎 영어 — 실행자 색인·실행자 public 파일 기준
const lines = readJsonFile(path.join(ROOT, 'scripts/kids/voice/book-guide-lines.json'), { clips: [] })
const guideSegs = guideTargets(cast, { model: cfg.model, lines, index, exists: (p: string) => fs.existsSync(path.join(RUNNER, 'apps/web/public', p)) })
// ③ 미리 만나기 낱말
const teach = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/play/own-stories/premeet-teach-words.json'), 'utf8')).stories as Record<string, string[]>
const words = [...new Set(Object.values(teach).flat().map((w) => w.toLowerCase()))].sort()
const role = cast.roles.model
const wordSegs = words.filter((w) => !(index.word ?? {})[`word/${w}`]).map((w, i) => ({ id: `word/${w}`, out: `/kids/media/${cast.revision}/word/${w}.wav`, group: 'word', kind: 'word', lane: 'production', priority: 1, lang: 'en', text: w, voice: role.voice, style: role.style, model: cfg.model, order: i }))

const extra = [...guideSegs, ...wordSegs]
const rejected = [...narration.rejected]
const ok = []
for (const s of extra) { const why = textCheck(s, { sayAs: [] }); if (why.length) rejected.push({ id: s.id, why }); else ok.push(s) }
const { fresh, reused } = dedupe(ok, ledger.clips)
const requests = [...narration.requests, ...assemble(fresh, cfg)].map((r) => ({ ...r, priority: 0, round: ROUND }))
const ids = requests.map((r) => r.id)
const sha = scopeSha(ids)
const part = (pred: (r: { group?: string; book_id?: string }) => boolean) => totals(requests.filter(pred), cfg)
const guideBooks = [...new Set(guideSegs.map((s: { id: string }) => s.id.replace(/^guide\//, '').replace(/-(open|point|link)$/, '')))]
console.log(JSON.stringify({
  narration_16: part((r) => !!r.book_id), guide_en: part((r) => r.group === 'guide'), premeet_words: part((r) => r.group === 'word'),
  all: totals(requests, cfg), guide_books: guideBooks.length, guide_clips: guideSegs.length, words: wordSegs.map((s) => s.id),
  reused_from_ledger: narration.reused.length + reused.length, rejected: rejected.map((x) => `${x.id}: ${x.why.join(',')}`), scope_sha: sha,
}, null, 1))

if (args.includes('--enqueue')) {
  if (val('confirm-sha') !== sha) { console.error(`범위 sha 가 다르다: 지금 ${sha}`); process.exit(2) }
  if (rejected.length) { console.error('글 검사 걸림이 있어 넣지 않는다'); process.exit(2) }
  const lock = acquireLock({ file: path.join(QDIR, '.run.lock') })
  if (!lock.ok) { console.error(`대기열 잠금 중(실행자 실행 중일 수 있음): ${JSON.stringify(lock.holder)}`); process.exit(3) }
  try {
    const qf = path.join(QDIR, 'queue.json')
    const q = readJsonFile(qf, null)
    if (!q?.items) throw new Error('대기열 파일 없음')
    const at = new Date().toISOString()
    const res = enqueue(q, requests, at)
    const mine = new Set(ids)
    let approved = 0
    for (const it of q.items) if (mine.has(it.id) && it.state === 'queued' && it.approved !== true) { it.approved = true; approved++ }
    q.approvals = [...(q.approvals ?? []), { sha, requests: ids.length, at, by: val('by') ?? 'user-chat', scope: '새 본문 16권 clear + 이끎 영어 + 미리 만나기 낱말 (열리는 책 5차)' }]
    writeJsonFile(qf, q)
    console.log(JSON.stringify({ ...res, approved }))
  } finally { lock.release() }
}
