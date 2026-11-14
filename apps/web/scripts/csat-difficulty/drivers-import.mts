// apps/web/scripts/csat-difficulty/drivers-import.mts
//
// **난도 요인 표준 범주 드레인 — 3단계(import 준비).** chunk-NN.out.json 을 검사하고, 문항마다
// `driver_categories` · `drivers_mapped` 를 채우는 UPDATE SQL 을 배치 파일로 쓴다. DB 에는 쓰지 않는다 —
// 적재는 Supabase MCP execute_sql 로 배치 파일을 차례로 실행한다(00_COMMON §9).
//
//   npx tsx scripts/csat-difficulty/drivers-import.mts --dir <드레인 폴더> [--batch 600]
//
// 검사: 입력 키마다 out 이 정확히 하나 · 범주가 허용 목록 · 빈 값 없음. 하나라도 어긋나면 그 청크를 건너뛰고
// 건너뛴 수를 출력한다(빈 값을 넣지 않는다). 재실행 안전: UPDATE 는 같은 입력이면 같은 값.
import fs from 'node:fs'
import path from 'node:path'
import { arg } from '../csat-lecture/env.mts'

const CATS = new Set(['VOCAB', 'SENTENCE', 'CONTENT', 'LOCUS', 'PARAPHRASE', 'DISTRACTOR', 'LOGIC', 'STEM', 'LOAD', 'GRAMMAR', 'DATA', 'OTHER'])
const dir = path.resolve(arg('dir') ?? '../../scripts/csat/difficulty-drain')
const batch = Number(arg('batch', '600'))

type In = { key: string; text: string }
type Out = { key: string; cat: string; cat2?: string | null; why?: string }
const perItem = new Map<string, { version: number; mapped: { i: number; cat: string; cat2?: string }[] }>()
const counts: Record<string, number> = {}
let skippedChunks = 0
let labeled = 0
for (const f of fs.readdirSync(dir).filter((x) => /^chunk-\d+\.json$/.test(x)).sort()) {
  const inp = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as In[]
  const outPath = path.join(dir, f.replace('.json', '.out.json'))
  if (!fs.existsSync(outPath)) {
    console.log(`${f}: out 없음 — 건너뜀`)
    skippedChunks += 1
    continue
  }
  const out = JSON.parse(fs.readFileSync(outPath, 'utf8')) as Out[]
  const byKey = new Map<string, Out>()
  const problems: string[] = []
  for (const o of out) {
    if (byKey.has(o.key)) problems.push(`중복 ${o.key}`)
    byKey.set(o.key, o)
    if (!CATS.has(o.cat)) problems.push(`범주 ${o.key}=${o.cat}`)
    if (o.cat2 && (!CATS.has(o.cat2) || o.cat2 === o.cat)) problems.push(`보조 ${o.key}=${o.cat2}`)
  }
  for (const r of inp) if (!byKey.has(r.key)) problems.push(`누락 ${r.key}`)
  if (out.length !== inp.length) problems.push(`길이 ${out.length}≠${inp.length}`)
  if (problems.length) {
    console.log(`${f}: 검사 실패 ${problems.length} — 건너뜀 (${problems.slice(0, 5).join(' · ')})`)
    skippedChunks += 1
    continue
  }
  for (const r of inp) {
    const o = byKey.get(r.key)!
    const [item, ver, idx] = r.key.split('|')
    const e = perItem.get(item) ?? { version: Number(ver), mapped: [] }
    e.mapped.push({ i: Number(idx), cat: o.cat, ...(o.cat2 ? { cat2: o.cat2 } : {}) })
    perItem.set(item, e)
    counts[o.cat] = (counts[o.cat] ?? 0) + 1
    labeled += 1
  }
}

const q = (s: string) => `'${s.replace(/'/g, "''")}'`
const rows = [...perItem.entries()].sort(([a], [b]) => a.localeCompare(b))
const sqlDir = path.join(dir, 'sql')
fs.mkdirSync(sqlDir, { recursive: true })
let files = 0
for (let i = 0; i < rows.length; i += batch) {
  const values = rows
    .slice(i, i + batch)
    .map(([item, e]) => {
      e.mapped.sort((a, b) => a.i - b.i)
      const cats = [...new Set(e.mapped.map((m) => m.cat))].sort()
      return `(${q(item)},${e.version},${q(`{${cats.join(',')}}`)}::text[],${q(JSON.stringify(e.mapped))}::jsonb)`
    })
    .join(',\n')
  files += 1
  // 판본이 바뀐 문항(적재 뒤 재발행)은 갱신하지 않는다 — analysis_version 이 같을 때만
  fs.writeFileSync(
    path.join(sqlDir, `drivers-${String(files).padStart(2, '0')}.sql`),
    `update public.csat_item_difficulty_index t set driver_categories = v.cats, drivers_mapped = v.mapped\nfrom (values\n${values}\n) v(item_id, ver, cats, mapped)\nwhere t.item_id = v.item_id and t.analysis_version = v.ver;\n`,
  )
}
console.log(`labeled=${labeled} items=${rows.length} skipped_chunks=${skippedChunks} sql_files=${files} → ${sqlDir}`)
console.log(JSON.stringify(counts))
