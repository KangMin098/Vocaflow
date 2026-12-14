// scripts/lcp/sourcing/catalog.mjs
//
// LCP 카탈로그 — A. 목록 확보(비정기). 본문은 받지 않는다. 정본: docs/LIBRARY_PIPELINE.md §LCP 도서 소싱(원 설계 docs/proposals/archive/lcp-sourcing-request.next2.md)
// 키 계약: apps/web/src/lib/library/catalog/contract.ts (curation_meta.value · rights · work)
//
//   pnpm dlx tsx scripts/lcp/sourcing/catalog.mjs harvest --source <s> [--scope …] [--limit N] [--commit]
//   pnpm dlx tsx scripts/lcp/sourcing/catalog.mjs load    --file <src.jsonl>[,…] [--commit]   (tools/harvest-*.mjs 결과)
//   pnpm dlx tsx scripts/lcp/sourcing/catalog.mjs enrich  [popularity|export|import] [--commit]
//   pnpm dlx tsx scripts/lcp/sourcing/catalog.mjs rights  [--commit]
//   pnpm dlx tsx scripts/lcp/sourcing/catalog.mjs dedupe  [--commit]
//   pnpm dlx tsx scripts/lcp/sourcing/catalog.mjs sw-sync [--max-pages N] [--commit]   (StoryWeaver 분류·레벨·한국어 판 · 주 1회)
//   pnpm dlx tsx scripts/lcp/sourcing/catalog.mjs sw-teacher [--ids <file>] [--commit]   (StoryWeaver 교육자 목록 → 책별 교사용 안내)
//   pnpm dlx tsx scripts/lcp/sourcing/catalog.mjs report
//
// 기본 dry-run, --commit 일 때만 쓴다. 모든 단계는 재실행 안전(같은 입력이면 변경 0).
// 서브명령 구현은 scripts/lcp/sourcing/catalog/<cmd>.mjs — 각 파일은 `export async function run(argv, ctx)`.

import fs from 'node:fs'
import path from 'node:path'

const envPath = path.resolve('apps/web/.env.local')
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}

const DEV_PROJECT_REF = 'jajenrevcbmrpaliomxv'
const CMDS = ['harvest', 'load', 'enrich', 'rights', 'dedupe', 'report', 'sw-sync', 'sw-teacher']

const cmd = process.argv[2]
if (!CMDS.includes(cmd)) {
  console.error(`usage: catalog.mjs ${CMDS.join('|')} …  (파일 머리 주석 참조)`)
  process.exit(1)
}

const { createClient } = await import('@supabase/supabase-js')
const url = process.env['NEXT_PUBLIC_SUPABASE_URL']
const key = process.env['SUPABASE_SERVICE_ROLE_KEY']
if (!url || !key) {
  console.error('NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 가 apps/web/.env.local 에 없음')
  process.exit(1)
}
const argv = process.argv.slice(3)
const commit = argv.includes('--commit')
if (commit && !url.includes(DEV_PROJECT_REF)) {
  console.error(`개발 DB(${DEV_PROJECT_REF})가 아니면 쓰지 않는다`)
  process.exit(3)
}

const ctx = {
  client: createClient(url, key, { auth: { persistSession: false } }),
  commit,
  runsDir: path.resolve('scripts/lcp/sourcing/runs/catalog'),
  now: new Date(),
}
fs.mkdirSync(ctx.runsDir, { recursive: true })
console.log(commit ? `[COMMIT] ${cmd}` : `[DRY-RUN] ${cmd} — --commit 을 줘야 쓴다`)

const mod = await import(`./catalog/${cmd}.mjs`)
await mod.run(argv, ctx).catch((e) => {
  console.error(e instanceof Error ? e.stack ?? e.message : e)
  process.exit(1)
})
