// scripts/compose/__tests__/original-gates-core.test.mjs — 교재 원작 게이트 O1~O6 순수 부분
import assert from 'node:assert/strict'
import test from 'node:test'

import {
  ORIGINAL_INVARIANTS, ORIGINAL_LICENSE, checkO4, checkO5, indexReviews, isTextbookOriginal, makeReviewChunks,
  parseIds, passesCritical, planOriginalGates, sha256, toRows,
} from '../original-gates-core.mjs'

const content = 'A cat sat on the mat.'
const H = sha256(content)
const art = (over = {}) => ({
  id: 'a1', source: 'original', license: ORIGINAL_LICENSE, content, content_hash: H,
  compose_batch_id: 'b1', adapted_from_id: null, age_band: 'all', readable_from_v: 3,
  composed_spec: { written_by: 'claude_code_drain', track: 'csat_korean', target_v_level: 2 },
  ...over,
})
const shelfPass = { verdict: 'PASS', detail: '겹침 없음' }
const reviews = (rs) => indexReviews([{ name: 'r.json', doc: { reviewer: 'agent-x', model: 'm', reviews: rs } }]).map
const rv = (gate, verdict, over = {}) => ({ article_id: 'a1', content_hash: H, gate, verdict, reason: 'ok', ...over })
const verdicts = (p) => Object.fromEntries(p.results.map((r) => [r.invariant.slice(0, 2), r.verdict]))

test('검수 파일이 없으면 O2·O6 은 FAIL(미실행) — 나머지는 계산', () => {
  const p = planOriginalGates({ article: art(), shelfResult: shelfPass, shelfSize: 10, reviewMap: new Map() })
  assert.deepEqual(verdicts(p), { O1: 'PASS', O2: 'FAIL', O3: 'PASS', O4: 'PASS', O5: 'PASS', O6: 'FAIL' })
  assert.match(p.results[1].detail, /^미실행/)
  assert.equal(passesCritical(p.results), false)
  assert.deepEqual(p.results.map((r) => r.invariant), ORIGINAL_INVARIANTS)
})

test('검수 PASS·O2 NA 면 통과', () => {
  const p = planOriginalGates({ article: art(), shelfResult: shelfPass, shelfSize: 10, reviewMap: reviews([rv('O2', 'NA', { reason: '이야기글 — 검증할 사실 주장 없음' }), rv('O6', 'PASS')]) })
  assert.equal(verdicts(p).O2, 'NA')
  assert.match(p.results[1].detail, /^해당 없음 — 이야기글/)
  assert.equal(passesCritical(p.results), true)
})

test('다른 해시의 검수는 낡은 검수 → FAIL(미실행)', () => {
  const p = planOriginalGates({ article: art(), shelfResult: shelfPass, shelfSize: 1, reviewMap: reviews([rv('O2', 'PASS', { content_hash: 'f'.repeat(64) }), rv('O6', 'PASS')]) })
  assert.equal(verdicts(p).O2, 'FAIL')
  assert.match(p.results[1].detail, /다른 본문 해시/)
})

test('검수 하나라도 FAIL 이면 FAIL', () => {
  const p = planOriginalGates({ article: art(), shelfResult: shelfPass, shelfSize: 1, reviewMap: reviews([rv('O2', 'PASS'), rv('O6', 'PASS'), rv('O6', 'FAIL', { reason: '시제 오류' })]) })
  assert.equal(verdicts(p).O6, 'FAIL')
})

test('형식 오류 검수는 버린다 — O6 NA · reason 없음 · 해시 형식', () => {
  const { map, errors } = indexReviews([{ name: 'r.json', doc: { reviewer: 'x', model: 'm', reviews: [rv('O6', 'NA'), rv('O2', 'PASS', { reason: '' }), rv('O2', 'PASS', { content_hash: 'abc' })] } }])
  assert.equal(map.size, 0)
  assert.equal(errors.length, 3)
  assert.equal(indexReviews([{ name: 'n.json', doc: { reviews: [] } }]).errors.length, 1)
})

test('O3: 대조군 0 또는 결과 없음은 미실행, FAIL 은 그대로', () => {
  assert.equal(verdicts(planOriginalGates({ article: art(), shelfResult: shelfPass, shelfSize: 0 })).O3, 'FAIL')
  assert.equal(verdicts(planOriginalGates({ article: art(), shelfResult: null, shelfSize: 5 })).O3, 'FAIL')
  assert.equal(verdicts(planOriginalGates({ article: art(), shelfResult: { verdict: 'WARN', detail: 'w' }, shelfSize: 5 })).O3, 'WARN')
})

test('O1: 라이선스·생성 경로·배치가 빠지면 FAIL', () => {
  assert.equal(verdicts(planOriginalGates({ article: art({ license: 'CC-BY' }), shelfResult: shelfPass, shelfSize: 1 })).O1, 'FAIL')
  assert.equal(verdicts(planOriginalGates({ article: art({ compose_batch_id: null }), shelfResult: shelfPass, shelfSize: 1 })).O1, 'FAIL')
})

test('O4: 없음은 미실행 · 트랙 허용 밖 FAIL', () => {
  assert.match(checkO4(art({ age_band: null })).detail, /^미실행/)
  assert.equal(checkO4(art({ age_band: 'adult' })).verdict, 'FAIL')
  const lr = { written_by: 'claude_code_drain', track: 'low_rung_reading', target_v_level: 0 }
  assert.equal(checkO4(art({ composed_spec: lr, age_band: 'teen' })).verdict, 'FAIL')
  assert.equal(checkO4(art({ composed_spec: lr, age_band: 'kids' })).verdict, 'PASS')
})

test('O5: DB 칸 − 목표 ≤ 1', () => {
  assert.equal(checkO5(art({ readable_from_v: 3 })).verdict, 'PASS')
  assert.equal(checkO5(art({ readable_from_v: 4 })).verdict, 'FAIL')
  assert.equal(checkO5(art({ readable_from_v: 1 })).verdict, 'PASS')
  assert.match(checkO5(art({ readable_from_v: null })).detail, /^미실행/)
  assert.match(checkO5(art({ composed_spec: { written_by: 'claude_code_drain' } })).detail, /^미실행/)
})

test('O5: 서가 칸(retargeted_v_level) = 잰 칸이면 PASS, 목표와의 차이는 detail', () => {
  const ok = checkO5(art({ readable_from_v: 5, retargeted_v_level: 5 }))
  assert.equal(ok.verdict, 'PASS')
  assert.match(ok.detail, /목표 V2 와 차이 \+3/)
  assert.equal(checkO5(art({ readable_from_v: 5, retargeted_v_level: 4 })).verdict, 'FAIL')
  // 다시 정하지 않고 목표 칸으로 내려 하면(차이 ≥ 2) FAIL
  assert.match(checkO5(art({ readable_from_v: 5 })).detail, /목표 칸 V2 로 내려 함/)
  assert.equal(checkO5(art({ readable_from_v: 5, retargeted_v_level: null })).verdict, 'FAIL')
})

test('해시: 저장값이 본문 sha256 과 다르거나 비면 멈춘다', () => {
  assert.equal(planOriginalGates({ article: art({ content_hash: 'x'.repeat(64) }) }).ok, false)
  assert.equal(planOriginalGates({ article: art({ content_hash: null }) }).ok, false)
})

test('교재 원작 분류 — 소스·사실 원장·다른 생성 경로·적응 글은 제외', () => {
  assert.equal(isTextbookOriginal(art()), true)
  assert.equal(isTextbookOriginal(art(), { hasSources: true }), false)
  assert.equal(isTextbookOriginal(art(), { hasFacts: true }), false)
  assert.equal(isTextbookOriginal(art({ composed_spec: { written_by: 'claude_code_seed_rewrite' } })), false)
  assert.equal(isTextbookOriginal(art({ adapted_from_id: 'x' })), false)
})

test('행은 트리거 비교값(content_hash)을 단다', () => {
  const rows = toRows('a1', 'h', [{ invariant: 'O1 저작·라이선스', severity: 'critical', verdict: 'PASS', detail: 'd' }])
  assert.deepEqual(rows[0], { article_id: 'a1', invariant: 'O1 저작·라이선스', severity: 'critical', verdict: 'PASS', detail: 'd', content_hash: 'h' })
})

test('검수 청크: 고르게 나누고 id·해시·본문을 싣는다', () => {
  const arts = Array.from({ length: 13 }, (_, i) => art({ id: 'a' + i }))
  const c = makeReviewChunks(arts, 6)
  assert.equal(c.flat().length, 13)
  assert.ok(c.length <= 6)
  assert.deepEqual(Object.keys(c[0][0]).sort(), ['age_band', 'article_id', 'body', 'content_hash', 'target_v_level', 'title', 'track'])
})

test('parseIds: --ids 와 --from-plan', () => {
  assert.deepEqual(parseIds(['--ids', 'a, b'], null), ['a', 'b'])
  assert.deepEqual(parseIds(['--from-plan', 'p'], () => ({ items: [{ id: 'x' }, { id: 'y' }] })), ['x', 'y'])
  assert.deepEqual(parseIds([], null), [])
})
