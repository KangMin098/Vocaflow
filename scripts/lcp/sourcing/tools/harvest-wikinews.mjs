// scripts/lcp/sourcing/tools/harvest-wikinews.mjs
// English Wikinews 게시 기사 최신순 + 주제 다양성 → runs/catalog/wikinews.jsonl. DB 쓰기 없음.
// 실행: pnpm exec tsx scripts/lcp/sourcing/tools/harvest-wikinews.mjs [--want 450] [--candidates 1500]
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { harvestWikinews } from '../../../../apps/web/src/lib/library/seed-fetchers/wikinews.ts'

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? Number(process.argv[i + 1]) : d }
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'runs', 'catalog', 'wikinews.jsonl')
// 429 는 Retry-After(없으면 지수 대기)만큼 쉬고 최대 5번 다시 묻는다. 요청 간격은 수확 함수가 ≥1초로 둔다.
const get = async (url, opts = {}) => {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(url, { headers: { 'user-agent': 'VocaflowCatalog/1.0', accept: opts.accept ?? 'application/json' } })
    if (r.status === 429 && attempt < 5) {
      const wait = (Number(r.headers.get('retry-after')) || 5 * 2 ** attempt) * 1000
      console.error(`429 — ${wait / 1000}s wait`)
      await new Promise((res) => setTimeout(res, wait))
      continue
    }
    return { status: r.status, text: await r.text(), headers: {} }
  }
}
const res = await harvestWikinews({ get, now: new Date(), want: arg('--want', 450), candidates: arg('--candidates', 1500), sleep: (ms) => new Promise((r) => setTimeout(r, ms)) })
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, res.rows.map((r) => JSON.stringify(r)).join('\n') + '\n')
console.log(JSON.stringify({ out, rows: res.rows.length, candidates: res.candidates, perTopic: res.perTopic, skips: res.skips }))
