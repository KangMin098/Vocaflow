// scripts/csat/virtual/export-limited.mjs
//
// 가상 학습자 — 풀이 입력 만들기(입력 제한기 실행). DB · 비밀값에 접근하지 않는다(원문 파일만 읽는다).
//   node scripts/csat/virtual/export-limited.mjs --out <묶음 폴더> --exams 2025,M2606 --grades 1,2,3,4,5 --types vocab_weak,syntax_weak,inference_weak --reps 1 --seed pilot-1
// 산출(형식 = 작업 폴더 _v/io-format.md):
//   <out>/in/<sheet_id>.json    풀이 입력(정답 · 통계 없음)
//   <out>/key/key.json          정답 · 배점 · 유형(풀이자에게 주지 않는다)
//   <out>/key/limit-stats.json  응답지별 가림 · 훼손 · 시간 초과 수
//   <out>/manifest.json
// 재실행 안전: 같은 인자 · 같은 원문 파일이면 같은 산출(씨앗 결정). 문항 원문이 들어가므로 저장소에 커밋하지 않는다(out 은 저장소 밖).

import fs from 'node:fs'
import path from 'node:path'

import { learnerParams, lemmaCandidates, limitItem, timePlan } from './lib.mjs'

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d)
const OUT = arg('--out')
if (!OUT) throw new Error('--out <묶음 폴더> 필요')
const EXAMS = arg('--exams', '').split(',').filter(Boolean)
const GRADES = arg('--grades', '1,2,3,4,5').split(',').map(Number)
const TYPES = arg('--types', 'vocab_weak,syntax_weak,inference_weak').split(',')
const REPS = Number(arg('--reps', '1'))
const SEED = arg('--seed', 'vl')
if (!EXAMS.length) throw new Error('--exams 필요')

const INSTRUCTIONS = '아래 문항들을 주어진 글에 보이는 것만 근거로 푼다. ▒▒▒ 는 읽는 사람이 모르는 낱말이고 [...] 는 읽지 못한 부분이다 — 그 자리의 원래 내용을 기억이나 배경지식으로 채우지 않는다(이 지문을 전에 본 적이 있어도 쓰지 않는다). 가려진 낱말은 앞뒤 글로 추측해도 되지만, 추측에 기댄 판단이면 확신도를 낮춘다. 보이는 글로 판단이 서지 않으면 남은 선지 가운데 하나를 고르고 guessed: true 로 적는다. 문항마다 반드시 선지 하나를 고른다.'

const profile = JSON.parse(fs.readFileSync(new URL('./profile-v1.json', import.meta.url), 'utf8'))
// 원문 · 사전 순위는 DB 에서 직접 읽지 않는다 — Supabase MCP 로 받아 둔 파일만 읽는다(이 스크립트는 DB · 비밀값에 접근하지 않는다).
//   <raw>/<exam>.json  : [{ item_id, exam_id, no, type_id, stem, passage, choices[], answer, points }]
//   <raw>/<exam>.levels.txt : 'surface:v_level,…'(그 회차 지문 · 선지의 표면형 가운데 사전 RPC 가 V-Level 을 준 것)
const RAW = arg('--raw', path.join(OUT, 'key', 'raw'))
const items = [], rank = new Map()
for (const exam of EXAMS) {
  const rows = JSON.parse(fs.readFileSync(path.join(RAW, `${exam}.json`), 'utf8'))
  for (const r of rows) {
    if (typeof r.passage !== 'string' || !Array.isArray(r.choices)) continue
    items.push({ item_id: r.item_id, exam_id: r.exam_id, no: r.no, type_id: r.type_id, stem: r.stem ?? '', passage: r.passage, choices: r.choices.map(String), answer: r.answer, points: Number(r.points ?? 2) })
  }
  for (const pair of fs.readFileSync(path.join(RAW, `${exam}.levels.txt`), 'utf8').trim().split(',')) {
    const i = pair.lastIndexOf(':')
    if (i > 0) rank.set(pair.slice(0, i).toLowerCase(), Number(pair.slice(i + 1)))
  }
}
const list = [...new Set(items.flatMap((it) => ((it.passage + ' ' + it.choices.join(' ')).match(/[A-Za-z][A-Za-z'’-]*/g) ?? []).flatMap((w) => lemmaCandidates(w))))]
const rankOf = (w) => rank.get(w) ?? null

fs.mkdirSync(path.join(OUT, 'in'), { recursive: true })
fs.mkdirSync(path.join(OUT, 'key'), { recursive: true })
const sheets = [], stats = {}
for (const exam of EXAMS) {
  const examItems = items.filter((it) => it.exam_id === exam)
  for (const grade of GRADES) for (const type of TYPES) for (let rep = 1; rep <= REPS; rep++) {
    const sheetId = `${exam}__g${grade}__${type}__r${rep}`
    // 학습자 씨앗은 시험과 무관하다 — 같은 학습자가 여러 시험에서 같은 낱말을 알고 모른다
    const learner = { ...learnerParams(profile, grade, type, `${SEED}|g${grade}|${type}|r${rep}`), rankOf }
    const plan = new Map(timePlan(examItems, learner).map((p) => [p.item_id, p.timeout]))
    let masked = 0, wordsN = 0, degraded = 0, sentences = 0
    const out = []
    for (const it of examItems) {
      if (plan.get(it.item_id)) continue
      const lim = limitItem(it, learner)
      masked += lim.stats.masked; wordsN += lim.stats.words; degraded += lim.stats.degraded; sentences += lim.stats.sentences
      out.push({ item_id: it.item_id, no: it.no, stem: lim.stem, passage: lim.passage, choices: lim.choices })
    }
    const timeouts = examItems.filter((it) => plan.get(it.item_id)).map((it) => it.item_id)
    fs.writeFileSync(path.join(OUT, 'in', `${sheetId}.json`), JSON.stringify({ format: 'vl-in-1', sheet_id: sheetId, exam_id: exam, profile_rev: profile.rev, instructions: INSTRUCTIONS, items: out, timeouts }, null, 1))
    sheets.push({ sheet_id: sheetId, exam_id: exam, grade, type, rep, seed: learner.seed, items: out.length, timeouts: timeouts.length })
    stats[sheetId] = { words: wordsN, masked, maskedShare: +(masked / Math.max(1, wordsN)).toFixed(3), sentences, degraded, degradedShare: +(degraded / Math.max(1, sentences)).toFixed(3), timeouts: timeouts.length }
  }
}
fs.writeFileSync(path.join(OUT, 'key', 'key.json'), JSON.stringify(Object.fromEntries(items.map((it) => [it.item_id, { exam_id: it.exam_id, no: it.no, type_id: it.type_id, answer: it.answer, points: it.points }])), null, 1))
fs.writeFileSync(path.join(OUT, 'key', 'limit-stats.json'), JSON.stringify(stats, null, 1))
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({ format: 'vl-manifest-1', profile_rev: profile.rev, seed: SEED, exams: EXAMS, grades: GRADES, types: TYPES, reps: REPS, synthetic: true, dictionary_words_ranked: rank.size, dictionary_words_asked: list.length, sheets }, null, 1))
console.log(`응답지 ${sheets.length}장 · 문항 ${items.length} · 사전 순위 ${rank.size}/${list.length} 낱말`)
const byGrade = {}
for (const s of sheets) { const g = (byGrade[s.grade] ??= { masked: [], degraded: [], timeouts: [] }); g.masked.push(stats[s.sheet_id].maskedShare); g.degraded.push(stats[s.sheet_id].degradedShare); g.timeouts.push(s.timeouts) }
for (const [g, v] of Object.entries(byGrade)) console.log(`등급 ${g}: 가림 ${(v.masked.reduce((a, b) => a + b, 0) / v.masked.length).toFixed(3)} · 문장 훼손 ${(v.degraded.reduce((a, b) => a + b, 0) / v.degraded.length).toFixed(3)} · 시간 초과 평균 ${(v.timeouts.reduce((a, b) => a + b, 0) / v.timeouts.length).toFixed(1)}문항`)
