// scripts/play/open-books/fix-plan-r7-alias.mts
// 7차 §2 보정: fix-plan-r7 넣기에서 enqueue 가 같은 열쇠(글·목소리·말투·모델) 조각을 뺀 책 문장을, 그 열쇠를 가진 r7 조각의 aliases 로 남긴다.
// 책마다 따로 계획해 dedupe 의 aliases 가 책 사이에 생기지 않았다 — aliases 가 없으면 통과 클립이 그 책 문장(narration_v2)에 올라가지 않는다.
// TTS 호출 없음 · 요청 추가 없음 · 대기열 잠금 안에서 r7 항목의 조각 aliases 만 더한다(재실행 안전: 이미 있으면 건너뜀).
import path from 'node:path'
import { createRequire } from 'node:module'
import { loadConfig } from '../../kids/voice/queue/config.mjs'
import { buildScope } from '../../kids/voice/queue/cli.mjs'
import { readJsonFile, writeJsonFile } from '../../kids/voice/queue/queue.mjs'
import { acquireLock } from '../../kids/voice/queue/lock.mjs'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const RUNNER = 'D:/workspace/Vocaflow-main-serving'
const QDIR = path.join(RUNNER, 'scripts/kids/voice/queue')
const plan = readJsonFile(path.resolve('../../scripts/play/open-books/reviews/r7-fix-plan.json'), null) as { request_segments: { segments: string[] }[] }
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const { cfg, cast } = loadConfig()
const ledger = readJsonFile(path.join(QDIR, 'ledger.json'), { clips: {} })
const lock = acquireLock({ file: path.join(QDIR, '.run.lock') })
if (!lock.ok) { console.error(`대기열 잠금 중: ${JSON.stringify(lock.holder)}`); process.exit(3) }
try {
  const qf = path.join(QDIR, 'queue.json')
  const q = readJsonFile(qf, null)
  const r7 = q.items.filter((i: { round?: string }) => i.round === 'play-open-books-r7')
  const have = new Set(r7.flatMap((i: { segments: { id: string; aliases?: string[] }[] }) => i.segments.flatMap((s) => [s.id, ...(s.aliases ?? [])])))
  const missing = plan.request_segments.flatMap((r) => r.segments).filter((id) => !have.has(id))
  const out: string[] = []
  for (const id of missing) {
    const bookId = id.split('/')[1]
    const { data } = await db.from('play_book_bundles').select('elements').eq('book_id', bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1)
    const d = (data?.[0]?.elements as { narration_v2?: { direction?: Record<string, unknown> } })?.narration_v2?.direction
    const scope = buildScope({ cfg, cast, ledger, guideLines: { clips: [] }, index: {}, directions: [{ ...d, book_id: bookId }], sets: ['clear'], include: { narration: true, number: false, guide: false, check: false } })
    const seg = (scope.fresh as { id: string; key: string }[]).find((s) => s.id === id)
    if (!seg) { out.push(`${id}: 계획 조각을 다시 못 만듦`); continue }
    const holder = r7.flatMap((i: { id: string; segments: { id: string; key: string; aliases?: string[] }[] }) => i.segments.map((s) => ({ i, s }))).find(({ s }: { s: { key: string } }) => s.key === seg.key)
    if (!holder) { out.push(`${id}: 같은 열쇠 r7 조각 없음`); continue }
    holder.s.aliases = [...new Set([...(holder.s.aliases ?? []), id])]
    holder.i.history = [...(holder.i.history ?? []), { at: new Date().toISOString(), event: 'alias_added', id, by: 'play-open-books-r7' }]
    out.push(`${id} → ${holder.s.id} (${holder.i.id})`)
  }
  writeJsonFile(qf, q)
  console.log(JSON.stringify({ missing: missing.length, out }, null, 1))
} finally { lock.release() }
