// scripts/lcp/sourcing/tools/harvest-simple-wikipedia.mjs
// Simple English Wikipedia 주제 선별(과학·역사·인물·문화) 조회수 상위 → runs/catalog/simple_wikipedia.jsonl. DB 쓰기 없음.
// 실행: pnpm exec tsx scripts/lcp/sourcing/tools/harvest-simple-wikipedia.mjs [--want 450]
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { harvestSimpleWikipedia } from '../../../../apps/web/src/lib/library/seed-fetchers/simple-wikipedia-topics.ts'

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? Number(process.argv[i + 1]) : d }
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'runs', 'catalog', 'simple_wikipedia.jsonl')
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
const now = new Date()
// 직전 완결 3개월
const months = [1, 2, 3].map((k) => { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - k, 1)); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 } })
const res = await harvestSimpleWikipedia({ get, now, months, want: arg('--want', 450), sleep: (ms) => new Promise((r) => setTimeout(r, ms)) })
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, res.rows.map((r) => JSON.stringify(r)).join('\n') + '\n')
console.log(JSON.stringify({ out, rows: res.rows.length, candidates: res.candidates, perTopic: res.perTopic, skips: res.skips }))
