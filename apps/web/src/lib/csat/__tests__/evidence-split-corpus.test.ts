// apps/web/src/lib/csat/__tests__/evidence-split-corpus.test.ts
// 실제 은행 문항 해설로 splitExplanation 을 잰다 — .local/csat-goal-handoff/evidence/input.json 이 있을 때만(없으면 건너뜀 · CI 무관).
// 결과는 같은 폴더의 split-report.md 에 쓴다: 전체 · 유형별 잘림 · 「이어 붙이면 원문」 위반 수 · 무작위 표본 30.
// 저장소에 자료를 넣지 않는다(읽기만).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { answerNumberOf, splitExplanation } from '../evidence-quotes'

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../../.local/csat-goal-handoff/evidence')
const IN = path.join(DIR, 'input.json')
const has = fs.existsSync(IN)

/** dcp.ts pickExplanationText · derive 스크립트와 같은 순서 */
function explanationOf(key: unknown): string | null {
  if (!key || typeof key !== 'object') return null
  for (const k of ['explanation_ko', 'rationale_ko']) {
    const v = (key as Record<string, unknown>)[k]
    if (typeof v === 'string' && v.trim()) return v.trim()
  }
  return null
}

// 선택지(①~⑤ 선지를 고르는) 유형 — 밑줄 번호 · 자리 번호 유형은 따로 센다
const UNDERLINE = new Set(['grammar_choice', 'vocab_choice', 'irrelevant', 'insert'])
/** 묶음 11 규칙의 유형별 잘림 수(그때의 split-report.md 표) — 전 · 후 비교용 */
const BEFORE: Record<string, number> = { blank: 86, claim: 69, content_match: 31, grammar_choice: 0, implication: 88, insert: 0, irrelevant: 6, long_reference: 0, main_point: 136, mood: 68, order_choice: 30, purpose: 28, refer: 0, summary: 125, title: 88, topic: 115, vocab_choice: 0 }
/** 묶음 13 이 넓힌 유형 — 낮은 유형 + 밑줄 · 자리 번호 유형 */
const B13 = ['content_match', 'order_choice', 'blank', 'refer', 'long_reference', 'grammar_choice', 'vocab_choice', 'irrelevant', 'insert']

describe.skipIf(!has)('해설 자르기 — 실제 은행 문항', () => {
  it('적중률 · 유형별 · 원문 재조립 위반 0 → split-report.md', () => {
    const raw = JSON.parse(fs.readFileSync(IN, 'utf8')) as { rows?: { id: string; type: string; answer_key: unknown }[] }
    const rows = raw.rows ?? []
    const by: Record<string, { n: number; ex: number; split: number; marker: number; sentence: number; circled: number; answerRead: number }> = {}
    const violations: string[] = []
    const splitRows: { id: string; type: string; text: string; pieces: string[]; choices: Record<number, string> }[] = []
    for (const r of rows) {
      const t = (by[r.type] ??= { n: 0, ex: 0, split: 0, marker: 0, sentence: 0, circled: 0, answerRead: 0 })
      t.n++
      const ex = explanationOf(r.answer_key)
      if (!ex) continue
      t.ex++
      if (/[①②③④⑤]/.test(ex)) t.circled++
      if (answerNumberOf(ex) !== null) t.answerRead++
      const sp = splitExplanation(ex)
      if (!sp) continue
      if (sp.pieces.join('') !== ex) violations.push(r.id)
      for (const v of Object.values(sp.choices)) if (!ex.includes(v)) violations.push(`${r.id}:choice`)
      t.split++
      if (sp.marker) t.marker++
      else t.sentence++
      splitRows.push({ id: r.id, type: r.type, text: ex, pieces: sp.pieces, choices: sp.choices })
    }
    const sum = (f: (v: (typeof by)[string]) => number, pick: (k: string) => boolean = () => true) => Object.entries(by).filter(([k]) => pick(k)).reduce((s, [, v]) => s + f(v), 0)
    const pct = (a: number, b: number) => (b ? Math.round((1000 * a) / b) / 10 : 0)
    const choiceType = (k: string) => !UNDERLINE.has(k)
    const exAll = sum((v) => v.ex), splitAll = sum((v) => v.split)
    const exC = sum((v) => v.ex, choiceType), splitC = sum((v) => v.split, choiceType)

    // 무작위 표본 30 — 고정 씨앗(재실행해도 같은 표본)
    let seed = 20261205
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
    const pool = [...splitRows].sort((a, b) => a.id.localeCompare(b.id))
    const sentencePool = pool.filter((x) => !/오답/.test(x.pieces[1] ?? ''))
    const sample: typeof pool = []
    const src = sentencePool.length >= 30 ? sentencePool : pool
    const taken = new Set<number>()
    while (sample.length < Math.min(30, src.length)) { const i = Math.floor(rnd() * src.length); if (!taken.has(i)) { taken.add(i); sample.push(src[i]!) } }

    const L = [`# 해설 자르기 — 실제 은행 문항 ${rows.length}`, '',
      `- 해설 있음 ${exAll} · 잘림 ${splitAll} (${pct(splitAll, exAll)}%)`,
      `- 선택지 유형(밑줄 · 자리 번호 유형 ${[...UNDERLINE].join(' · ')} 제외) 해설 ${exC} · 잘림 ${splitC} (${pct(splitC, exC)}%)`,
      `- 「이어 붙이면 원문과 같다」 위반 ${violations.length}건${violations.length ? ': ' + violations.slice(0, 20).join(', ') : ''}`,
      '', '| 유형 | 문항 | 해설 | ①~⑤ 있음 | 정답 번호 읽힘 | 잘림 | 「오답」 표지 | 문장 머리 번호 | 잘림 % |', '|---|---|---|---|---|---|---|---|---|']
    for (const [k, v] of Object.entries(by).sort()) L.push(`| ${k}${UNDERLINE.has(k) ? ' *' : ''} | ${v.n} | ${v.ex} | ${v.circled} | ${v.answerRead} | ${v.split} | ${v.marker} | ${v.sentence} | ${pct(v.split, v.ex)} |`)
    // 전 · 후 — 묶음 11 규칙의 잘림 수(그때 split-report.md 그대로)와 지금
    L.push('', '## 전 · 후 (묶음 11 규칙 → 묶음 13 규칙)', '', '| 유형 | 해설 | 전 잘림 | 후 잘림 | 전 % | 후 % |', '|---|---|---|---|---|---|')
    for (const [k, v] of Object.entries(by).sort()) { const b = BEFORE[k] ?? 0; L.push(`| ${k}${UNDERLINE.has(k) ? ' *' : ''} | ${v.ex} | ${b} | ${v.split} | ${pct(b, v.ex)} | ${pct(v.split, v.ex)} |`) }
    const beforeAll = Object.values(BEFORE).reduce((a, b) => a + b, 0)
    L.push(`| 합 | ${exAll} | ${beforeAll} | ${splitAll} | ${pct(beforeAll, exAll)} | ${pct(splitAll, exAll)} |`)
    // 묶음 13 유형 — 유형마다 잘린 것 무작위 10(씨앗 20261213 · 눈으로 읽어 틀린 자르기를 센다)
    let seed2 = 20261213
    const rnd2 = () => ((seed2 = (seed2 * 1103515245 + 12345) % 2147483648) / 2147483648)
    L.push('', '## 묶음 13 유형 — 유형마다 잘린 것 무작위 10 (씨앗 20261213)', '')
    for (const k of B13) {
      const sp = pool.filter((x) => x.type === k)
      const pick: typeof sp = []
      const seen = new Set<number>()
      while (pick.length < Math.min(10, sp.length)) { const i = Math.floor(rnd2() * sp.length); if (!seen.has(i)) { seen.add(i); pick.push(sp[i]!) } }
      L.push(`### ${k} — 잘림 ${sp.length} 중 ${pick.length}`, '')
      for (const s of pick) {
        L.push(`- \`${s.id.slice(0, 8)}\` 정답 ${String((rows.find((r) => r.id === s.id)?.answer_key as Record<string, unknown>)?.answer ?? '?')} · 조각: ${s.pieces.filter((p) => p !== '').map((p) => p.replace(/\n/g, ' ')).join(' ‖ ')}`)
        L.push(`  - 번호별: ${Object.entries(s.choices).map(([n, v]) => `${n} → 「${v.slice(0, 30)}${v.length > 30 ? '…' : ''}」`).join(' · ')}`)
      }
      L.push('')
    }
    L.push('', '\\* 밑줄 · 자리 번호 유형', '', `## 무작위 표본 ${sample.length} (문장 머리 번호로 잘린 것 · 씨앗 20261205)`, '')
    for (const s of sample) {
      L.push(`### \`${s.id}\` ${s.type}`, '', '원문:', '', '> ' + s.text.replace(/\n/g, ' '), '', '조각(‖ = 경계):', '', '> ' + s.pieces.filter((p) => p !== '').join(' ‖ ').replace(/\n/g, ' '), '',
        '번호별: ' + Object.entries(s.choices).map(([n, v]) => `${n} → 「${v.slice(0, 40)}${v.length > 40 ? '…' : ''}」`).join(' · '), '')
    }
    // 진단: 선택지 유형에서 ①~⑤ 가 있는데 해설에서 정답 번호를 못 읽은 것 — 정답 번호 둘레 글(보고용으로만 answer_key.answer 를 쓴다)
    const unread = rows.filter((r) => choiceType(r.type)).map((r) => ({ r, ex: explanationOf(r.answer_key) })).filter(({ ex }) => ex && /[①②③④⑤]/.test(ex) && answerNumberOf(ex) === null)
    L.push(`## 정답 번호를 못 읽은 선택지 유형 해설 ${unread.length} — 앞 25개(정답 번호 둘레)`, '')
    for (const { r, ex } of unread.slice(0, 25)) {
      const a = Number((r.answer_key as Record<string, unknown>)?.answer)
      const c = '①②③④⑤'[a - 1] ?? '?'
      const at = ex!.indexOf(c)
      L.push(`- ${r.type} · ${at < 0 ? '(정답 번호 글자 없음) ' + ex!.slice(0, 60) : '…' + ex!.slice(Math.max(0, at - 30), at + 40) + '…'}`)
    }
    fs.writeFileSync(path.join(DIR, 'split-report.md'), L.join('\n') + '\n')
    // 진단(보고 전용): 유형별 안 잘린 해설 앞 8개 — 규칙을 넓힐 때 꼴을 본다
    const U = ['# 안 잘린 해설 — 유형별 앞 8개', '']
    for (const k of Object.keys(by).sort()) {
      const left = rows.filter((r) => r.type === k).map((r) => ({ r, ex: explanationOf(r.answer_key) })).filter(({ ex }) => ex && !splitExplanation(ex)).slice(0, 8)
      U.push(`## ${k}`, '')
      for (const { r, ex } of left) U.push(`- \`${r.id.slice(0, 8)}\` 정답 ${String((r.answer_key as Record<string, unknown>)?.answer ?? '?')} · ${ex!.replace(/\n/g, ' ')}`)
      U.push('')
    }
    fs.writeFileSync(path.join(DIR, 'split-unsplit-samples.md'), U.join('\n') + '\n')
    expect(violations).toEqual([])
  })
})
