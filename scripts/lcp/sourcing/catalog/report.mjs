// scripts/lcp/sourcing/catalog/report.mjs
//
// catalog report — 소스별 행 수 · 가치 정보 채움률 · 권리 판정 분포 · 보유율. 읽기만 한다.
// 출력: 콘솔 + runs/catalog/<YYYYMMDD>-report.md (같은 날 재실행은 덮어쓴다). 그날 harvest 기록의 죽은 소스도 메모에 남긴다.

import fs from 'node:fs'
import path from 'node:path'

const W = '../../../../apps/web/src/lib/library'
const { aggregate, renderReport } = await import(`${W}/catalog/report.ts`)

export async function run(_argv, ctx) {
  const rows = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await ctx.client
      .from('library_seed_catalog')
      .select('source, source_id, imported_book_id, curation_meta')
      .order('id')
      .range(from, from + 999)
    if (error) throw new Error(`library_seed_catalog 조회 실패: ${error.message}`)
    rows.push(...data)
    if (data.length < 1000) break
  }
  const date = ctx.now.toISOString().slice(0, 10)
  const stamp = date.replace(/-/g, '')
  const notes = []
  for (const f of fs.readdirSync(ctx.runsDir).filter((f) => f.startsWith(`${stamp}-harvest-`) && !f.endsWith('-dry.json')).sort()) {
    const log = JSON.parse(fs.readFileSync(path.join(ctx.runsDir, f), 'utf8'))
    for (const s of log.summary ?? []) {
      if (s.dead) notes.push(`${s.source}: 죽은 소스 — ${s.errors?.[0] ?? ''} (${f})`)
      else if (s.mode === 'jsonl') notes.push(`${s.source}: source CHECK 밖 — runs/catalog/${s.source}.jsonl ${s.kept}행(DB 미기록)`)
    }
  }
  const loaded = new Set(rows.map((r) => `${r.source}\u0000${r.source_id}`))
  for (const f of fs.readdirSync(ctx.runsDir).filter((f) => f.endsWith('.jsonl'))) {
    const items = fs.readFileSync(path.join(ctx.runsDir, f), 'utf8').split('\n').filter((line) => line.trim()).map((line) => JSON.parse(line))
    const present = items.filter((r) => loaded.has(`${r.source}\u0000${r.source_id}`)).length
    if (!notes.some((x) => x.includes(f))) notes.push(`${f}: ${items.length}행 · 카탈로그 일치 ${present}행(목록 파일, 본문 없음)`)
  }
  const md = renderReport(aggregate(rows), date, notes)
  console.log(md)
  const out = path.join(ctx.runsDir, `${stamp}-report.md`)
  fs.writeFileSync(out, md)
  console.log(`기록: ${path.relative(process.cwd(), out)}`)
}
