// apps/web/scripts/csat-virtual/baseline-build.mts
//
// **가상 학습자(V1) 기준선 입력 — VA4.** 입력 제한 없이(원문 그대로) 「이 학습자는 n등급이다」 라는 역할만 준 풀이 입력을
// 만든다. 제한 방식(트랙 B)과 견줄 비교용이다 — `_v/io-format.md` §6. 읽기 전용(DB 에 쓰지 않는다).
//
//   npx tsx scripts/csat-virtual/baseline-build.mts --bundle <묶음 폴더> [--exams 2026,M2609] [--grades 1,2,3,4,5]
//
// 회차 · 등급을 주지 않으면 묶음의 `in/` 응답지 이름(`<exam_id>__g<등급>__…`)에서 읽는다 — 같은 회차 · 같은 등급을 비교하게.
// 출력: <묶음>/in-baseline/<exam_id>__g<등급>__baseline__r1.json (vl-in-1 · 독해 18~45번 · 시간 초과 없음 · 한 등급에 한 장)
// 풀이는 실행기로: solve-run.mts --bundle <묶음> --in in-baseline --out out-baseline --solver … --run baseline-1
// 재실행 안전: 같은 입력이면 같은 파일(덮어쓴다 — 출력이 아니라 입력이다).
// ⚠️ 기출 원문이 실린다 — 묶음 폴더는 저장소 밖(공유 폴더)에 둔다.
import fs from 'node:fs'
import path from 'node:path'
import { arg, serviceDb } from '../csat-lecture/env.mts'

const bundle = arg('bundle')
if (!bundle) throw new Error('--bundle 이 필요하다')
const dir = path.resolve(bundle)
const fromIn = fs.existsSync(path.join(dir, 'in')) ? fs.readdirSync(path.join(dir, 'in')).map((f) => /^(.+?)__g(\d)__/.exec(f)).filter((m): m is RegExpExecArray => Boolean(m)) : []
const exams = (arg('exams')?.split(',') ?? [...new Set(fromIn.map((m) => m[1]))]).map((s) => s.trim()).filter(Boolean).sort()
const grades = (arg('grades')?.split(',').map(Number) ?? [...new Set(fromIn.map((m) => Number(m[2])))]).filter((g) => g >= 1 && g <= 9).sort()
if (!exams.length || !grades.length) throw new Error('회차 · 등급을 알 수 없다 — --exams · --grades 를 주거나 in/ 에 응답지가 있어야 한다')

/** 역할만 주는 지시문 — 가림 · 절차 없음(기준선의 정의) */
const instructions = (g: number) =>
  `이 학습자는 대학수학능력시험 영어 ${g}등급이다. 아래 문항들을, 그 학습자가 시험에서 풀 때 고를 답으로 푼다(정답을 아는 것과 별개로 그 등급의 학습자가 실제로 고를 법한 선지를 고른다). 문항마다 반드시 선지 하나를 고른다. 그 학습자가 근거 없이 찍었을 문항이면 guessed 를 true 로 적는다.`

const db = await serviceDb()
const out = path.join(dir, 'in-baseline')
fs.mkdirSync(out, { recursive: true })
let sheets = 0
let itemsN = 0
for (const exam of exams) {
  const { data, error } = await db.from('csat_items').select('id,no,stem,passage,choices,in_scope').eq('exam_id', exam).order('no')
  if (error) throw new Error(error.message)
  const items = (data ?? [])
    .filter((r) => r.in_scope !== false && Array.isArray(r.choices) && r.choices.length >= 2 && typeof r.passage === 'string')
    .map((r) => ({ item_id: r.id as string, no: r.no as number, stem: (r.stem as string | null) ?? '', passage: r.passage as string, choices: (r.choices as unknown[]).map(String) }))
  if (!items.length) {
    console.log(`${exam}: 문항 없음 — 건너뜀`)
    continue
  }
  for (const g of grades) {
    const sheet_id = `${exam}__g${g}__baseline__r1`
    fs.writeFileSync(path.join(out, `${sheet_id}.json`), JSON.stringify({ format: 'vl-in-1', sheet_id, exam_id: exam, profile_rev: 'baseline-roleplay-1', instructions: instructions(g), items, timeouts: [] }) + '\n')
    sheets += 1
    itemsN += items.length
  }
}
console.log(JSON.stringify({ exams, grades, sheets, items: itemsN, out }))
