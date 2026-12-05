// apps/web/scripts/csat-lecture/case-line-check.mts
//
// case_line 자동 검사(계획 §3 의 1~6 · 8) — DB 를 읽거나 쓰지 않는다. 결속(7)은 import 가 DB 와 대조한다.
//   npx tsx scripts/csat-lecture/case-line-check.mts --name pilot
// 입력: scripts/csat/case-line/<name>/input.json · out.json → 통과/실패 건과 사유를 출력하고 check.json 에 쓴다.

import fs from 'node:fs'
import path from 'node:path'

import { arg } from './env.mts'

type In = { id: string; type_id: string; gold: boolean; takeaway: { core: string; method: string } | null; sentences: { k: number; text: string }[]; choices: unknown; answer: number | null; locus: { sentence_index: number[] } }
type Line = { cue: string; evidence: number[]; quotes: string[] }

const DIR = path.resolve('../../scripts/csat/case-line', arg('name', 'pilot')!)
const input = JSON.parse(fs.readFileSync(path.join(DIR, 'input.json'), 'utf8')) as { items: In[] }
const out = JSON.parse(fs.readFileSync(path.join(DIR, 'out.json'), 'utf8')) as { lines: Record<string, Line> }

const FRAME = ['기준', '누적', '관계', '흐름', '단서', '포인트', '구조', '맥락']
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
const choiceTexts = (c: unknown): string[] => (Array.isArray(c) ? c.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))) : [])

/** 정답 선지와 6자 이상 공통 구간(공백 제외)이 있나 */
function sharesRun(a: string, b: string, n = 6): string | null {
  const x = a.replace(/\s/g, '')
  const y = b.replace(/\s/g, '')
  for (let i = 0; i + n <= x.length; i++) if (y.includes(x.slice(i, i + n))) return x.slice(i, i + n)
  return null
}

const result: Record<string, { ok: boolean; problems: string[] }> = {}
const seen = new Map<string, string>()
for (const it of input.items) {
  const l = out.lines[it.id]
  const p: string[] = []
  if (!l) {
    result[it.id] = { ok: false, problems: ['줄 없음'] }
    continue
  }
  const cue = l.cue.trim()
  const len = [...cue].length
  // 1 한 문장
  if (/\n/.test(cue)) p.push('줄바꿈')
  // 끝 마침표는 있어도 없어도 된다(골드 표본도 마침표 없이 끝난다). 중간 종결은 안 된다
  if (/[.?!]\s/.test(cue.replace(/[.?!]$/, ''))) p.push('한 문장이 아니다(중간 종결)')
  if (len < 25 || len > 80) p.push(`길이 ${len}자(25~80)`)
  if (/요[.?!]$|습니다[.?!]$|보자[.?!]$|[!]/.test(cue)) p.push('존댓말 · 감탄 · 권유')
  // 2 근거
  if (!l.evidence?.length) p.push('evidence 없음')
  // evidence 는 0부터 센 지문 문장 번호(분석 locus 는 번호 체계가 문항마다 어긋나 쓰지 않는다 — 시범 채점에서 확인)
  else if (l.evidence.some((e) => !it.sentences.some((s) => s.k === e))) p.push(`evidence ${l.evidence} 가 지문 문장 번호(0~${it.sentences.length - 1}) 밖`)
  for (const q of l.quotes ?? []) {
    const inEv = (l.evidence ?? []).some((e) => norm(it.sentences.find((s) => s.k === e)?.text ?? '').includes(norm(q)))
    if (!inEv) p.push(`인용 「${q}」 가 evidence 문장 안에 없다`)
  }
  // 3 인용
  const passage = norm(it.sentences.map((s) => s.text).join(' '))
  for (const q of l.quotes ?? []) {
    if (q.split(/\s+/).filter(Boolean).length > 6) p.push(`인용 6낱말 초과: ${q}`)
    if (!passage.includes(norm(q))) p.push(`인용이 지문에 없다: ${q}`)
  }
  const runs = cue.match(/[A-Za-z][A-Za-z'’\- ]*[A-Za-z]/g) ?? []
  for (const r of runs) if (!(l.quotes ?? []).some((q) => norm(q).includes(norm(r)))) p.push(`인용 목록에 없는 영어: ${r}`)
  // 4 틀 낱말만의 마디
  for (const part of cue.replace(/[.?!]$/, '').split(/[,·]/)) {
    const words = part.trim().split(/\s+/).filter(Boolean)
    if (words.length && words.every((w) => FRAME.some((f) => w.startsWith(f)) || /^(이|그|의|는|은|가|을|를|과|와|에|로)$/.test(w))) p.push(`틀 낱말만의 마디: ${part.trim()}`)
  }
  // 5 누설
  if (/[①②③④⑤]|\d번/.test(cue)) p.push('정답 번호를 쓴다')
  const ans = it.answer != null ? choiceTexts(it.choices)[it.answer - 1] : undefined
  if (ans) {
    // 지문을 그대로 옮긴 인용은 빼고 본다(인용은 3에서 지문 대조로 따로 검사)
    let rest = cue
    for (const q of l.quotes ?? []) rest = rest.split(q).join(' ')
    const run = sharesRun(rest, ans)
    if (run) p.push(`정답 선지와 공통 구간: ${run}`)
  }
  // 6 사례형 · 중복
  if (it.takeaway && (cue.includes(it.takeaway.core.replace(/[.]$/, '')) || cue.includes(it.takeaway.method.replace(/[.]$/, '')))) p.push('유형 한 줄을 그대로 썼다')
  const dup = seen.get(cue)
  if (dup) p.push(`${dup} 와 같은 줄`)
  seen.set(cue, it.id)
  result[it.id] = { ok: p.length === 0, problems: p }
}
const ok = Object.values(result).filter((r) => r.ok).length
fs.writeFileSync(path.join(DIR, 'check.json'), JSON.stringify(result, null, 2) + '\n')
console.log(`통과 ${ok}/${input.items.length}`)
for (const [id, r] of Object.entries(result)) if (!r.ok) console.log(` · ${id}: ${r.problems.join(' / ')}`)
