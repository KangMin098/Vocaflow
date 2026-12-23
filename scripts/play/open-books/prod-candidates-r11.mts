// scripts/play/open-books/prod-candidates-r11.mts
// 열리는 책 11차 §4 — 구간 가 운영 후보 묶음 계획(읽기만 · DB 쓰기 0 · 운영 발행 안 함).
// 대상 = 개발에 열린 구간 가 책(devOpenOf — 읽어 줄 책·그림 산책). 운영 열림 조건 = band-stock.ts unmet(b,'prod')/walkUnmet(b,'prod') 그대로(§26 조건 넷:
//   아이용·권리 · 또렷한 벌 모든 문장(그림 산책은 없음) · 쓰임 판정 사용자 확정(usageHasUse — 두 AI 일치는 개발만) · 관문(운영 = 꾸러미 approved + release 'prod')).
// 「관문 앞 조건 충족」 = gate 를 뺀 운영 조건이 모두 참 — 사용자 확정·묶음 승인만 남은 책. 나머지는 까닭(조건)을 적는다.
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/open-books/prod-candidates-r11.mts --out <json>
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadStockBooks } from '../../../apps/web/src/lib/play-factory/band-stock-server'
import { devOpenOf, groupsOf, isWordless, narrationBoth, unmet, walkUnmet, type StockBook } from '../../../apps/web/src/lib/play-factory/band-stock'
import { usageAiAgreed } from '../../../apps/web/src/lib/play-content/storyweaver-usage'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient

const WHY: Record<string, string> = {
  kids_rights: '아이용·권리 미확인',
  narration: '또렷한 벌 낭독이 모든 문장에 없음',
  usage: '쓰임 판정 사용자 확정 없음(두 AI 일치는 개발 전용)',
  gate: '운영 발행 아님(꾸러미 approved + release prod 필요)',
}
const stock = await loadStockBooks(db)
const open = devOpenOf(stock).filter((d) => (d.groups ?? []).includes('가'))
const byId = new Map(stock.map((b) => [b.bookId, b]))
const rows = open.map((d) => {
  const b = byId.get(d.bookId) as StockBook
  const walk = isWordless(b)
  const prod = (walk ? walkUnmet(b, 'prod') : unmet(b, 'prod'))
  const beforeGate = prod.filter((c) => c !== 'gate')
  return {
    bookId: d.bookId, title: d.title, kind: walk ? 'picture_walk' : 'read_aloud', groups: groupsOf(b),
    status: b.status, release: b.release ?? null, source: (b as unknown as { source?: string }).source ?? null,
    prod_unmet: prod, ready_before_gate: beforeGate.length === 0, why: prod.map((c) => WHY[c] ?? c),
    usage_ai_agreed: usageAiAgreed(b.usage), story_set_all: walk ? null : narrationBoth(b.narration),
  }
}).sort((a, b) => Number(b.ready_before_gate) - Number(a.ready_before_gate) || a.kind.localeCompare(b.kind) || a.title.localeCompare(b.title))
const count = (k: string) => rows.filter((r) => r.prod_unmet.includes(k)).length
const out = {
  made_with: 'prod-candidates-r11.mts · band-stock unmet(prod)/walkUnmet(prod) · devOpenOf 구간 가',
  dev_open_ga: rows.length, read_aloud: rows.filter((r) => r.kind === 'read_aloud').length, picture_walk: rows.filter((r) => r.kind === 'picture_walk').length,
  ready_before_gate: rows.filter((r) => r.ready_before_gate).length,
  unmet_counts: Object.fromEntries(['kids_rights', 'narration', 'usage', 'gate'].map((k) => [k, count(k)])),
  rows,
}
if (val('out')) fs.writeFileSync(val('out')!, JSON.stringify(out, null, 1) + '\n')
console.log(JSON.stringify({ ...out, rows: undefined }, null, 1))
for (const r of rows) console.log(`${r.ready_before_gate ? '○' : '·'} ${r.kind === 'picture_walk' ? '산책' : '읽어'} ${r.title} | ${r.status}/${r.release ?? '-'} | ${r.why.join(' · ')}`)
