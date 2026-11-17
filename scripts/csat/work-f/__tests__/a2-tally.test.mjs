// scripts/csat/work-f/__tests__/a2-tally.test.mjs
//
// A-2 집계 도구의 실행 모드 회귀 — 합성 표본(임시 폴더)만 쓴다. 실제 검수 출력은 읽지 않는다.
//   · --check-only 는 일치도 · 결함 비율을 출력하지 않고 파일을 쓰지 않는다(검수 도중 독립성 보호)
//   · --help 는 아무것도 읽지 않고 사용법만 낸다 · 모르는 인자는 exit 2
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const TOOL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'a2-tally.mjs')
const run = (...args) => spawnSync(process.execPath, [TOOL, ...args], { encoding: 'utf8' })

function fixture({ withA = true, withB = true, brokenB = false, partialA = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'a2-tally-'))
  const items = [1, 2, 3, 4].map((n) => ({ item_id: `X#${n}`, analysis_version: 1, type_id: n <= 2 ? 'R-A' : 'R-B' }))
  fs.mkdirSync(path.join(dir, 'packets'))
  fs.writeFileSync(path.join(dir, 'packets', 'packet-01.json'), JSON.stringify({ packet: 'a2-01', items }))
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ strata: [{ type_id: 'R-A', weight: 10 }, { type_id: 'R-B', weight: 20 }] }))
  const out = (rid, failIds, list = items) => ({
    packet: 'a2-01',
    reviewer: { id: rid, kind: 'ai', model: 'test', session: `s-${rid}` },
    items: list.map((it) => {
      const bad = failIds.includes(it.item_id)
      return {
        item_id: it.item_id,
        analysis_version: 1,
        checks: { evidence: bad ? 'fail' : 'pass', distractors: 'pass', clues: 'pass', language: 'pass' },
        defects: bad ? [{ code: 'E1', severity: 'major', where: 'answer_locus.quote', problem: '근거 문장이 정답을 정하지 못한다(합성)' }] : [],
        overall: bad ? 'fail' : 'pass',
      }
    }),
  })
  if (withA) {
    fs.mkdirSync(path.join(dir, 'out', 'A'), { recursive: true })
    fs.writeFileSync(path.join(dir, 'out', 'A', 'packet-01.out.json'), JSON.stringify(out('A', ['X#1'], partialA ? items.slice(0, 2) : items)))
  }
  if (withB) {
    fs.mkdirSync(path.join(dir, 'out', 'B'), { recursive: true })
    const b = out('B', ['X#1', 'X#3'])
    if (brokenB) b.items[0].checks.evidence = 'maybe'
    fs.writeFileSync(path.join(dir, 'out', 'B', 'packet-01.out.json'), JSON.stringify(b))
  }
  return dir
}
const written = (dir) => ['tally.json', 'disagreements.json', 'minor-unconfirmed.json', 'confirmed.json'].filter((f) => fs.existsSync(path.join(dir, f)))

test('--check-only: 일치도 · 결함 비율을 출력하지 않고 파일을 쓰지 않는다', () => {
  const dir = fixture()
  const r = run('--dir', dir, '--check-only')
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /형식 문제 없음/)
  assert.doesNotMatch(r.stdout, /일치|kappa|갈림|전수 검색/)
  assert.deepEqual(written(dir), [])
})

test('--check-only: 형식 문제는 exit 1 로 알린다', () => {
  const dir = fixture({ brokenB: true })
  const r = run('--dir', dir, '--check-only')
  assert.equal(r.status, 1)
  assert.match(r.stdout, /checks\.evidence 값 없음/)
  assert.deepEqual(written(dir), [])
})

test('--check-only --reviewer A: 다른 검수자 폴더의 결함을 보지 않는다 · 남은 문항은 실패가 아니다', () => {
  const dir = fixture({ brokenB: true, partialA: true })
  const r = run('--dir', dir, '--check-only', '--reviewer', 'A')
  assert.equal(r.status, 0, r.stdout)
  assert.match(r.stdout, /A 2문항/)
  assert.doesNotMatch(r.stdout, /B \d+문항/)
  assert.match(r.stdout, /A: 아직 2문항 남음/)
})

test('--help 는 사용법만 내고 아무것도 읽지 않는다', () => {
  const r = run('--help', '--dir', path.join(os.tmpdir(), 'a2-tally-없는-폴더'))
  assert.equal(r.status, 0)
  assert.match(r.stdout, /사용법/)
  assert.doesNotMatch(r.stdout, /칸별 일치|표본 [0-9]/) // 사용법 문구에는 「일치도」 낱말이 있다 — 집계 결과 줄만 본다
})

test('모르는 인자 · 짝 없는 --reviewer 는 exit 2 로 멈춘다(전체 집계로 넘어가지 않는다)', () => {
  const dir = fixture()
  for (const args of [['--dir', dir, '--check'], ['--dir', dir, '--reviewer', 'A'], ['--dir', dir, '--check-only', '--reviewer', 'D'], ['--dir']]) {
    const r = run(...args)
    assert.equal(r.status, 2, `${args.join(' ')} → ${r.status}`)
    assert.doesNotMatch(r.stdout, /일치/)
  }
  assert.deepEqual(written(dir), [])
})

test('옵션 없음: 결함 키 단위로 일치 · 갈림 · 확정을 낸다', () => {
  const dir = fixture()
  const r = run('--dir', dir)
  assert.equal(r.status, 0, r.stdout)
  assert.match(r.stdout, /결함 키 일치/)
  const t = JSON.parse(fs.readFileSync(path.join(dir, 'tally.json'), 'utf8'))
  assert.equal(t.key_agreement.both, 1) // X#1 E1 — 둘 다 major
  assert.equal(t.key_agreement.only_B, 1) // X#3 E1 — B 만 major
  assert.equal(t.disagreements_to_c, 1)
  assert.equal(t.confirmed_items.any.items, 1)
  assert.match(t.status, /제3 판정 대기/)
  const d = JSON.parse(fs.readFileSync(path.join(dir, 'disagreements.json'), 'utf8'))
  assert.deepEqual(d.map((x) => [x.pair_id, x.status]), [['X#3|E1', 'one_side_major']])
  assert.deepEqual(written(dir), ['tally.json', 'disagreements.json', 'minor-unconfirmed.json', 'confirmed.json'])
})

test('C 결정이 오면 확정 결함에 더해지고 상태가 최종이 된다 · 가중 비율은 층 가중치를 쓴다', () => {
  const dir = fixture()
  fs.mkdirSync(path.join(dir, 'out', 'C'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'out', 'C', 'decisions.json'), JSON.stringify({
    reviewer: { id: 'C', kind: 'ai', model: 'test', session: 's-C' },
    decisions: [{ pair_id: 'X#3|E1', item_id: 'X#3', analysis_version: 1, key: 'E1', defect: true, severity: 'major', reason: '근거 문장이 정답을 정하지 못한다는 B 의 지적이 맞다(합성)' }],
  }))
  const r = run('--dir', dir)
  assert.equal(r.status, 0, r.stdout)
  const t = JSON.parse(fs.readFileSync(path.join(dir, 'tally.json'), 'utf8'))
  assert.equal(t.status, '최종')
  assert.equal(t.rates.E1.items, 2)
  assert.equal(t.rates.E1.simple_rate, 0.5)
  // X#1(R-A 가중 10) + X#3(R-B 가중 20) ÷ (10 + 10 + 20 + 20)
  assert.equal(t.rates.E1.weighted_rate, 0.5)
})

test('칸 판정은 기준서 한 규칙으로 다시 계산한다 — minor 하나는 pass, 둘이면 fail', () => {
  // 실행 스크립트라 import 하면 집계가 돈다 — 규칙은 CLI 결과로 확인한다
  const dir = fixture({ withB: true })
  const aFile = path.join(dir, 'out', 'A', 'packet-01.out.json')
  const a = JSON.parse(fs.readFileSync(aFile, 'utf8'))
  a.items[1].checks.language = 'fail'
  a.items[1].overall = 'fail'
  a.items[1].defects = [{ code: 'L1', severity: 'minor', where: 'design_intent', problem: '설명 없는 전문 용어가 있다(합성)' }]
  a.items[3].checks.language = 'fail'
  a.items[3].overall = 'fail'
  a.items[3].defects = [
    { code: 'L1', severity: 'minor', where: 'design_intent', problem: '설명 없는 전문 용어가 있다(합성)' },
    { code: 'L2', severity: 'minor', where: 'answer_locus.reasoning', problem: '200자 넘는 문장이 있다(합성)' },
  ]
  fs.writeFileSync(aFile, JSON.stringify(a))
  const r = run('--dir', dir)
  assert.equal(r.status, 0, r.stdout)
  const t = JSON.parse(fs.readFileSync(path.join(dir, 'tally.json'), 'utf8'))
  assert.equal(t.column_agreement.fail_by_column_as_written.A.language, 2)
  assert.equal(t.column_agreement.fail_by_column_unified.A.language, 1) // minor 하나인 X#2 는 pass
})
