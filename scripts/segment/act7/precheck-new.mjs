// scripts/segment/act7/precheck-new.mjs
//
// new-episodes.json 의 추가 편을 적재 전에 DB 자로 미리 잰다 — 읽기 전용(STABLE RPC 만 · DB 쓰기 0).
//   낱말별 칸 = article_coverage_from_words([w],[1]) 가 100 이 되는 최소 칸(해석 안 됨 = null · V11 = 11).
//   보고: 목표 칸+1 을 넘는 낱말(O5 를 막을 수 있음) · 목표 칸+1 이상 낱말 수(추출 하한을 채울 후보) · 단어 수.
//   진짜 판정은 적재·재분석 뒤 DB readable_from_v 와 select_article_vocab 이다(DB 어휘 행은 기능어를 빼므로 더 엄하다).
//
// 실행: node --tls-max-v1.2 scripts/segment/act7/precheck-new.mjs [--rung N]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadEnv } from '../../textbook/volume-pool.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
process.chdir(path.resolve(here, '../../..'))
loadEnv()
const { createClient } = await import('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
const ri = process.argv.indexOf('--rung')
const only = ri >= 0 ? Number(process.argv[ri + 1]) : null
const eps = JSON.parse(fs.readFileSync(path.join(here, 'new-episodes.json'), 'utf8')).episodes.filter((e) => only == null || e.rung === only)
const tok = (s) => [...s.toLowerCase().replace(/[’]/g, "'").matchAll(/[a-z]+/g)].map((m) => m[0])
const lv = new Map()
const words = [...new Set(eps.flatMap((e) => tok(e.body)))]
for (let i = 0; i < words.length; i += 16) {
  await Promise.all(words.slice(i, i + 16).map(async (w) => {
    const { data, error } = await db.rpc('article_coverage_from_words', { p_words: [w], p_freqs: [1] })
    if (error) throw new Error(w + ': ' + error.message)
    let v = null
    if (data) { v = 11; for (let g = 10; g >= 1; g--) if (Number(data[String(g)]) >= 100) v = g }
    lv.set(w, v)
  }))
}
for (const e of eps) {
  const t = tok(e.body)
  const over = new Map()
  for (const w of t) { const v = lv.get(w); if (v != null && v > e.rung + 1) over.set(w, `${over.has(w) ? over.get(w).split('x')[0] : 'V' + v}x${(Number(over.get(w)?.split('x')[1] ?? 0)) + 1}`) }
  const unres = [...new Set(t.filter((w) => lv.get(w) == null))]
  const wc = e.body.split(/\s+/).filter(Boolean).length
  console.log(`V${e.rung} ${e.series}#${e.episode} ${e.title} ${wc}w · 칸+1 초과 ${[...over].map(([w, s]) => w + ':' + s).join(' ') || '없음'} · 해석 안 됨 ${unres.join(' ') || '없음'}`)
}
