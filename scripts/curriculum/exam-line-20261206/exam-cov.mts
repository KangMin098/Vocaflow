// 기출 지문(학평·모의·수능)을 제품 추출기(extractBookLemmas)로 낱말을 뽑아 칸별 커버리지를 잰다 — 읽기 전용.
import fs from 'node:fs'
import path from 'node:path'
for (const f of ['apps/web/.env.local', '.env.local']) {
  try {
    for (const line of fs.readFileSync(path.resolve(f), 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
    }
  } catch {}
}
const { createClient } = await import('@supabase/supabase-js')
const { extractBookLemmas } = await import('./packages/library-pipeline/src/analyze/extract-lemmas.ts')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })

const { data: exams } = await db.from('csat_exams').select('id, kind, grade')
const ex = new Map(exams!.map((e: any) => [e.id, e]))
const items: any[] = []
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from('csat_items').select('id, exam_id, passage').range(from, from + 999)
  if (error) throw error
  items.push(...data)
  if (data.length < 1000) break
}
const groups = new Map<string, any[]>()
for (const it of items) {
  if (!it.passage || it.passage.length < 300) continue
  const e: any = ex.get(it.exam_id)
  if (!e) continue
  const k = `${e.kind}-${e.grade}`
  groups.set(k, [...(groups.get(k) ?? []), it])
}
const out: Record<string, any> = {}
for (const [k, arr] of groups) {
  const rungs: number[] = []
  const cov: Record<number, number[]> = {}
  for (const it of arr) {
    const idx = extractBookLemmas([{ chapter_idx: 1, content: it.passage, word_count: 0, paragraph_offsets: [0], sentence_offsets: [0] }] as any)
    const words = [...idx.bookFrequency.keys()]
    const freqs = words.map((w) => (idx.bookFrequency.get(w) as any)?.count ?? idx.bookFrequency.get(w))
    const { data, error } = await db.rpc('article_coverage_from_words', { p_words: words, p_freqs: freqs })
    if (error || !data) continue
    let r = 99
    for (let v = 1; v <= 10; v++) {
      ;(cov[v] ??= []).push(Number(data[v]))
      if (r === 99 && Number(data[v]) >= 95) r = v
    }
    rungs.push(r)
  }
  rungs.sort((a, b) => a - b)
  const pct = (n: number) => Math.round((100 * rungs.filter((r) => r <= n).length) / rungs.length)
  const avg = (v: number) => Math.round((10 * cov[v].reduce((a, b) => a + b, 0)) / cov[v].length) / 10
  out[k] = {
    n: rungs.length, median: rungs[Math.floor(rungs.length / 2)], p75: rungs[Math.floor(rungs.length * 0.75)],
    le5: pct(5), le6: pct(6), le7: pct(7), le8: pct(8), le9: pct(9),
    avg: Object.fromEntries([4, 5, 6, 7, 8, 9].map((v) => [v, avg(v)])),
  }
  console.log(k, JSON.stringify(out[k]))
}
fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 2))
