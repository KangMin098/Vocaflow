// scripts/csat/inquiry-rebind-renumber.mjs
//
// **문장 번호를 고친 분석 새 판본이 발행된 뒤, 탐구 자료를 그 판본에 다시 묶는다.** (트랙 A · 2026-11-14 · 준비물 — 발행 승인 전에는 `--write` 를 돌리지 않는다)
//
// 왜 필요한가: 탐구 자료(`inquiry-data.json`)는 분석 판본 번호에 결속돼 있다 — 화면은 번호가 다르면 stale 로 보고 문항별 원리 · 비교 쌍 ·
//   설계 재구성을 빼 버린다(`lib/csat/inquiry/data.ts` lookupInquiry). 새 판본(renumber-skeleton-20261114)을 발행하면 그 문항의 탐구 자료가
//   통째로 사라지므로, 발행과 **같은 묶음**으로 결속 번호를 올려야 한다.
// 무엇이 걸리나: 검수 표시(verified)는 「내용 해시에 묶인 독립 pass」 이고 그 해시에 `analysis_version` 이 들어 있다(`lib-inquiry-review.mjs`
//   contentHash). 번호만 올려도 해시가 바뀌어 기존 pass 가 풀린다 → 새 해시에 묶인 판정이 있어야 한다. 비교 쌍도 양쪽의 inquiry_hash 에
//   묶여 있어 같은 문항이 든 쌍은 다시 뽑아(compare-v3-export) 검수 결속을 맞춰야 한다.
// 이 스크립트가 하는 일(`--write`):
//   ① `scripts/csat/inquiry-drain/*.out.json` 에서 대상 문항의 `analysis_version` 을 새 판본 번호로 올린다(다른 글자는 건드리지 않는다)
//   ② 새 해시에 묶인 **승계 판정** 파일 `review-rv-renumber-20261114.json` 을 쓴다 — 근거: 분석 새 판본은 문장 번호만 바뀌었고
//      (`renumber-validate.mjs` 통과) 탐구 자료의 내용 칸은 한 글자도 바뀌지 않는다. 이전 독립 검수(pass)의 해시와 검수자를 why 에 적는다.
//      ⚠️ 이것은 새 독립 검수가 아니라 **기계 대조에 기댄 승계**다. 승계를 독립 검수로 인정할지는 결정 사항이다(STATUS_A 2026-11-14).
//   ③ 그 뒤에 사람이 돌릴 명령을 출력한다(탐구 빌드 · 비교 쌍 재결속 · 구운 자료 확인).
// 기본은 예행 — 무엇이 어떻게 바뀌는지만 출력한다. 대상은 DB 가 아니라 저장소의 드레인 산출물이다(DB 를 읽지도 쓰지도 않는다).
//
//   node scripts/csat/inquiry-rebind-renumber.mjs            # 예행
//   node scripts/csat/inquiry-rebind-renumber.mjs --write    # 발행 승인 · 발행 직후에만

import fs from 'node:fs'
import path from 'node:path'

import { CRITERIA_VERSION, PAIR_CRITERIA_VERSION, contentHash, pairContentHash } from './lib-inquiry-review.mjs'

/** 문장 번호를 고친 새 판본 가운데 탐구 자료가 결속된 문항 — { 문항: [지금 결속 판본, 새 판본] } */
// 2026-11-14 사용자 승인: 번호만 바뀐 판본(renumber-skeleton) + 끌리는 구절 키만 보탠 판본(lure-quote — 분석 글 동일 · 탐구 내용 칸 동일).
// 사실 오류를 고친 4건(main-distractor-review: 2020#33 · 2024#34 · M2306#34 · M2506#34)은 승계하지 않는다 — 독립 재검수 통과 뒤 따로 묶는다.
const TARGETS = {
  '2023#18': [5, 6], 'M2309#19': [3, 4], 'M2109#31': [3, 4], 'M2109#32': [3, 4], 'M2206#34': [4, 5],
  '2018#29': [8, 9], '2018#31': [5, 6], '2020#32': [4, 5], '2020#42': [5, 6], '2022#30': [5, 6], '2022#33': [4, 5],
  '2023#30': [5, 6], 'M2106#33': [4, 5], 'M2109#30': [4, 5], 'M2109#40': [4, 5],
}
// --fix: 사실 오류 정정 판본 중 독립 재검수(rv-fix-20261114 · 새 해시에 묶인 판정)를 통과한 문항 — 승계 판정을 쓰지 않는다
const FIX = ['--fix', '--fix2', '--fix3', '--fix4', '--fix5', '--fix6', '--fix7'].some((f) => process.argv.includes(f))
if (FIX) { for (const k of Object.keys(TARGETS)) delete TARGETS[k]; Object.assign(TARGETS, { 'M2306#34': [4, 5], 'M2506#34': [5, 6] }) }
// --revert: 발행을 되돌린 판본의 결속을 직전 판본 번호로 되돌린다(옛 해시의 기존 독립 판정이 다시 맞는다 · 판정 파일을 쓰지 않는다)
const REVERT = process.argv.includes('--revert') || process.argv.includes('--revert2')
// --fix2: 보류 2건(2020#33 탐구 자료 수정 뒤 독립 pass · 2024#34 분석 v6) — 판정 파일은 review-rv-fix2-20261114.json(독립 판정)
// --revert2: 세 명 재검수에서 revise 된 2018#29 v10 → 직전 발행 v8 로 결속 원복
const REVERT2 = process.argv.includes('--revert2')
const FIX2 = process.argv.includes('--fix2')
// --fix3: 검수 지적을 고친 판본(2018#29 v10 · M2109#40 v6) — 탐구 자료 독립 판정 review-rv-fix3-20261115.json
const FIX3 = process.argv.includes('--fix3')
if (FIX3) { for (const k of Object.keys(TARGETS)) delete TARGETS[k]; Object.assign(TARGETS, { '2018#29': [8, 10], 'M2109#40': [4, 6] }) }
if (FIX2 && !FIX3) { for (const k of Object.keys(TARGETS)) delete TARGETS[k]; Object.assign(TARGETS, { '2020#33': [4, 5], '2024#34': [4, 6] }) }
if (REVERT && !process.argv.includes('--revert2')) { for (const k of Object.keys(TARGETS)) delete TARGETS[k]; Object.assign(TARGETS, { '2018#29': [9, 8], '2020#32': [5, 4], '2020#42': [6, 5], 'M2109#40': [5, 4] }) }
if (process.argv.includes('--revert2')) { for (const k of Object.keys(TARGETS)) delete TARGETS[k]; Object.assign(TARGETS, { '2018#29': [10, 8] }) }
// --fix4: 풀이 단계 누설을 고친 판본 5건 — 탐구 자료 독립 판정 review-rv-leakfix-20261114.json
if (process.argv.includes('--fix4')) { for (const k of Object.keys(TARGETS)) delete TARGETS[k]; Object.assign(TARGETS, { '2020#42': [5, 8], '2025#42': [5, 6], 'M2706#29': [5, 6], '2020#30': [8, 9], '2026#30': [8, 9] }) }
// --fix5: 풀이 단계 2차 고침 판본 2건 — 탐구 자료 독립 판정 review-rv-leakfix2-20261114.json
if (process.argv.includes('--fix5')) { for (const k of Object.keys(TARGETS)) delete TARGETS[k]; Object.assign(TARGETS, { '2025#30': [6, 8], '2023#30': [6, 8] }) }
// --fix6: A4 정답 누출 고침 판본 3건(leak-fix-2 · AI 3명 pass 후 2026-11-22 발행) — 탐구 자료 독립 판정 review-rv-leakfix3-20261122.json
if (process.argv.includes('--fix6')) { for (const k of Object.keys(TARGETS)) delete TARGETS[k]; Object.assign(TARGETS, { '2018#29': [8, 11], 'M2209#30': [4, 6], 'M2506#30': [8, 10] }) }
// --fix7: A3 실측 — gold-fix-j01(2026-11-12) 발행 뒤 결속이 안 올라간 20번 4건 — 탐구 자료 독립 판정 review-rv-goldfix-20261122.json
if (process.argv.includes('--fix7')) { for (const k of Object.keys(TARGETS)) delete TARGETS[k]; Object.assign(TARGETS, { '2022#20': [5, 6], '2025#20': [4, 5], '2026#20': [4, 5], 'M2606#20': [4, 5] }) }
// --insert: 삽입 유형 번호 칸 정정 5건(번호만 바뀜 → 승계) — 승계 판정은 review-rv-insert-renumber-20261115.json
const INSERT = process.argv.includes('--insert')
if (INSERT) { for (const k of Object.keys(TARGETS)) delete TARGETS[k]; Object.assign(TARGETS, { '2019#38': [4, 5], '2019#39': [4, 5], 'M2006#39': [4, 5], 'M2109#39': [3, 4], 'M2409#38': [3, 4] }) }
const REVIEWER = INSERT ? 'rv-insert-renumber-20261115' : FIX ? 'rv-fix-carry-20261114' : 'rv-renumber-20261114'
const WORK = path.resolve('scripts/csat/inquiry-drain')
const WRITE = process.argv.includes('--write')

const verdicts = []
for (const f of fs.readdirSync(WORK).filter((x) => /^review-.*\.json$/.test(x))) {
  const j = JSON.parse(fs.readFileSync(path.join(WORK, f), 'utf8'))
  for (const v of j.verdicts ?? []) verdicts.push({ ...v, reviewer: j.reviewer, criteria: j.criteria ?? null, file: f })
}
const compare = JSON.parse(fs.readFileSync(path.resolve('apps/web/src/lib/csat/compare-v3-data.json'), 'utf8'))
const carried = []
const hashMap = new Map() // 옛 탐구 해시 → 새 해시 (v3 결과만 — 비교 쌍이 묶인 쪽)
let touchedFiles = 0
for (const f of fs.readdirSync(WORK).filter((x) => x.endsWith('.out.json')).sort()) {
  const file = path.join(WORK, f)
  const raw = fs.readFileSync(file, 'utf8')
  const j = JSON.parse(raw)
  let next = raw
  for (const item of j.items ?? []) {
    const t = TARGETS[item.id]
    if (!t || Number(item.analysis_version) !== t[0]) continue
    const oldHash = contentHash(item)
    const prior = verdicts.find((v) => v.id === item.id && v.content_hash === oldHash && v.verdict === 'pass')
    const bumped = { ...item, analysis_version: typeof item.analysis_version === 'string' ? String(t[1]) : t[1] }
    const newHash = contentHash(bumped)
    console.log(`${item.id} · ${f}: 결속 판본 ${t[0]} → ${t[1]} · 해시 ${oldHash} → ${newHash} · 이전 독립 pass ${prior ? `${prior.reviewer}(${prior.criteria})` : '없음(이 파일의 기록은 검수 결속이 없다 — 승계하지 않는다)'}`)
    if (f.startsWith('chunk-v3')) hashMap.set(oldHash, newHash)
    if (prior && j.writer_run !== REVIEWER) carried.push({ id: item.id, verdict: 'pass', content_hash: newHash, why: `분석 판본 ${t[0]}→${t[1]} 은 글 속 문장 번호만 바뀌었거나(renumber-validate 통과) 선지 항목에 lure_quote 키 하나만 더해짐(분석 글 동일) · 탐구 내용 칸 동일 · ${prior.reviewer} 의 pass(${oldHash}) 승계` })
    // 그 문항 레코드 안의 analysis_version 만 바꾼다 — 파일을 통째로 다시 쓰지 않고 그 자리의 값만 치환한다
    const anchor = `"id": ${JSON.stringify(item.id)}`
    const at = next.indexOf(anchor)
    if (at < 0) throw new Error(`${f}: ${item.id} 레코드 자리를 찾지 못했다(직렬화 꼴이 다르다)`)
    const re = /"analysis_version":\s*("?)(\d+)\1/
    const tail = next.slice(at)
    const m = re.exec(tail)
    if (!m || Number(m[2]) !== t[0] || m.index > 400) throw new Error(`${f}: ${item.id} 의 analysis_version 자리가 예상과 다르다`)
    next = next.slice(0, at) + tail.replace(re, `"analysis_version": ${m[1]}${t[1]}${m[1]}`)
  }
  if (next !== raw) {
    touchedFiles++
    if (WRITE) fs.writeFileSync(file, next)
  }
}
// ④ 공개 정본 inquiry-data.json — 원문 입력 청크(gitignore)가 이 환경에 없어 전체 빌드를 돌릴 수 없다.
//    빌드가 내는 것과 같도록 대상 문항 레코드의 analysis_version 한 칸만 올린다(verified 레코드만 · 다른 칸 그대로).
const PUB = path.resolve('apps/web/src/lib/csat/inquiry-data.json')
const pubDoc = JSON.parse(fs.readFileSync(PUB, 'utf8'))
let pubBumped = 0
for (const [id, [from, to]] of Object.entries(TARGETS)) {
  const r = pubDoc.items[id]
  if (!r) continue
  if (r.analysis_version !== from) throw new Error(`inquiry-data ${id}: 결속 판본 ${r.analysis_version} ≠ 예상 ${from}`)
  if (r.review !== 'verified') throw new Error(`inquiry-data ${id}: review=${r.review} — verified 만 올린다`)
  if (!FIX && !REVERT && !carried.some((c) => c.id === id)) throw new Error(`inquiry-data ${id}: 승계 판정이 없는데 공개 레코드가 있다`)
  r.analysis_version = to
  pubBumped++
}
// ⑤ 비교 쌍 작성 결과의 inquiry_hash 를 새 해시로 · 그 쌍의 이전 독립 pass 를 새 쌍 해시로 승계
const CDIR = path.resolve('scripts/csat/compare-drain')
const pairVerdicts = []
for (const f of fs.readdirSync(CDIR).filter((x) => /^review-v3p-[\w-]+\.json$/.test(x))) {
  const r = JSON.parse(fs.readFileSync(path.join(CDIR, f), 'utf8'))
  for (const v of r.verdicts ?? []) pairVerdicts.push({ ...v, reviewer: v.reviewer ?? r.reviewer, criteria: v.criteria ?? r.criteria })
}
const pairCarried = []
const pairFiles = new Map()
for (const f of fs.readdirSync(CDIR).filter((x) => /^chunk-v3p-\d+\.out\.json$/.test(x)).sort()) {
  const raw = fs.readFileSync(path.join(CDIR, f), 'utf8')
  const j = JSON.parse(raw)
  let next = raw
  for (const p of j.pairs ?? []) {
    const sides = ['left', 'right'].filter((k) => hashMap.has(p[k]?.inquiry_hash))
    if (!sides.length) continue
    const oldPH = pairContentHash(p)
    const prior = pairVerdicts.find((v) => v.pair_id === p.pair_id && v.content_hash === oldPH && v.verdict === 'pass' && v.criteria === PAIR_CRITERIA_VERSION)
    const bumped = structuredClone(p)
    for (const k of sides) {
      bumped[k].inquiry_hash = hashMap.get(p[k].inquiry_hash)
      next = next.split(`"inquiry_hash": "${p[k].inquiry_hash}"`).join(`"inquiry_hash": "${bumped[k].inquiry_hash}"`)
    }
    const newPH = pairContentHash(bumped)
    console.log(`쌍 ${p.pair_id} · ${f}: 해시 ${oldPH} → ${newPH} · 이전 pass ${prior ? prior.reviewer : '없음'}`)
    if (prior) pairCarried.push({ pair_id: p.pair_id, verdict: 'pass', content_hash: newPH, why: `양쪽 탐구 내용 동일 · 결속 분석 판본만 올라 inquiry_hash 가 바뀜 · ${prior.reviewer} 의 pass(${oldPH}) 승계` })
  }
  if (next !== raw) pairFiles.set(path.join(CDIR, f), next)
}
console.log(`공개 정본 결속 올림 ${pubBumped} · 쌍 파일 ${pairFiles.size} · 쌍 승계 ${pairCarried.length}`)
if (WRITE) {
  fs.writeFileSync(PUB, JSON.stringify(pubDoc, null, 1) + '\n')
  for (const [f, t] of pairFiles) fs.writeFileSync(f, t)
  if (!REVERT) fs.writeFileSync(path.join(CDIR, `review-v3p-${INSERT ? 'insert-renumber-20261115' : process.argv.includes('--fix5') ? 'leakfix2-20261114' : process.argv.includes('--fix4') ? 'leakfix-20261114' : FIX3 ? 'fix3-20261115' : FIX2 ? 'fix2-20261114' : FIX ? 'fix-20261114' : REVIEWER.replace(/^rv-/, '')}.json`), `${JSON.stringify({ reviewer: REVIEWER, criteria: PAIR_CRITERIA_VERSION, note: '기계 대조에 기댄 승계 판정 — 새 독립 검수가 아니다', verdicts: pairCarried }, null, 2)}\n`)
}
const pairs = Object.entries(compare.pairs ?? {}).filter(([, p]) => TARGETS[p.left] || TARGETS[p.right]).map(([id]) => id)
console.log(`\n바꿀 out 파일 ${touchedFiles} · 승계 판정 ${carried.length}건 · 다시 묶어야 하는 비교 쌍 ${pairs.length}: ${pairs.join(' · ') || '없음'}`)
const reviewFile = path.join(WORK, `review-${REVIEWER}.json`)
if (WRITE && !FIX && !REVERT) {
  fs.writeFileSync(reviewFile, `${JSON.stringify({ reviewer: REVIEWER, criteria: CRITERIA_VERSION, note: '기계 대조에 기댄 승계 판정 — 새 독립 검수가 아니다', verdicts: carried }, null, 2)}\n`)
  console.log(`썼다: out 파일 ${touchedFiles} · ${path.relative(process.cwd(), reviewFile)}`)
} else console.log('예행이다 — 아무것도 쓰지 않았다. 발행 승인 · 발행 직후에 --write.')
console.log([
  '',
  '이어서(발행 뒤 · 순서대로):',
  '  node scripts/csat/inquiry-drain-build.mjs --dry        # 세 문항이 verified 로 남는지 확인 → 문제없으면 --dry 없이',
  '  node scripts/csat/compare-v3-export.mjs                 # 위 비교 쌍의 inquiry_hash 가 바뀐다 — 쌍 검수 결속을 다시 맞춘다',
  '  node scripts/csat/compare-v3-validate.mjs && node scripts/csat/compare-v3-build.mjs',
  '  node scripts/csat/build-skeleton-data.mjs --check ; node scripts/csat/build-trap-atlas.mjs --check ; node scripts/csat/build-trap-drill.mjs --check',
].join('\n'))
