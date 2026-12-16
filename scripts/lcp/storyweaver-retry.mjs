// scripts/lcp/storyweaver-retry.mjs
//
// StoryWeaver 대기(queued) 도서 재시도 — 세션과 무관하게 예약 작업으로 돌린다.
//   1) queued storyweaver 책 하나를 정상 적재 경로(reprocess-book.mjs --commit)로 시험한다.
//   2) 429·5xx·접속 실패면 로그 한 줄(runs/storyweaver-retry.log)만 남기고 exit 0 — 두드리지 않는다.
//   3) 성공하면 남은 queued 책을 하나씩, 책 사이 ≥60초 간격으로 처리하고 첫 429/5xx 에서 즉시 멈춘다.
//      책 고유 오류(라이선스·본문 없음 등)는 그 책만 건너뛰고 계속한다.
//   4) 요약을 출력한다.
// 우회 없음: 프록시·쿠키 복사·속도 제한 회피를 하지 않는다. 기존 ingest 가드(라이선스·출처)는 reprocess-book 이 그대로 건다.
//
// 실행: node scripts/lcp/storyweaver-retry.mjs [--limit N] [--gap-sec 60]
//       (저장소 루트에서. 하위 프로세스는 node_modules/.bin/tsx 로 reprocess-book.mjs 실행)

import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export const MIN_GAP_SEC = 60

/** 하위 프로세스 출력 → 'ok' | 'rate_limited' | 'server_error' | 'book_error' */
export function classifyAttempt(exitCode, output) {
  if (exitCode === 0) return 'ok'
  const t = String(output ?? '')
  if (/\b429\b|too many requests|rate.?limit/i.test(t)) return 'rate_limited'
  if (/(?:HTTP|status|StoryWeaver)[ :=]*5\d\d\b|service unavailable|bad gateway|gateway time-?out|internal server error|fetch failed|ECONNRESET|ETIMEDOUT|ENOTFOUND|empty response|Unexpected token '<'/i.test(t)) {
    return 'server_error'
  }
  return 'book_error'
}

/** 이 결과 다음에 멈출지. 429·5xx 는 즉시 멈춘다. */
export function shouldStop(kind) {
  return kind === 'rate_limited' || kind === 'server_error'
}

function loadEnv(root) {
  const envPath = path.join(root, 'apps/web/.env.local')
  if (!fs.existsSync(envPath)) return
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}

function logLine(root, msg) {
  const file = path.join(root, 'scripts/lcp/sourcing/runs/storyweaver-retry.log')
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.appendFileSync(file, `${new Date().toISOString()} ${msg}\n`)
}

function runOne(root, bookId) {
  const tsx = path.join(root, 'node_modules/.bin', process.platform === 'win32' ? 'tsx.CMD' : 'tsx')
  const r = spawnSync(tsx, ['scripts/lcp/reprocess-book.mjs', bookId, '--commit'], {
    cwd: root, encoding: 'utf8', shell: process.platform === 'win32', timeout: 15 * 60 * 1000,
  })
  return { code: r.status ?? 1, output: `${r.stdout ?? ''}\n${r.stderr ?? ''}\n${r.error?.message ?? ''}` }
}

async function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
  const arg = (f) => { const i = process.argv.indexOf(f); return i > 0 ? process.argv[i + 1] : undefined }
  const limit = Number(arg('--limit') ?? 50)
  const gapSec = Math.max(MIN_GAP_SEC, Number(arg('--gap-sec') ?? MIN_GAP_SEC))
  loadEnv(root)
  const url = process.env['NEXT_PUBLIC_SUPABASE_URL']
  const key = process.env['SUPABASE_SERVICE_ROLE_KEY']
  if (!url || !key) { console.error('Missing Supabase env'); process.exit(1) }
  const { createClient } = await import('@supabase/supabase-js')
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: books, error } = await db.from('library_books').select('id, title')
    .eq('source', 'storyweaver').eq('status', 'queued').order('created_at', { ascending: true }).limit(limit)
  if (error) { console.error('queued 조회 실패:', error.message); process.exit(1) }
  if (!books.length) { console.log('[storyweaver-retry] queued 0 — 할 일 없음'); logLine(root, 'queued=0'); return }

  const summary = { queued: books.length, ok: 0, skipped: 0, stopped: null }
  for (let i = 0; i < books.length; i++) {
    const b = books[i]
    if (i > 0) await new Promise((r) => setTimeout(r, gapSec * 1000))
    console.log(`[storyweaver-retry] ${i === 0 ? 'probe' : `#${i + 1}`} ${b.id} ${b.title}`)
    const { code, output } = runOne(root, b.id)
    const kind = classifyAttempt(code, output)
    if (kind === 'ok') { summary.ok++; continue }
    if (shouldStop(kind)) {
      summary.stopped = `${kind} at ${b.id}`
      logLine(root, `${i === 0 ? 'probe' : 'batch'} ${kind} book=${b.id} ok=${summary.ok} queued=${books.length}`)
      break
    }
    summary.skipped++
    const reason = output.split('\n').filter((l) => /error|ABORT|StoryWeaver/i.test(l)).pop() ?? 'unknown'
    console.warn(`  건너뜀(책 오류): ${reason.slice(0, 200)}`)
    logLine(root, `book_error book=${b.id} ${reason.slice(0, 160)}`)
  }
  if (!summary.stopped) logLine(root, `done ok=${summary.ok} skipped=${summary.skipped} queued=${books.length}`)
  console.log('[storyweaver-retry] summary', JSON.stringify(summary))
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main()
}
