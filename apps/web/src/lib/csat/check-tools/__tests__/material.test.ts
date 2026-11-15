// apps/web/src/lib/csat/check-tools/__tests__/material.test.ts
//
// 「짧은 확인」 재료 — 정답이 화면 투영 · 채점 결과로 나가지 않는다 · 닫힌 재료는 열리지 않는다 · 채점은 서버가 가진 정답으로만.
import { describe, expect, it } from 'vitest'

import type { ProbeRow } from '../../cause-probe/availability'
import { gradeSentence, gradeSpeed, gradeVocab, openMaterials, projectCheckSet, type MaterialRow } from '../material'
import { gradeCheck, listCheckSets, loadCheckSet } from '../server'

const REVIEW = { method: 'per_item_3', reviewer: 'ai', pass: true, votes: 3 }
const STRATA = ['c1k', 'b2k', 'b3k', 'b4k', 'b5k', 'b6_10k']
const vocab = (seq: number, stratum: string, over: Partial<MaterialRow> = {}): MaterialRow => ({
  material_id: `vc|${stratum}|w${seq}`, tool: 'vocab_check', set_id: 'vocab-set-1', material_rev: 'check-kice-20261115', seq, stratum, cell: null,
  content: { word: `word${seq}`, pos: 'noun', options: ['가', '나', '다', '라'] }, answer: { answer: 2 }, state: 'open', review: REVIEW, ...over,
})
const VOCAB = STRATA.flatMap((s, k) => [vocab(k * 2 + 1, s), vocab(k * 2 + 2, s)])
const speed = (seq: number, over: Partial<MaterialRow> = {}): MaterialRow => ({
  material_id: `rs|p${seq}`, tool: 'speed_check', set_id: 'speed-set-1', material_rev: 'check-kice-20261115', seq, stratum: null, cell: null,
  content: { passage_en: `Passage ${seq} about a clerk named Lena Hart.`, word_count: 160, statements: ['진술 1', '진술 2', '진술 3', '진술 4'] }, answer: { in_text: [true, false, true, false] }, state: 'open', review: REVIEW, ...over,
})
const sent = (seq: number, probeId: string): MaterialRow => ({
  material_id: `sb|sentence-R3-L2-1|${probeId}`, tool: 'sentence_check', set_id: 'sentence-R3-L2-1', material_rev: 'check-kice-20261115', seq, stratum: null, cell: 'R3-L2',
  content: { probe_id: probeId }, answer: null, state: 'open', review: REVIEW,
})
const probe = (itemId: string, over: Partial<ProbeRow> = {}): ProbeRow => ({
  probe_id: `${itemId}|sentence|-`, item_id: itemId, analysis_version: 4, probe_rev: 'probe-3', kind: 'sentence', state: 'open',
  content: { stem: '6번 문장의 뜻과 같은 것은?', options: ['풀이 1', '풀이 2', '풀이 3', '풀이 4'], target: { sentence: 6 } }, answer: 3, target_option: null,
  review: { method: 'per_item_3', reviewer: 'ai', pass: true, votes: 3 }, ...over,
})

describe('openMaterials', () => {
  it('열림 · 3명 모두 통과만 — 닫힌 행 · 2명 통과 행 · 다른 묶음은 빠지고 자리 순으로 온다', () => {
    const rows = [vocab(2, 'c1k'), vocab(1, 'c1k'), vocab(3, 'b2k', { state: 'closed' }), vocab(4, 'b2k', { review: { ...REVIEW, votes: 2 } }), vocab(5, 'b3k', { set_id: 'vocab-set-2' })]
    expect(openMaterials(rows, 'vocab_check', 'vocab-set-1').map((r) => r.seq)).toEqual([1, 2])
  })
})

describe('projectCheckSet — 정답 없는 투영', () => {
  it('어휘: 낱말 · 보기뿐 — 정답 번호 · 검수 기록 · 층이 없다', () => {
    const v = projectCheckSet(VOCAB, 'vocab_check', 'vocab-set-1')!
    expect(v).toMatchObject({ tool: 'vocab_check', setId: 'vocab-set-1', materialRev: 'check-kice-20261115' })
    expect(JSON.stringify(v)).not.toMatch(/"answer"|"review"|"votes"|"stratum"|"in_text"/)
    if (v.tool !== 'vocab_check') throw new Error('tool')
    expect(Object.keys(v.items[0]).sort()).toEqual(['options', 'ref', 'word'])
    expect(v.items).toHaveLength(12)
  })
  it('읽기 속도: 지문 · 낱말 수 · 진술 글뿐 — 어느 진술이 지문에 나온 것인지는 없다', () => {
    const v = projectCheckSet([speed(1), speed(2)], 'speed_check', 'speed-set-1')!
    expect(JSON.stringify(v)).not.toMatch(/"answer"|"in_text"|"review"|true|false/)
    if (v.tool !== 'speed_check') throw new Error('tool')
    expect(Object.keys(v.passages[0]).sort()).toEqual(['passage', 'ref', 'statements', 'words'])
  })
  it('문장: 문항 · 문장 번호 · 보기뿐 — 영어 문장 · 정답이 없고, 판본이 바뀐 문항 · 관문으로 닫힌 문장은 빠진다', () => {
    const mats = [sent(1, 'M2706#22|sentence|-'), sent(2, 'M2609#22|sentence|-'), sent(3, 'M2606#22|sentence|-'), sent(4, 'X#1|sentence|-')]
    const probes = [probe('M2706#22'), probe('M2609#22', { analysis_version: 3 }), probe('M2606#22', { state: 'closed' })]
    const cur = new Map([['M2706#22', 4], ['M2609#22', 4], ['M2606#22', 4]])
    const v = projectCheckSet(mats, 'sentence_check', 'sentence-R3-L2-1', probes, cur)!
    if (v.tool !== 'sentence_check') throw new Error('tool')
    expect(v.cell).toBe('R3-L2')
    expect(v.items).toEqual([{ ref: 'sb|sentence-R3-L2-1|M2706#22|sentence|-', itemId: 'M2706#22', sentence: 6, stem: '6번 문장의 뜻과 같은 것은?', options: ['풀이 1', '풀이 2', '풀이 3', '풀이 4'] }])
    expect(JSON.stringify(v)).not.toMatch(/"answer"|"review"|"analysis_version"/)
    expect(projectCheckSet(mats, 'sentence_check', 'sentence-R3-L2-1', [], cur)).toBeNull()
  })
  it('열린 재료가 없으면 null', () => {
    expect(projectCheckSet(VOCAB.map((r) => ({ ...r, state: 'closed' as const })), 'vocab_check', 'vocab-set-1')).toBeNull()
    expect(projectCheckSet(VOCAB, 'vocab_check', 'vocab-set-9')).toBeNull()
  })
})

describe('gradeVocab', () => {
  const all = (choice: (r: MaterialRow) => number) => VOCAB.map((r) => ({ ref: r.material_id, choice: choice(r) }))
  it('층별 정답 수로 사실과 구간을 낸다 — 결과에 정답 번호가 없다', () => {
    const g = gradeVocab(VOCAB, 'vocab-set-1', all((r) => (r.stratum === 'b6_10k' ? 0 : 2)))
    if (g.status !== 'ok' || g.tool !== 'vocab_check') throw new Error('status')
    expect(g.lines).toHaveLength(12)
    expect(g.lines.filter((l) => l.correct)).toHaveLength(10)
    expect(g.fact.status).toBe('ok')
    expect(g.fact.perStratum.find((s) => s.stratum === 'b6_10k')).toMatchObject({ asked: 2, known: 0 })
    expect(g.fact.low).toBeLessThan(g.fact.estimate)
    expect(Object.keys(g.lines[0]).sort()).toEqual(['choice', 'correct', 'ref'])
    expect(JSON.stringify(g)).not.toMatch(/"answer"/)
  })
  it('「모르겠어요」(0)는 틀림과 따로 센다 · 다 하지 않은 확인은 추정하지 않는다', () => {
    const dk = gradeVocab(VOCAB, 'vocab-set-1', all((r) => (r.stratum === 'b2k' ? 0 : 2)))
    const wrong = gradeVocab(VOCAB, 'vocab-set-1', all((r) => (r.stratum === 'b2k' ? 1 : 2)))
    if (dk.status !== 'ok' || wrong.status !== 'ok' || dk.tool !== 'vocab_check' || wrong.tool !== 'vocab_check') throw new Error('status')
    expect(dk.fact.perStratum.find((s) => s.stratum === 'b2k')?.known).toBe(0)
    expect(dk.fact.samplingHalfWidth).toBeLessThan(wrong.fact.samplingHalfWidth)
    const part = gradeVocab(VOCAB, 'vocab-set-1', all(() => 2).slice(0, 4))
    if (part.status !== 'ok' || part.tool !== 'vocab_check') throw new Error('status')
    expect(part.fact.status).toBe('insufficient')
  })
  it('재료에 없는 문항 · 같은 문항 두 번 · 범위 밖 보기는 받지 않는다 · 닫힌 묶음은 unavailable', () => {
    expect(gradeVocab(VOCAB, 'vocab-set-1', [{ ref: 'vc|c1k|nope', choice: 1 }]).status).toBe('invalid')
    expect(gradeVocab(VOCAB, 'vocab-set-1', [{ ref: VOCAB[0].material_id, choice: 1 }, { ref: VOCAB[0].material_id, choice: 2 }]).status).toBe('invalid')
    expect(gradeVocab(VOCAB, 'vocab-set-1', [{ ref: VOCAB[0].material_id, choice: 5 }]).status).toBe('invalid')
    expect(gradeVocab([], 'vocab-set-1', []).status).toBe('unavailable')
  })
})

describe('gradeSpeed', () => {
  it('진술을 모두 맞게 가린 지문만 속도에 쓴다 · 줄은 진술마다 하나', () => {
    const g = gradeSpeed([speed(1), speed(2)], 'speed-set-1', [
      { ref: 'rs|p1', seconds: 80, statements: [true, false, true, false] },
      { ref: 'rs|p2', seconds: 60, statements: [true, true, true, false] },
    ])
    if (g.status !== 'ok' || g.tool !== 'speed_check') throw new Error('status')
    expect(g.fact).toMatchObject({ wpm: 120, passagesUsed: 1, passagesTimed: 2 })
    expect(g.lines).toHaveLength(8)
    expect(g.lines[5]).toEqual({ ref: 'rs|p2#2', choice: 1, correct: false })
    expect(JSON.stringify(g)).not.toMatch(/"in_text"/)
  })
  it('답하지 않은 진술은 틀림 · 말이 안 되는 시간 · 진술 수가 다른 응답은 받지 않는다', () => {
    const g = gradeSpeed([speed(1)], 'speed-set-1', [{ ref: 'rs|p1', seconds: 80, statements: [true, false, null, false] }])
    if (g.status !== 'ok' || g.tool !== 'speed_check') throw new Error('status')
    expect(g.fact.wpm).toBeNull()
    expect(g.lines[2]).toEqual({ ref: 'rs|p1#3', choice: 0, correct: false })
    expect(gradeSpeed([speed(1)], 'speed-set-1', [{ ref: 'rs|p1', seconds: 0, statements: [true, false, true, false] }]).status).toBe('invalid')
    expect(gradeSpeed([speed(1)], 'speed-set-1', [{ ref: 'rs|p1', seconds: 80, statements: [true, false] }]).status).toBe('invalid')
  })
})

describe('gradeSentence', () => {
  it('정답은 미니 문항 행에서 읽는다 — n 문장 중 k 와 구간', () => {
    const mats = [sent(1, 'A#1|sentence|-'), sent(2, 'B#2|sentence|-')]
    const probes = [probe('A#1'), probe('B#2', { answer: 1 })]
    const cur = new Map([['A#1', 4], ['B#2', 4]])
    const g = gradeSentence(mats, 'sentence-R3-L2-1', probes, cur, [{ ref: mats[0].material_id, choice: 3 }, { ref: mats[1].material_id, choice: 2 }])
    if (g.status !== 'ok' || g.tool !== 'sentence_check') throw new Error('status')
    expect(g.fact).toMatchObject({ cell: 'R3-L2', asked: 2, correct: 1 })
    expect(g.lines.map((l) => l.correct)).toEqual([true, false])
    expect(gradeSentence(mats, 'sentence-R3-L2-1', probes, new Map(), []).status).toBe('unavailable')
  })
})

// ── 서버 함수 — 조회 실패를 「재료 없음」 으로 삼키지 않는다 · 밖으로 정답이 나가지 않는다 ──
// held = 보류 중인 시험 id(판정 RPC 가 돌려줄 것) · 'fail' 이면 판정 RPC 가 실패한다
function fakeDb(tables: Record<string, { data?: unknown[]; error?: { message: string } }>, held: string[] | 'fail' = []) {
  const calls: string[] = []
  const builder = (table: string) => {
    const b: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'in', 'order']) b[m] = () => b
    b.limit = async () => { calls.push(table); const t = tables[table] ?? { data: [] }; return t.error ? { data: null, error: t.error } : { data: t.data ?? [], error: null } }
    return b
  }
  const rpc = async (fn: string, args: { p_exams?: string[] }) => {
    calls.push(fn)
    if (held === 'fail') return { data: null, error: { message: 'gate down' } }
    return { data: (args.p_exams ?? []).filter((e) => held.includes(e)), error: null }
  }
  return { db: { from: (t: string) => builder(t), rpc } as never, calls }
}

describe('server', () => {
  it('loadCheckSet — 정답 없는 투영만 돌려준다', async () => {
    const { db } = fakeDb({ csat_check_material: { data: VOCAB } })
    const r = await loadCheckSet(db, 'vocab_check', 'vocab-set-1')
    expect(r.status).toBe('ok')
    expect(JSON.stringify(r)).not.toMatch(/"answer"|"review"/)
  })
  it('gradeCheck — 채점 결과에 정답 번호가 없다 · 문장은 미니 문항과 발행 판본을 함께 읽는다', async () => {
    const v = await gradeCheck(fakeDb({ csat_check_material: { data: VOCAB } }).db, { tool: 'vocab_check', setId: 'vocab-set-1', responses: VOCAB.map((r) => ({ ref: r.material_id, choice: 2 })) })
    expect(v).toMatchObject({ status: 'ok', value: { status: 'ok', tool: 'vocab_check' } })
    expect(JSON.stringify(v)).not.toMatch(/"answer"/)
    const mats = [sent(1, 'A#1|sentence|-')]
    const s = fakeDb({ csat_check_material: { data: mats }, csat_cause_probe: { data: [probe('A#1')] }, csat_item_analyses: { data: [{ item_id: 'A#1', version: 4 }, { item_id: 'A#1', version: 2 }] } })
    const g = await gradeCheck(s.db, { tool: 'sentence_check', setId: 'sentence-R3-L2-1', responses: [{ ref: mats[0].material_id, choice: 3 }] })
    expect(g).toMatchObject({ status: 'ok', value: { status: 'ok', fact: { asked: 1, correct: 1 } } })
    expect(s.calls).toEqual(['csat_check_material', 'csat_cause_probe', 'csat_ec_embargoed_exams', 'csat_item_analyses'])
  })
  it('보류 관문 — 보류 시험의 문항에서 나온 문장은 내지도 채점하지도 않는다 · 판정 실패면 error(닫힘)', async () => {
    const mats = [sent(1, 'A#1|sentence|-'), sent(2, 'B#2|sentence|-')]
    const tables = { csat_check_material: { data: mats }, csat_cause_probe: { data: [probe('A#1'), probe('B#2')] }, csat_item_analyses: { data: [{ item_id: 'A#1', version: 4 }, { item_id: 'B#2', version: 4 }] } }
    // 보류 없음 — 두 문장 모두
    const open = await loadCheckSet(fakeDb(tables).db, 'sentence_check', 'sentence-R3-L2-1')
    expect(open).toMatchObject({ status: 'ok', value: { items: [{ itemId: 'A#1' }, { itemId: 'B#2' }] } })
    // 시험 A 보류 — A 의 문장은 화면 투영에 없고, 그 문장에 대한 응답은 채점하지 않는다(invalid)
    const part = await loadCheckSet(fakeDb(tables, ['A']).db, 'sentence_check', 'sentence-R3-L2-1')
    expect(part.status === 'ok' && part.value?.tool === 'sentence_check' ? part.value.items.map((i) => i.itemId) : null).toEqual(['B#2'])
    expect(JSON.stringify(part)).not.toContain('A#1')
    const graded = await gradeCheck(fakeDb(tables, ['A']).db, { tool: 'sentence_check', setId: 'sentence-R3-L2-1', responses: [{ ref: mats[0].material_id, choice: 3 }] })
    expect(graded).toEqual({ status: 'ok', value: { status: 'invalid' } })
    // 묶음의 모든 문장이 보류 시험 것이면 재료 없음(분석 판본도 읽지 않는다)
    const all = fakeDb(tables, ['A', 'B'])
    expect(await loadCheckSet(all.db, 'sentence_check', 'sentence-R3-L2-1')).toEqual({ status: 'ok', value: null })
    expect(all.calls).not.toContain('csat_item_analyses')
    // 판정 실패 — 닫힌다
    expect((await loadCheckSet(fakeDb(tables, 'fail').db, 'sentence_check', 'sentence-R3-L2-1')).status).toBe('error')
    expect((await gradeCheck(fakeDb(tables, 'fail').db, { tool: 'sentence_check', setId: 'sentence-R3-L2-1', responses: [] })).status).toBe('error')
  })
  it('조회가 실패하면 error — 빈 묶음으로 삼키지 않는다', async () => {
    const bad = { error: { message: 'boom' } }
    expect((await loadCheckSet(fakeDb({ csat_check_material: bad }).db, 'vocab_check', 'vocab-set-1')).status).toBe('error')
    expect((await gradeCheck(fakeDb({ csat_check_material: bad }).db, { tool: 'speed_check', setId: 'speed-set-1', responses: [] })).status).toBe('error')
    expect((await gradeCheck(fakeDb({ csat_check_material: { data: [sent(1, 'A#1|sentence|-')] }, csat_cause_probe: bad }).db, { tool: 'sentence_check', setId: 'sentence-R3-L2-1', responses: [] })).status).toBe('error')
    expect((await listCheckSets(fakeDb({ csat_check_material: bad }).db, 'vocab_check')).status).toBe('error')
  })
  it('listCheckSets — 기준별 묶음: 그 기준용 묶음이 있으면 그것만 · 없으면 공통 묶음만 · 기본(평가원)에는 다른 기준용이 섞이지 않는다', async () => {
    const rows = [speed(1), speed(2, { set_id: 'speed-set-g1-1', material_id: 'rs|g1a' }), speed(3, { set_id: 'speed-set-g1-2', material_id: 'rs|g1b' })]
    const ids = async (basis?: 'kice' | 'hakpyeong_g1' | 'hakpyeong_g2') => {
      const r = await listCheckSets(fakeDb({ csat_check_material: { data: rows } }).db, 'speed_check', basis)
      return r.status === 'ok' ? r.value.map((x) => x.setId) : null
    }
    expect(await ids()).toEqual(['speed-set-1'])
    expect(await ids('hakpyeong_g1')).toEqual(['speed-set-g1-1', 'speed-set-g1-2'])
    expect(await ids('hakpyeong_g2')).toEqual(['speed-set-1'])
  })
  it('listCheckSets — 열린 묶음과 문항 수', async () => {
    const r = await listCheckSets(fakeDb({ csat_check_material: { data: [...VOCAB, vocab(1, 'c1k', { set_id: 'vocab-set-2', material_id: 'vc|c1k|z' })] } }).db, 'vocab_check')
    expect(r).toEqual({ status: 'ok', value: [{ setId: 'vocab-set-1', materialRev: 'check-kice-20261115', cell: null, count: 12 }, { setId: 'vocab-set-2', materialRev: 'check-kice-20261115', cell: null, count: 1 }] })
  })
})
