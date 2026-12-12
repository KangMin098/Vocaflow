// scripts/csat/method/m5/roots-map.mjs
// 뿌리 화면(INBOX 2026-12-06 18:15 ⓑ #6) — M2 뿌리 4 와 유형 연결을 학습자용 빌드본으로 만든다.
//   입력  docs/csat-learner/method/criteria-v2.2.json(types[].roots — 첫 값이 유형의 본 뿌리, 나머지는 끼는 걸음)
//         docs/csat-learner/method/m2b/roots-final.json(support1.roots[].statement — 뿌리 한 문장)
//   출력  apps/web/src/lib/csat/method/ledger/roots.json
//   build-ledger.mjs 는 roots 칸을 버린다(내부 칸). 그 스크립트는 다른 조가 고치는 중이라 건드리지 않고 이 파일로 따로 뽑는다.
//   싣지 않는 것: 문항 수 · 받침 · 반례 · 덮음 수치 · 문항 id(학습자 화면에 수치 · 점수를 내지 않는다).
//   재실행 안전: 같은 입력이면 같은 출력(키 순서 고정). `--check` 는 파일을 쓰지 않고 다르면 exit 1.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const D = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(D, '../../../..')
const CRITERIA = 'docs/csat-learner/method/criteria-v2.2.json'
const ROOTS = 'docs/csat-learner/method/m2b/roots-final.json'
const OUT = 'apps/web/src/lib/csat/method/ledger/roots.json'

// 뿌리 이름 — 학습자가 손으로 하는 동작(M2_ROOTS 「갈래」 칸을 쉬운 말로). 한 문장 본문은 roots-final 에서 온다.
const NAMES = {
  R1: '뜻을 옮긴다',
  R2: '방향부터 정한다',
  R3: '이음을 맞춘다',
  R4: '하나씩 맞댄다',
}

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex')
const criteriaRaw = fs.readFileSync(path.join(ROOT, CRITERIA), 'utf8')
const rootsRaw = fs.readFileSync(path.join(ROOT, ROOTS), 'utf8')
const criteria = JSON.parse(criteriaRaw)
const rootsSrc = JSON.parse(rootsRaw).support1?.roots ?? {}

const roots = Object.keys(NAMES).map((id) => {
  const statement = String(rootsSrc[id]?.statement ?? '').trim()
  if (!statement) throw new Error(`roots-map: ${id} 한 문장이 없다`)
  // 「동작 — 거르는 것」 두 마디로 가른다
  const [act, filter] = statement.replace(/\.$/, '').split(/\s+—\s+/)
  return { id, name: NAMES[id], act: act.trim(), filter: filter ? filter.trim() : null }
})

const types = {}
for (const typeId of Object.keys(criteria.types ?? {}).sort()) {
  const r = (criteria.types[typeId].roots ?? []).filter((x) => x in NAMES)
  if (!r.length) continue
  types[typeId] = { home: r[0], also: r.slice(1) }
}

const out = {
  _meta: {
    from: [CRITERIA, ROOTS],
    from_sha256: [sha(criteriaRaw), sha(rootsRaw)],
    script: 'scripts/csat/method/m5/roots-map.mjs',
    note: '빌드 생성물 — 손으로 고치지 않는다. home = 유형의 본 뿌리 · also = 그 유형 안에 끼는 다른 뿌리의 걸음.',
  },
  roots,
  types,
}
const text = JSON.stringify(out, null, 1) + '\n'
const outPath = path.join(ROOT, OUT)
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(outPath) ? fs.readFileSync(outPath, 'utf8') : ''
  if (cur !== text) {
    console.error(`roots-map: ${OUT} 가 입력과 다르다 — 다시 돌린다`)
    process.exit(1)
  }
  console.log('roots-map: 같음')
} else {
  fs.writeFileSync(outPath, text)
  console.log(`roots-map: ${roots.length} 뿌리 · ${Object.keys(types).length} 유형 → ${OUT}`)
}
