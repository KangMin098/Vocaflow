// apps/web/scripts/csat-hakpyeong/hyphen-loss.mts
//
// **학평 지문에서 빠진 붙임표 세기 — 읽기 전용(S18 §1-2).**
// 입력: `scripts/csat/hyphen-glyphs.mjs` 가 문제지 PDF 의 그리기 명령에서 뽑은 회차별 붙임표 낱말(예 `thirteen-year-old`).
// DB 지문(csat_items.passage) · 영어 선지에서 그 낱말이 **붙임표 없이 붙은 꼴**(`thirteenyearold`) 또는 **띄어 쓴 꼴**(`e mail`)로 나오는 곳을 센다.
//   · 문제지에 그 회차에 붙임표로 그려진 낱말만 본다(사전으로 짐작하지 않는다).
//   · 같은 회차에 붙은 꼴이 원래 낱말로도 쓰일 수 있다(`re-form` 과 `reform`) — 표본으로 본다.
// DB 에 쓰지 않는다. 산출물에는 낱말만 싣는다(지문 문장은 싣지 않는다).
//
//   npx tsx scripts/csat-hakpyeong/hyphen-loss.mts --glyphs <hyphen-glyphs JSON> --out <보고 JSON>
import fs from 'node:fs'
import path from 'node:path'

import { arg, serviceDb } from '../csat-lecture/env.mts'
import { byIdChunks, keysetAll } from '../csat-lecture/keyset.mts'

if (!arg('glyphs') || !arg('out')) throw new Error('--glyphs · --out 이 필요하다')
type G = { exam: string; words?: Record<string, number>; soft_hyphen_glyphs?: number; in_word?: number }
// 같은 회차의 파일이 여럿이면(사본) 낱말이 가장 많은 것을 쓴다
const byExam = new Map<string, Record<string, number>>()
for (const g of JSON.parse(fs.readFileSync(path.resolve(arg('glyphs')!), 'utf8')) as G[]) {
  if (!g.words) continue
  const cur = byExam.get(g.exam)
  if (!cur || Object.keys(g.words).length > Object.keys(cur).length) byExam.set(g.exam, g.words)
}
const db = await serviceDb()
const exams = new Map((await keysetAll<{ id: string; kind: string; grade: number | null }>(db, 'csat_exams', 'id,kind,grade', 'id')).map((e) => [e.id, e]))
const items = (await keysetAll<{ id: string; exam_id: string; no: number; type_id: string | null; passage: string | null; choices: unknown[] | null; body_ok: boolean | null }>(db, 'csat_items', 'id,exam_id,no,type_id,passage,choices,body_ok', 'id'))
  .filter((i) => exams.get(i.exam_id)?.kind === 'hakpyeong' && i.no >= 18)
const pub = new Set((await byIdChunks<{ item_id: string }>(db, 'csat_item_analyses', 'item_id', 'item_id', items.map((i) => i.id), (q) => q.eq('status', 'published'))).map((a) => a.item_id))

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const count = (text: string, needle: string) => (text.match(new RegExp(`(?<![A-Za-z-])${esc(needle)}(?![A-Za-z-])`, 'gi')) ?? []).length
type Hit = { word: string; glued: number; spaced: number; kept: number }
type Row = { id: string; exam: string; grade: number | null; type: string; published: boolean; body_ok: boolean; passage: Hit[]; choices: Hit[] }
const rows: Row[] = []
let examsWithGlyphs = 0
for (const e of new Set(items.map((i) => i.exam_id))) if (byExam.has(e)) examsWithGlyphs += 1
for (const it of items) {
  const words = byExam.get(it.exam_id)
  if (!words) continue
  const scan = (text: string): Hit[] => {
    const hits: Hit[] = []
    for (const w of Object.keys(words)) {
      const glued = count(text, w.split('-').join(''))
      const spaced = count(text, w.split('-').join(' '))
      const kept = count(text, w)
      if (glued + spaced > 0) hits.push({ word: w, glued, spaced, kept })
    }
    return hits
  }
  const p = scan(it.passage ?? '')
  const c = scan((Array.isArray(it.choices) ? it.choices : []).map((x) => String(x ?? '')).join(' \n '))
  if (p.length + c.length === 0) continue
  rows.push({ id: it.id, exam: it.exam_id, grade: exams.get(it.exam_id)?.grade ?? null, type: it.type_id ?? '(없음)', published: pub.has(it.id), body_ok: it.body_ok === true, passage: p, choices: c })
}
const lost = (hs: Hit[]) => hs.reduce((a, h) => a + h.glued + h.spaced, 0)
const tally = (list: Row[], key: (r: Row) => string) => list.reduce<Record<string, number>>((m, r) => { const k = key(r); m[k] = (m[k] ?? 0) + 1; return m }, {})
const inPassage = rows.filter((r) => r.passage.length > 0)
const published = rows.filter((r) => r.published)
const summary = {
  hakpyeong_reading_items: items.length, published_items: items.filter((i) => pub.has(i.id)).length, exams_with_glyph_list: examsWithGlyphs,
  items_with_lost_hyphen: rows.length, items_passage: inPassage.length, items_choices: rows.filter((r) => r.choices.length > 0).length,
  lost_words_passage: rows.reduce((a, r) => a + lost(r.passage), 0), lost_words_choices: rows.reduce((a, r) => a + lost(r.choices), 0),
  glued: rows.reduce((a, r) => a + [...r.passage, ...r.choices].reduce((x, h) => x + h.glued, 0), 0), spaced: rows.reduce((a, r) => a + [...r.passage, ...r.choices].reduce((x, h) => x + h.spaced, 0), 0),
  published_items_with_lost_hyphen: published.length, published_lost_words: published.reduce((a, r) => a + lost(r.passage) + lost(r.choices), 0),
  by_grade: tally(rows, (r) => `고${r.grade ?? '?'}`), by_type: Object.fromEntries(Object.entries(tally(rows, (r) => r.type)).sort((a, b) => b[1] - a[1])),
  published_by_grade: tally(published, (r) => `고${r.grade ?? '?'}`),
  top_words: Object.entries(rows.flatMap((r) => [...r.passage, ...r.choices]).reduce<Record<string, number>>((m, h) => { m[h.word] = (m[h.word] ?? 0) + h.glued + h.spaced; return m }, {})).sort((a, b) => b[1] - a[1]).slice(0, 25),
}
fs.writeFileSync(path.resolve(arg('out')!), JSON.stringify({ summary, rows }, null, 1))
console.log(JSON.stringify(summary))
