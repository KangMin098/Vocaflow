// apps/web/scripts/csat-hakpyeong/compare-corpus.mts
//
// **학평 추출 결과(corpus-hakpyeong.json)와 DB 적재분(csat_items)의 전수 비교 — 읽기 전용(S14 §1-5).**
// 다시 적재하지 않는다. 추출기를 고친 뒤 「지금 다시 뜨면 무엇이 달라지는가」 를 문항별 목록으로 낸다.
//
//   npx tsx scripts/csat-hakpyeong/compare-corpus.mts --corpus <corpus-hakpyeong.json> --out <차이 목록 JSON> [--base <고치기 전 corpus>]
//
// 비교 칸: 유형 · 발문 · 지문 · 선지. 글은 공백을 한 칸으로 줄여 비교한다(줄바꿈 차이는 차이가 아니다).
// --base 를 주면 차이마다 「추출기 수정으로 생긴 차이인가」(base 와 corpus 가 다른가)를 표시한다.
import fs from 'node:fs'
import path from 'node:path'

import { arg, serviceDb } from '../csat-lecture/env.mts'

type Item = { id: string; in_scope: boolean; type_id: string | null; stem: string | null; passage: string | null; choices: string[] | null }
const load = (p: string) => new Map((JSON.parse(fs.readFileSync(path.resolve(p), 'utf8')) as { items: Item[] }).items.filter((x) => x.in_scope).map((x) => [x.id, x]))
if (!arg('corpus') || !arg('out')) throw new Error('--corpus · --out 이 필요하다')
const corpus = load(arg('corpus')!)
const base = arg('base') ? load(arg('base')!) : null
const norm = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim()
const normChoices = (c: unknown) => (Array.isArray(c) ? c.map(norm) : [])

const db = await serviceDb()
const exams = await db.from('csat_exams').select('id').eq('kind', 'hakpyeong').order('id').limit(1000)
if (exams.error) throw new Error(`회차 조회 실패: ${exams.error.message}`)
const rows: { id: string; type_id: string | null; stem: string | null; passage: string | null; choices: unknown; body_ok: boolean | null }[] = []
for (const e of exams.data as { id: string }[]) {
  const r = await db.from('csat_items').select('id,type_id,stem,passage,choices,body_ok').eq('exam_id', e.id).order('no').limit(100)
  if (r.error) throw new Error(`${e.id} 문항 조회 실패: ${r.error.message}`)
  rows.push(...(r.data as typeof rows))
}

const KEYS = ['type_id', 'stem', 'passage', 'choices'] as const
const differs = (a: Pick<Item, (typeof KEYS)[number]>, b: { type_id: string | null; stem: string | null; passage: string | null; choices: unknown }, k: (typeof KEYS)[number]) =>
  k === 'choices' ? JSON.stringify(normChoices(a.choices)) !== JSON.stringify(normChoices(b.choices)) : k === 'type_id' ? (a.type_id ?? null) !== (b.type_id ?? null) : norm(a[k]) !== norm(b[k])
const diffs: Record<string, unknown>[] = []
const onlyDb: string[] = []
const seen = new Set<string>()
for (const d of rows) {
  seen.add(d.id)
  const c = corpus.get(d.id)
  if (!c) { onlyDb.push(d.id); continue }
  const cols = KEYS.filter((k) => differs(c, d, k))
  if (cols.length === 0) continue
  const b = base?.get(d.id)
  diffs.push({
    id: d.id, cols, body_ok: d.body_ok, from_fix: b ? KEYS.some((k) => differs(c, b, k)) : null,
    type: { db: d.type_id, now: c.type_id }, stem_len: { db: norm(d.stem).length, now: norm(c.stem).length },
    passage_len: { db: norm(d.passage).length, now: norm(c.passage).length }, choices_n: { db: normChoices(d.choices).length, now: normChoices(c.choices).length },
    stem_db: norm(d.stem).slice(0, 80), stem_now: norm(c.stem).slice(0, 80),
  })
}
const onlyCorpus = [...corpus.keys()].filter((id) => !seen.has(id))
const byCol: Record<string, number> = {}
for (const d of diffs) for (const k of d.cols as string[]) byCol[k] = (byCol[k] ?? 0) + 1
const summary = { db_items: rows.length, corpus_in_scope: corpus.size, same: rows.length - diffs.length - onlyDb.length, differ: diffs.length, by_col: byCol, from_fix: diffs.filter((d) => d.from_fix === true).length, only_db: onlyDb.length, only_corpus: onlyCorpus.length }
fs.writeFileSync(path.resolve(arg('out')!), JSON.stringify({ summary, only_db: onlyDb, only_corpus: onlyCorpus, diffs }, null, 1))
console.log(JSON.stringify(summary))
