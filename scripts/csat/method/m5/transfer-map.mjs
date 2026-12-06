// scripts/csat/method/m5/transfer-map.mjs
// 전이 연결(INBOX 2026-12-06 18:15 ⓑ #6) — 문항 끝 「같은 방식으로 나온 다른 문항」 하나를 미리 정한다.
//   같은 방식 = 같은 유형 · 원장(v2.2) 굵은 걸음이 같음 · 원장 오답 갈래가 같음 · 다른 회차.
//   입력  scripts/csat/method/m1b/m1b-matrix.json(두 풀이조 합집합을 굵은 갈래로 올린 문항별 기록 — must_do · lures)
//         docs/csat-learner/method/criteria-v2.2.json(유형별 method[].group 순서 · lure_questions[].group 순서)
//   출력  apps/web/src/lib/csat/method/ledger/transfer.json
//   굵은 걸음 = 그 유형 원장 걸음 가운데 이 문항 must_do 받침이 가장 큰 것(같으면 원장 순서) · 「갈래 걸음」 은 받침이 없어 빠진다.
//   오답 갈래 = 그 유형 원장 오답 물음 가운데 이 문항 선지 전체의 받침 합이 가장 큰 것(같으면 원장 순서).
//   ⚠ 정답은 싣지 않는다 — 선지 번호 · 정답 · 근거 문장 번호 · 받침 수 모두 출력에 없다(문항 id · 걸음 순번 · 물음 순번만).
//   m1b 자료에 없는 회차(1차 holdout · 2차 예비 · 도표 미확인)는 출발 · 도착 모두 없다 — 그 문항 끝에는 링크가 안 선다.
//   재실행 안전: 같은 입력이면 같은 출력. `--check` 는 파일을 쓰지 않고 다르면 exit 1.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const D = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(D, '../../../..')
const MATRIX = 'scripts/csat/method/m1b/m1b-matrix.json'
const CRITERIA = 'docs/csat-learner/method/criteria-v2.2.json'
const OUT = 'apps/web/src/lib/csat/method/ledger/transfer.json'

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex')
const matrixRaw = fs.readFileSync(path.join(ROOT, MATRIX), 'utf8')
const criteriaRaw = fs.readFileSync(path.join(ROOT, CRITERIA), 'utf8')
const items = JSON.parse(matrixRaw).items ?? {}
const types = JSON.parse(criteriaRaw).types ?? {}

const examOf = (id) => id.split('#')[0]
const noOf = (id) => Number(id.split('#')[1])

/** 점수가 가장 큰 순번(같으면 앞) — 0 이하뿐이면 -1 */
function best(scores) {
  let at = -1
  let top = 0
  scores.forEach((s, i) => {
    if (s > top) {
      top = s
      at = i
    }
  })
  return { at, top }
}

/** 문항 하나의 굵은 걸음 · 오답 갈래 */
export function signatureOf(item, ledgerType) {
  const must = item.must_do ?? {}
  const step = best((ledgerType.method ?? []).map((m) => Number(must[m.group] ?? 0)))
  const lureSum = {}
  for (const opt of Object.values(item.lures ?? {})) for (const [g, n] of Object.entries(opt ?? {})) lureSum[g] = (lureSum[g] ?? 0) + Number(n)
  const lure = best((ledgerType.lure_questions ?? []).map((q) => Number(lureSum[q.group] ?? 0)))
  return step.at < 0 || lure.at < 0 ? null : { step: step.at, lure: lure.at, weight: step.top + lure.top }
}

const sigs = []
for (const id of Object.keys(items).sort()) {
  const it = items[id]
  const lt = types[it.type]
  if (!lt) continue
  const sig = signatureOf(it, lt)
  if (sig) sigs.push({ id, type: it.type, ...sig })
}

const groups = new Map()
for (const s of sigs) {
  const k = `${s.type}|${s.step}|${s.lure}`
  if (!groups.has(k)) groups.set(k, [])
  groups.get(k).push(s)
}

const map = {}
for (const s of sigs) {
  const cands = groups
    .get(`${s.type}|${s.step}|${s.lure}`)
    .filter((c) => examOf(c.id) !== examOf(s.id))
    // 받침이 두터운 문항 먼저 → 회차 id 내림차순(최근 회차 쪽) → 번호
    .sort((a, b) => b.weight - a.weight || examOf(b.id).localeCompare(examOf(a.id)) || noOf(a.id) - noOf(b.id))
  if (cands[0]) map[s.id] = { to: cands[0].id, type: s.type, step: s.step, lure: s.lure }
}

const out = {
  _meta: {
    from: [MATRIX, CRITERIA],
    from_sha256: [sha(matrixRaw), sha(criteriaRaw)],
    script: 'scripts/csat/method/m5/transfer-map.mjs',
    note: '빌드 생성물 — 손으로 고치지 않는다. type 은 그 문항 유형(화면 유형과 다르면 링크를 안 세운다) · step · lure 는 그 유형 원장 method · lure_questions 의 순번이다. 정답 · 선지 번호 없음.',
  },
  items: map,
}
const text = JSON.stringify(out, null, 1) + '\n'
const outPath = path.join(ROOT, OUT)
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(outPath) ? fs.readFileSync(outPath, 'utf8') : ''
  if (cur !== text) {
    console.error(`transfer-map: ${OUT} 가 입력과 다르다 — 다시 돌린다`)
    process.exit(1)
  }
  console.log('transfer-map: 같음')
} else {
  fs.writeFileSync(outPath, text)
  console.log(`transfer-map: 문항 ${sigs.length} 가운데 ${Object.keys(map).length} 에 연결 → ${OUT}`)
}
