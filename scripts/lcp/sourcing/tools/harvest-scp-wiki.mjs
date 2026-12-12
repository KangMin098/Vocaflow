// scripts/lcp/sourcing/tools/harvest-scp-wiki.mjs
// SCP 위키 카탈로그 수확(목록·메타데이터만) → runs/catalog/scp_wiki.jsonl. DB 쓰기 없음.
// 실행: pnpm exec tsx scripts/lcp/sourcing/tools/harvest-scp-wiki.mjs [--scp 380] [--tale 100]
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { harvestScp } from '../../../../apps/web/src/lib/library/seed-fetchers/scp-wiki.ts'

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? Number(process.argv[i + 1]) : d }
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'runs', 'catalog', 'scp_wiki.jsonl')
const post = async (url, body) => {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'VocaflowCatalog/1.0' }, body: JSON.stringify(body) })
  if (!r.ok) throw new Error(`crom HTTP ${r.status}`)
  return r.json()
}
const res = await harvestScp({
  post, now: new Date(), sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  targets: [{ tag: 'scp', want: arg('--scp', 380) }, { tag: 'tale', want: arg('--tale', 100) }],
})
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, res.rows.map((r) => JSON.stringify(r)).join('\n') + '\n')
console.log(JSON.stringify({ out, rows: res.rows.length, scanned: res.scanned, excludedByReason: res.excludedByReason }))
