// apps/web/scripts/csat-lecture/case-line-export.mts
//
// 「이번 문항」 한 줄(case_line) 드레인 — export(읽기 전용 · DB 쓰기 없음). 계획: docs/csat-learner/CASE_LINE_DRAIN_PLAN.md
// 문항마다 지문 문장 · 선지 · 분석(근거 문장 · 정답/오답 함정) · 유형 한 줄(core/method) · 결속(analysis id · version · 지문 해시)을 담는다.
//   NODE_OPTIONS=--conditions=react-server npx tsx scripts/csat-lecture/case-line-export.mts --ids 2026#34,M2706#34 --name pilot
// 출력: scripts/csat/case-line/<name>/input.json (이미 case_line 이 있는 문항은 --gold 로 지정한 것만 담고 gold:true 로 표시)

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { splitSentences } from '../../src/lib/csat/passage-skeleton'
import { TAKEAWAYS } from '../../src/lib/csat/takeaway'
import { arg, serviceDb } from './env.mts'

const ids = (arg('ids', '') ?? '').split(',').map((s) => s.trim()).filter(Boolean)
const gold = new Set((arg('gold', '') ?? '').split(',').map((s) => s.trim()).filter(Boolean))
const name = arg('name', 'pilot')!
if (!ids.length) throw new Error('--ids 필요')
const OUT = path.resolve('../../scripts/csat/case-line', name)

const db = await serviceDb()
const { data: items, error: e1 } = await db.from('csat_items').select('id, type_id, stem, passage, choices, answer').in('id', ids)
if (e1) throw new Error(e1.message)
const { data: an, error: e2 } = await db
  .from('csat_item_analyses')
  .select('id, item_id, version, answer_locus, choice_analysis, design_intent, answer_unknown')
  .in('item_id', ids)
  .eq('status', 'published')
if (e2) throw new Error(e2.message)

const latest = new Map<string, (typeof an)[number]>()
for (const a of an ?? []) if (!latest.get(a.item_id) || a.version > latest.get(a.item_id)!.version) latest.set(a.item_id, a)

const out: unknown[] = []
const skipped: string[] = []
for (const id of ids) {
  const it = (items ?? []).find((x) => x.id === id)
  const a = latest.get(id)
  if (!it || !a || !it.passage) {
    skipped.push(`${id}: 문항 · 분석 · 지문 없음`)
    continue
  }
  if (a.answer_unknown) {
    skipped.push(`${id}: answer_unknown`)
    continue
  }
  const locus = (a.answer_locus ?? {}) as { sentence_index?: number[]; quote?: string; reasoning?: string; case_line?: unknown }
  if (locus.case_line && !gold.has(id)) {
    skipped.push(`${id}: 이미 case_line`)
    continue
  }
  const t = TAKEAWAYS[it.type_id ?? '']
  const spans = splitSentences(it.passage)
  out.push({
    id,
    type_id: it.type_id,
    gold: gold.has(id),
    bind: { analysis_id: a.id, version: a.version, passage_sha: crypto.createHash('sha256').update(it.passage).digest('hex').slice(0, 12) },
    takeaway: t ? { core: t.core, method: t.method } : null,
    stem: it.stem,
    sentences: spans.map((s, k) => ({ k, text: it.passage!.slice(s.start, s.end) })),
    choices: it.choices,
    answer: it.answer,
    locus: { sentence_index: locus.sentence_index ?? [], quote: locus.quote ?? null, reasoning: locus.reasoning ?? null },
    design_intent: a.design_intent,
    choice_analysis: a.choice_analysis,
  })
}
fs.mkdirSync(OUT, { recursive: true })
fs.writeFileSync(path.join(OUT, 'input.json'), JSON.stringify({ name, items: out }, null, 2) + '\n')
console.log(`담음 ${out.length} · 건너뜀 ${skipped.length}`)
for (const s of skipped) console.log(' · ' + s)
