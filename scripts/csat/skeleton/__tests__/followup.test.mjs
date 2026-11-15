// scripts/csat/skeleton/__tests__/followup.test.mjs
// 오답 후속 확인(P) · 설계형 문항(D) 근거 · 오답 확인 문항 선정 규칙.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { designedEvidence, designedItemsNeeded, DIRECT_Z_STRICT, evidenceStrength, followupEvidence, judgeCauses, SCREEN_VERDICTS } from '../cause-model.mjs'
import { selectFollowups } from '../followup-select.mjs'

const ok = { vocab: { ok: true }, sentence: { ok: true }, locus: { ok: true } }
const rec = (minis, extra = {}) => ({ confidence: 'half', minis: { ...ok, ...minis }, ...extra })

test('미니 문항 — 틀린 종류가 원인을 가리키고, 찍음 · 건너뜀은 근거에서 빠진다', () => {
  const records = [rec({ sentence: { ok: false } }), rec({ sentence: { ok: false } }), rec({ sentence: { ok: false } }), rec({ sentence: { ok: false } }), rec({}), { confidence: 'guess', minis: { ...ok, sentence: { ok: false } } }, { skipped: true }]
  const { evidence, used, guessed, skipped } = followupEvidence(records)
  assert.deepEqual([used, guessed, skipped], [5, 1, 1])
  const v = Object.fromEntries(judgeCauses(evidence, ['P1', 'K1', 'J1', 'J2', 'D2']).map((o) => [o.cause, o.verdict]))
  assert.equal(v.P1, 'likely', '5번 중 4번 문장 미니 문항을 틀림(꼬리 확률 0.002) → 강한 근거 1건')
  assert.equal(judgeCauses(followupEvidence(records.slice(1)).evidence, ['P1'])[0].verdict, 'possible', '4번 중 3번(0.012)은 중간 — 문턱이 0.01 · 0.05 다')
  assert.equal(v.K1, 'not_indicated'); assert.equal(v.J1, 'not_indicated')
  assert.equal(v.J2, 'undetermined', '대조 문항을 묻지 않았다'); assert.equal(v.D2, 'undetermined', '힌트를 쓰지 않았다')
})

test('미니 + 힌트가 같은 원인을 가리키면 확인됨 · 깊이/문법 표시는 다른 원인으로', () => {
  const records = [
    rec({ vocab: { ok: false } }, { hint: { solvedAt: 3 } }), rec({ vocab: { ok: false } }, { hint: { solvedAt: 3 } }),
    rec({ vocab: { ok: false } }, { hint: { solvedAt: 3 } }), rec({ vocab: { ok: false, deep: true } }), rec({ sentence: { ok: false, grammar: true } }),
  ]
  const { evidence } = followupEvidence(records)
  const out = Object.fromEntries(judgeCauses(evidence, ['K1', 'K2', 'K3', 'X3']).map((o) => [o.cause, o]))
  assert.equal(out.K1.verdict, 'confirmed', '낱말 미니 3/4(중간) + 낱말 힌트에서 3/3(강함)')
  assert.equal(out.K2.verdict, 'undetermined', '깊이 낱말은 한 번뿐 — 표본 부족')
  assert.equal(out.K3.verdict, 'undetermined')
  assert.equal(out.X3.verdict, 'not_indicated', '힌트 없이 다시 풀어 맞힌 적 없음')
})

test('대조 문항은 틀린 방식으로 범위 · 극성(J3)과 재진술/상식(J2 · J4)을 가른다 · 5단계 힌트는 관계 종류로', () => {
  const c = (mode) => rec({ contrast: { ok: false, mode } })
  const { evidence } = followupEvidence([c('UNSUPPORTED'), c('UNSUPPORTED'), c('UNSUPPORTED'), c('OVER'), c('PARTIAL'), rec({ contrast: { ok: true } }), rec({}, { hint: { solvedAt: 5, relation: 'main' } })])
  const by = Object.fromEntries(evidence.map((e) => [`${e.cause}|${e.kind}`, e]))
  assert.deepEqual([by['J4|p_mini'].k, by['J4|p_mini'].n], [3, 6]); assert.deepEqual([by['J2|p_mini'].k, by['J2|p_mini'].n], [3, 6], '지문에 없는 내용 — 재진술과 상식 둘 다에 오른다')
  assert.equal(by['J3|p_mini'].k, 1, '부분 사실(PARTIAL)은 대조 근거로 세지 않는다')
  assert.equal(by['D3|p_hint'].k, 1); assert.equal(by['D2|p_hint'], undefined)
  assert.equal(judgeCauses(evidence, ['J4'])[0].verdict, 'likely')
})

test('시간 배분 — 뒤쪽 오답의 찍음이 앞쪽보다 많을 때만', () => {
  const mk = (late, confidence) => ({ late, confidence, minis: ok })
  const { evidence } = followupEvidence([...Array(6).fill(mk(true, 'guess')), mk(true, 'half'), ...Array(6).fill(mk(false, 'half'))])
  assert.equal(judgeCauses(evidence, ['X2'])[0].verdict, 'likely')
  const even = followupEvidence([...Array(3).fill(mk(true, 'guess')), ...Array(3).fill(mk(true, 'half')), ...Array(3).fill(mk(false, 'guess')), ...Array(3).fill(mk(false, 'half'))])
  assert.equal(judgeCauses(even.evidence, ['X2'])[0].verdict, 'not_indicated', '앞에서도 똑같이 찍으면 시간 문제가 아니다')
})

test('설계형 문항 — 틀린 문항에서 그 원인의 선지를 고른 비율을 1/3 과 견준다', () => {
  const r = (chosen, roles = ['K2', 'P1', 'J4']) => ({ roles, chosen })
  const ev = designedEvidence([r('P1'), r('P1'), r('P1'), r('P1'), r('P1'), r('P1'), r('K2'), r('answer'), r('answer')])
  const v = Object.fromEntries(judgeCauses(ev, ['P1', 'K2', 'J4', 'D2']).map((o) => [o.cause, o.verdict]))
  assert.equal(v.P1, 'likely'); assert.equal(v.K2, 'not_indicated'); assert.equal(v.D2, 'undetermined')
  assert.equal(judgeCauses(designedEvidence([r('P1'), r('P1'), r('P1'), r('P1'), r('P1'), r('P1'), r('K2')], { downgrade: true }), ['P1'])[0].verdict, 'possible', '선지-원인 일치도가 미달이면 한 단계 낮춘다')
  assert.ok(designedItemsNeeded(0.75, 0.4) > designedItemsNeeded(0.75, 0.6), '덜 틀리는 학습자일수록 문항이 더 필요하다')
})

test('보조 근거(auxiliary)는 판정에 들어가지 않는다 — 기출 오답의 틀린 방식', () => {
  const v = judgeCauses([{ cause: 'J3', kind: 'mode', k: 9, n: 10, p0: 0.2, auxiliary: true }], ['J3'])[0]
  assert.equal(v.verdict, 'undetermined'); assert.equal(v.evidence.length, 0)
})

test('오답 확인 문항 선정 — 5~8개 · 필요 칸 우선 · 과제당 2개 · 찍음 제외', () => {
  const all = ['vocab', 'sentence', 'locus', 'contrast']
  const w = (no, task, level, extra = {}) => ({ item_id: `X#${no}`, no, task, cell: `${task}-D${level}`, wrongRate: [0.1, 0.25, 0.45, 0.65][level - 1], chosenIsTopWrong: true, minis: all, ...extra })
  const wrong = [w(21, 'R4', 4), w(22, 'R3', 1), w(24, 'R3', 2), w(29, 'S2', 3, { minis: [] }), w(31, 'R4', 3), w(32, 'R4', 3), w(33, 'R4', 4), w(34, 'R4', 4), w(36, 'R2', 3), w(37, 'R2', 3), w(38, 'R2', 4), w(40, 'R3', 2, { chosenIsTopWrong: false }), w(41, 'R3', 3, { confidence: 'guess' }), w(26, 'E2', 1)]
  const picked = selectFollowups(wrong, { needCells: ['R4-D3', 'R2-D3'], stableCells: ['R3-D1', 'R3-D2', 'E2-D1'] })
  assert.ok(picked.length >= 5 && picked.length <= 8)
  const ids = picked.map((p) => p.no)
  assert.ok([31, 32, 36, 37].every((n) => ids.includes(n)), '필요 칸의 오답이 먼저')
  assert.ok(!ids.includes(29) && !ids.includes(41), '미니 문항을 못 만드는 문항 · 찍은 문항은 제외')
  assert.ok(picked.filter((p) => p.task === 'R4').length <= 2, '같은 과제는 2개까지')
  assert.ok(!ids.includes(33) && !ids.includes(34), '누구나 틀리는 문항은 뒤로')
  assert.deepEqual(ids, [...ids].sort((a, b) => a - b))
  // 오답이 적으면 있는 만큼
  assert.equal(selectFollowups([w(31, 'R4', 3), w(32, 'R4', 3), w(33, 'R4', 3)], {}).length, 3)
})

test('지칭 · 발문 미니 문항 → 지시 추적 · 발문 요구 확인 / 화면 기준은 가능성 높음 이상', () => {
  const r = (refOk, stemOk) => ({ confidence: 'half', minis: { ...ok, ref: { ok: refOk }, ...(stemOk === undefined ? {} : { stem: { ok: stemOk } }) } })
  const { evidence } = followupEvidence([r(false, false), r(false), r(false), r(false), r(true)])
  const out = Object.fromEntries(judgeCauses(evidence, ['D1', 'X1']).map((o) => [o.cause, o.verdict]))
  assert.equal(out.D1, 'likely', '지칭 미니 5번 중 4번 틀림')
  assert.equal(out.X1, 'undetermined', '발문 미니는 만들 수 있는 문항이 한 번뿐 — 표본 부족')
  assert.ok(SCREEN_VERDICTS.includes(out.D1) && !SCREEN_VERDICTS.includes('possible'))
})

test('직접 진단 — 다른 근거와 함께 볼 때는 엄격한 문턱을 줄 수 있다', () => {
  assert.equal(evidenceStrength({ cause: 'K1', kind: 'direct', z: -1.8 }).strength, 'strong')
  assert.equal(evidenceStrength({ cause: 'K1', kind: 'direct', z: -1.8, zCut: DIRECT_Z_STRICT }).strength, 'moderate')
  assert.equal(evidenceStrength({ cause: 'K1', kind: 'direct', z: -2.5, zCut: DIRECT_Z_STRICT }).strength, 'strong')
})
