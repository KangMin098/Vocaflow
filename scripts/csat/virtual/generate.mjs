// scripts/csat/virtual/generate.mjs
//
// 등급별 가상 학습자 2판 — 응답지 생성(명령 한 줄). 파일만 읽는다(DB · 비밀값 접근 없음). **합성 자료다.**
//   node scripts/csat/virtual/generate.mjs --exam 2026 --grade 3 --n 100 --seed s1 [--type balanced|vocab_weak|syntax_weak|inference_weak]
//        [--materials <_v/materials>] [--params <_v/v2/params.json>] [--out <파일.json>] [--tilt 0]
//   등급 = 100점 만점 총점(듣기 1~17번 포함)의 절대 등급. 같은 인자 · 같은 씨앗이면 같은 응답지.
//   대상: 문항별 선지 분포와 실제 등급 비율이 모두 있는 회차(평가원 절대평가 회차).
// 출력: { synthetic: true, exam_id, grade, type, seed, params_rev, sheets: [{ theta, score, choices: "45자리" }] }

import fs from 'node:fs'

import { loadExams } from './materials.mjs'
import { generateGrade, withB } from './model.mjs'

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d)
const ROOT = 'D:/workspace/projects/vocaflow/materials/vocaflow-csat-redesign-20261114/_v'
const exam = arg('--exam'), grade = Number(arg('--grade')), n = Number(arg('--n', '10')), seed = arg('--seed', 'vl'), type = arg('--type', 'balanced')
if (!exam || !(grade >= 1 && grade <= 9)) throw new Error('--exam <회차> --grade <1~9> 필요')
const params = JSON.parse(fs.readFileSync(arg('--params', `${ROOT}/v2/params.json`), 'utf8'))
if (process.argv.includes('--tilt')) params.tilt = Number(arg('--tilt'))
const ex = loadExams(arg('--materials', `${ROOT}/materials`)).find((e) => e.exam_id === exam)
if (!ex) throw new Error(`회차 ${exam}: 선지 분포 45문항 + 실제 등급 비율이 있는 절대평가 회차가 아니다`)
const items = withB(ex.items, params)
const sheets = generateGrade({ items, grade, n, seed, type, params }).map((s) => ({ theta: s.theta, score: s.score, choices: s.choices.join('') }))
const out = { synthetic: true, format: 'vl-sheets-2', exam_id: exam, grade, type, seed, params_rev: params.rev, item_order: 'no 1~45', n: sheets.length, sheets }
if (arg('--out')) { fs.writeFileSync(arg('--out'), JSON.stringify(out)); console.log(`응답지 ${sheets.length}장 → ${arg('--out')} (합성)`) } else console.log(JSON.stringify(out))
