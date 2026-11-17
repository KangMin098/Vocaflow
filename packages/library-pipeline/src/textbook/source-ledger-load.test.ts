// packages/library-pipeline/src/textbook/source-ledger-load.test.ts
import { describe, expect, it } from 'vitest'

import { batchBundles, checkLedgerRow, checkSpanRow, ledgerIdentity, parseNdjson, planLoad, readManifest, tally, type ExistingLedger, type LoadBundle, type Row } from './source-ledger-load'

const sha = (c: string) => c.repeat(64)
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

const ledgerRow = (n: number, over: Row = {}): Row => ({
  id: uuid(1000 + n),
  article_id: uuid(n),
  rubric_version: '1.1',
  decision: 'use',
  exclude_reason: null,
  source_note: '자체 작성',
  sent_mode: 'full',
  model: null,
  run_id: 'run-1',
  chunk_id: 'chunk-0001',
  content_sha256: sha('a'),
  sent_content_sha256: sha('b'),
  result_sha256: sha('c'),
  near_content_fingerprint: { method: 'm', signature: [1, 2] },
  representative_article_id: null,
  judged_at: '2026-11-17T03:00:00.000Z',
  ...over,
})

const spanRow = (n: number, index: number, over: Row = {}): Row => ({
  id: uuid(5000 + n * 10 + index),
  ledger_id: uuid(1000 + n),
  span_index: index,
  para_from: 1,
  para_to: 2,
  passage: true,
  sentence_from: 'p1.s1',
  sentence_to: 'p2.s3',
  sentence_ids: ['p1.s1', 'p1.s2', 'p2.s1', 'p2.s3'],
  genre: 'expository',
  domain: 'science_nature',
  topic_ko: '주제',
  keywords_en: ['a', 'b', 'c'],
  structure: 'claim_support',
  level: 'H2',
  level_parts: { vocab: 'H2' },
  item_types: { topic: 'good' },
  textbook_use: ['reading'],
  self_contained: 'yes',
  edit_need: 'none',
  flags: [],
  factual_check: [],
  quality: 4,
  confidence: 'high',
  memo_ko: '메모',
  thesis_en: null,
  thesis_ko: null,
  adapt_notes_ko: null,
  deep: null,
  word_count: 120,
  sentence_count: 6,
  mean_sentence_words: 20,
  mean_v: 3.1,
  p75_v: 4,
  v6_plus_share: 0.05,
  benchmark_position: { band: 'H2' },
  span_content_sha256: sha('d'),
  minhash: Array.from({ length: 128 }, (_, i) => i),
  computed: { words: 120 },
  ...over,
})

const known = (...ns: number[]) => new Set(ns.map(uuid))
const newId = () => uuid(999999)

describe('checkLedgerRow — 표의 CHECK 와 같은 규칙', () => {
  it('바른 행은 통과', () => expect(checkLedgerRow(ledgerRow(1))).toEqual([]))
  it('exclude 는 이유가 있어야 하고, 그 밖은 이유가 없어야 한다', () => {
    expect(checkLedgerRow(ledgerRow(1, { decision: 'exclude' }))).toContain('exclude 일 때만 exclude_reason 이 있어야 한다')
    expect(checkLedgerRow(ledgerRow(1, { decision: 'exclude', exclude_reason: 'too_hard' }))).toEqual([])
    expect(checkLedgerRow(ledgerRow(1, { exclude_reason: 'dated' }))).toContain('exclude 일 때만 exclude_reason 이 있어야 한다')
  })
  it('허용 값 · 해시 꼴 · 빈 출처 · 모르는 열을 거부', () => {
    expect(checkLedgerRow(ledgerRow(1, { decision: 'keep' }))).toContain('decision 이 허용 값이 아니다')
    expect(checkLedgerRow(ledgerRow(1, { content_sha256: 'ABC' }))).toContain('content_sha256 가 sha256 꼴이 아니다')
    expect(checkLedgerRow(ledgerRow(1, { source_note: '  ' }))).toContain('source_note 가 비었다')
    expect(checkLedgerRow(ledgerRow(1, { rubric_version: '1.1-sub' }))).toEqual([])
    expect(checkLedgerRow(ledgerRow(1, { rubric_version: '1.1-subx' }))).toContain('rubric_version 꼴이 아니다')
    expect(checkLedgerRow(ledgerRow(1, { rubric_version: 'v1' }))).toContain('rubric_version 꼴이 아니다')
    expect(checkLedgerRow(ledgerRow(1, { extra: 1 }))).toContain('모르는 열 extra')
  })
})

describe('checkSpanRow — 표의 CHECK 와 같은 규칙', () => {
  it('바른 행은 통과(글을 가리키는 열은 허용)', () => {
    expect(checkSpanRow(spanRow(1, 0))).toEqual([])
    expect(checkSpanRow(spanRow(1, 0, { article_id: uuid(1) }))).toEqual([])
  })
  it('지문은 80낱말 · 4문장 이상', () => {
    expect(checkSpanRow(spanRow(1, 0, { word_count: 79 }))).toContain('지문인데 80낱말 · 4문장에 못 미친다')
    expect(checkSpanRow(spanRow(1, 0, { sentence_count: 3 }))).toContain('지문인데 80낱말 · 4문장에 못 미친다')
  })
  it('지문이 아니면 쓰임은 syntax · vocab 뿐', () => {
    expect(checkSpanRow(spanRow(1, 0, { passage: false, word_count: 20, sentence_count: 1 }))).toContain('지문이 아닌데 textbook_use 에 syntax · vocab 밖의 값이 있다')
    expect(checkSpanRow(spanRow(1, 0, { passage: false, word_count: 20, sentence_count: 1, textbook_use: ['syntax'] }))).toEqual([])
  })
  it('adapt 는 논지 · 고칠 점이 있고 deep 이 없어야 한다', () => {
    expect(checkSpanRow(spanRow(1, 0, { edit_need: 'adapt' }))).toContain('adapt 인데 논지 · 고칠 점이 비었거나 deep 이 있다')
    const ok = { edit_need: 'adapt', thesis_en: 'T', thesis_ko: '논지', adapt_notes_ko: '고칠 점' }
    expect(checkSpanRow(spanRow(1, 0, ok))).toEqual([])
    expect(checkSpanRow(spanRow(1, 0, { ...ok, deep: { x: 1 } }))).toContain('adapt 인데 논지 · 고칠 점이 비었거나 deep 이 있다')
  })
  it('minhash 128개 · 낱말 3~6개 · 문장 번호 꼴 · 모르는 열', () => {
    expect(checkSpanRow(spanRow(1, 0, { minhash: [1, 2] }))).toContain('minhash 가 정수 128개가 아니다')
    expect(checkSpanRow(spanRow(1, 0, { minhash: Array.from({ length: 128 }, () => 2 ** 60) }))).toContain('minhash 가 정수 128개가 아니다')
    expect(checkSpanRow(spanRow(1, 0, { minhash: Array.from({ length: 128 }, () => '1152921504606846976') }))).toEqual([])
    expect(checkSpanRow(spanRow(1, 0, { keywords_en: ['a', 'b'] }))).toContain('keywords_en 이 3~6개가 아니다')
    expect(checkSpanRow(spanRow(1, 0, { sentence_from: 'p0.s1' }))).toContain('sentence_from 꼴이 아니다')
    expect(checkSpanRow(spanRow(1, 0, { v6_plus_share: 1.2 }))).toContain('v6_plus_share 가 0~1 이 아니다')
    expect(checkSpanRow(spanRow(1, 0, { nope: true }))).toContain('모르는 열 nope')
  })
})

describe('parseNdjson', () => {
  it('빈 줄은 넘기고 깨진 줄 · 객체 아닌 줄은 줄 번호와 함께 돌려준다', () => {
    const r = parseNdjson('{"a":1}\r\n\n{broken\n[1]\n{"b":2}\n')
    expect(r.rows).toEqual([{ a: 1 }, { b: 2 }])
    expect(r.broken).toEqual([{ line: 3, reason: 'JSON 이 깨졌다' }, { line: 4, reason: '객체가 아니다' }])
  })
})

describe('readManifest — 모양을 추측해서 진행하지 않는다', () => {
  const f = (c: string, rows: number) => ({ sha256: sha(c), rows })
  it('files 가 이름표 객체', () => {
    expect(readManifest({ files: { 'ledger.ndjson': f('a', 3), 'span.ndjson': { sha256: sha('b'), row_count: 7 } } })).toEqual({ ok: true, ledger: f('a', 3), span: f('b', 7) })
  })
  it('files 가 배열(경로로 적혀도 된다)', () => {
    expect(readManifest({ files: [{ path: 'out/ledger/original/ledger.ndjson', sha256: sha('A'), lines: 3 }, { name: 'span.ndjson', sha: sha('b'), count: 7 }] })).toEqual({ ok: true, ledger: f('a', 3), span: f('b', 7) })
  })
  it('ledger · span 이 맨 위에', () => {
    expect(readManifest({ ledger: f('a', 3), span: f('b', 7) })).toEqual({ ok: true, ledger: f('a', 3), span: f('b', 7) })
  })
  it('찾지 못하면 이유를 돌려준다', () => {
    expect(readManifest({ files: { 'ledger.ndjson': f('a', 3) } })).toEqual({ ok: false, reason: 'MANIFEST 에서 span.ndjson 의 sha256 · 행 수를 찾지 못했다' })
    expect(readManifest({ ledger: { sha256: 'short', rows: 3 }, span: f('b', 7) }).ok).toBe(false)
    expect(readManifest(null).ok).toBe(false)
  })
})

describe('planLoad — 건너뛰기 · 묶음 · 거부', () => {
  const base = { knownArticles: known(1, 2, 3), existing: [] as ExistingLedger[], newId }

  it('새 글은 구간과 함께 한 묶음으로 — 구간은 차례대로 · 글 행의 id 에 걸린다', () => {
    const plan = planLoad({ ...base, ledger: [ledgerRow(1), ledgerRow(2)], spans: [spanRow(1, 1), spanRow(1, 0), spanRow(2, 0)] })
    expect(plan.rejected).toEqual([])
    expect(plan.insert.map((b) => [b.article_id, b.spans.map((s) => s.span_index)])).toEqual([[uuid(1), [0, 1]], [uuid(2), [0]]])
    expect(plan.insert[0].spans.every((s) => s.ledger_id === uuid(1001))).toBe(true)
    expect(plan.rows).toEqual({ ledger: 2, span: 3 })
  })

  it('구간이 article_id 로 글을 가리켜도 묶인다 — 가리키는 열은 넣을 행에서 뗀다 · id 없는 글에는 새 id', () => {
    const noId = ledgerRow(1)
    delete noId.id
    const span = spanRow(1, 0, { article_id: uuid(1), rubric_version: '1.1', content_sha256: sha('a') })
    delete span.ledger_id
    const plan = planLoad({ ...base, ledger: [noId], spans: [span] })
    expect(plan.rejected).toEqual([])
    expect(plan.insert[0].ledger?.id).toBe(uuid(999999))
    expect(plan.insert[0].spans[0].ledger_id).toBe(uuid(999999))
    expect(Object.keys(plan.insert[0].spans[0])).not.toContain('article_id')
    expect(Object.keys(plan.insert[0].spans[0])).not.toContain('content_sha256')
  })

  it('유일 키가 이미 있고 구간도 다 있으면 건너뛴다 — 두 번째 실행은 넣을 것이 0', () => {
    const ledger = [ledgerRow(1), ledgerRow(2)]
    const spans = [spanRow(1, 0), spanRow(1, 1), spanRow(2, 0)]
    const first = planLoad({ ...base, ledger, spans })
    const existing: ExistingLedger[] = first.insert.map((b) => ({ id: String(b.ledger?.id), identity: b.identity, result_sha256: String(b.ledger?.result_sha256), spanIndexes: b.spans.map((s) => s.span_index as number) }))
    const second = planLoad({ ...base, ledger, spans, existing })
    expect(second.insert).toEqual([])
    expect(second.fill).toEqual([])
    expect(second.skipped).toBe(2)
    expect(second.rows).toEqual({ ledger: 0, span: 0 })
  })

  it('글은 있는데 구간이 빠져 있으면(끊긴 실행) 빠진 구간만 DB 의 글 id 에 채운다', () => {
    const row = ledgerRow(1)
    const existing: ExistingLedger[] = [{ id: uuid(777), identity: ledgerIdentity(row), result_sha256: sha('c'), spanIndexes: [0] }]
    const plan = planLoad({ ...base, ledger: [row], spans: [spanRow(1, 0), spanRow(1, 1), spanRow(1, 2)], existing })
    expect(plan.insert).toEqual([])
    expect(plan.fill).toHaveLength(1)
    expect(plan.fill[0].ledger).toBeNull()
    expect(plan.fill[0].spans.map((s) => [s.span_index, s.ledger_id])).toEqual([[1, uuid(777)], [2, uuid(777)]])
    expect(plan.rows).toEqual({ ledger: 0, span: 2 })
  })

  it('이미 있는 글의 결과 해시가 다르면 덮어쓰지도 채우지도 않고 알린다', () => {
    const row = ledgerRow(1)
    const existing: ExistingLedger[] = [{ id: uuid(777), identity: ledgerIdentity(row), result_sha256: sha('e'), spanIndexes: [] }]
    const plan = planLoad({ ...base, ledger: [row], spans: [spanRow(1, 0)], existing })
    expect(plan.insert).toEqual([])
    expect(plan.fill).toEqual([])
    expect(plan.skipped).toBe(1)
    expect(plan.skippedDifferent).toEqual([uuid(1)])
  })

  it('구간 하나가 걸리면 그 글을 통째로 거부한다 — 글만 들어가는 일이 없다', () => {
    const plan = planLoad({ ...base, ledger: [ledgerRow(1), ledgerRow(2)], spans: [spanRow(1, 0), spanRow(1, 1, { quality: 9 }), spanRow(2, 0)] })
    expect(plan.insert.map((b) => b.article_id)).toEqual([uuid(2)])
    expect(plan.rejected).toEqual([{ article_id: uuid(1), kind: 'span', reasons: ['구간 1: quality 가 1~5 가 아니다'] }])
  })

  it('글 행이 걸리면 · 글이 없으면 · 유일 키가 겹치면 거부', () => {
    const plan = planLoad({
      ...base,
      ledger: [ledgerRow(1, { decision: 'x' }), ledgerRow(9), ledgerRow(2), ledgerRow(2, { id: uuid(4242) }), ledgerRow(3)],
      spans: [spanRow(3, 0)],
    })
    expect(plan.insert.map((b) => b.article_id)).toEqual([uuid(3)])
    expect(plan.rejected.map((r) => [r.article_id, r.kind])).toEqual([[uuid(1), 'ledger'], [uuid(9), 'ledger'], [uuid(2), 'ledger'], [uuid(2), 'ledger']])
    expect(plan.rejected[1].reasons).toEqual(['library_articles 에 없는 글이다'])
    expect(plan.rejected[2].reasons).toEqual(['같은 유일 키가 파일에 두 번 이상 있다'])
  })

  it('주인 없는 구간 · 같은 번호가 두 번인 구간을 거부', () => {
    const orphan = spanRow(8, 0)
    const plan = planLoad({ ...base, ledger: [ledgerRow(1)], spans: [orphan, spanRow(1, 0), spanRow(1, 0, { id: uuid(31337) })] })
    expect(plan.insert).toEqual([])
    expect(plan.rejected.map((r) => r.kind)).toEqual(['link', 'span'])
  })

  it('넣을 행은 열이 모두 같다(묶음 넣기에서 빠진 열이 NULL 로 가지 않게) · created_at 은 DB 에 맡긴다', () => {
    const bare = spanRow(2, 0)
    delete bare.flags
    delete bare.factual_check
    delete bare.id
    const plan = planLoad({ ...base, ledger: [ledgerRow(1, { created_at: '2026-01-01T00:00:00Z' }), ledgerRow(2)], spans: [spanRow(1, 0), bare] })
    expect(plan.rejected).toEqual([])
    const keys = (r: Row | null) => Object.keys(r ?? {}).sort().join(',')
    expect(keys(plan.insert[0].ledger)).toBe(keys(plan.insert[1].ledger))
    expect(Object.keys(plan.insert[0].ledger ?? {})).not.toContain('created_at')
    expect(keys(plan.insert[0].spans[0])).toBe(keys(plan.insert[1].spans[0]))
    expect(plan.insert[1].spans[0]).toMatchObject({ flags: [], factual_check: [], id: uuid(999999) })
  })

  it('구간이 0개인 글은 들어가되 센다', () => {
    const plan = planLoad({ ...base, ledger: [ledgerRow(1, { decision: 'exclude', exclude_reason: 'too_hard' })], spans: [] })
    expect(plan.insert).toHaveLength(1)
    expect(plan.withoutSpans).toBe(1)
  })
})

describe('여러 무리의 적재용 파일을 차례로 받는다(S33) — 같은 유일 키는 건너뛴다', () => {
  const asExisting = (plan: ReturnType<typeof planLoad>): ExistingLedger[] =>
    plan.insert.map((b) => ({ id: String(b.ledger?.id), identity: b.identity, result_sha256: String(b.ledger?.result_sha256), spanIndexes: b.spans.map((s) => s.span_index as number) }))

  it('둘째 무리에 첫 무리와 같은 글(같은 유일 키)이 섞여 있으면 그 글만 건너뛰고 새 글만 넣는다', () => {
    const groupA = { ledger: [ledgerRow(1), ledgerRow(2)], spans: [spanRow(1, 0), spanRow(2, 0)] }
    const groupB = { ledger: [ledgerRow(2), ledgerRow(3)], spans: [spanRow(2, 0), spanRow(3, 0), spanRow(3, 1)] }
    const first = planLoad({ ...groupA, knownArticles: known(1, 2, 3), existing: [], newId })
    const second = planLoad({ ...groupB, knownArticles: known(1, 2, 3), existing: asExisting(first), newId })
    expect(second.rejected).toEqual([])
    expect(second.skipped).toBe(1)
    expect(second.insert.map((b) => b.article_id)).toEqual([uuid(3)])
    expect(second.rows).toEqual({ ledger: 1, span: 2 })
    // 차례를 바꿔도 끝에 든 글은 같다(무리의 차례가 결과를 바꾸지 않는다)
    const firstB = planLoad({ ...groupB, knownArticles: known(1, 2, 3), existing: [], newId })
    const secondA = planLoad({ ...groupA, knownArticles: known(1, 2, 3), existing: asExisting(firstB), newId })
    expect([...firstB.insert, ...secondA.insert].map((b) => b.article_id).sort()).toEqual([uuid(1), uuid(2), uuid(3)])
  })

  it('같은 글이라도 본문 해시가 다르면 다른 유일 키다 — 둘째 무리의 판정이 따로 들어간다(앞 행은 그대로)', () => {
    const first = planLoad({ ledger: [ledgerRow(1)], spans: [spanRow(1, 0)], knownArticles: known(1), existing: [], newId })
    const changed = ledgerRow(1, { id: uuid(2001), content_sha256: sha('f') })
    const second = planLoad({ ledger: [changed], spans: [spanRow(1, 0, { id: uuid(6001), ledger_id: uuid(2001) })], knownArticles: known(1), existing: asExisting(first), newId })
    expect(second.skipped).toBe(0)
    expect(second.insert).toHaveLength(1)
    expect(second.insert[0].identity).not.toBe(first.insert[0].identity)
  })

  it('같은 무리를 다시 받으면 넣을 것이 0 이다', () => {
    const group = { ledger: [ledgerRow(1), ledgerRow(2)], spans: [spanRow(1, 0), spanRow(2, 0)] }
    const first = planLoad({ ...group, knownArticles: known(1, 2), existing: [], newId })
    const again = planLoad({ ...group, knownArticles: known(1, 2), existing: asExisting(first), newId })
    expect(again.rows).toEqual({ ledger: 0, span: 0 })
    expect(again.skipped).toBe(2)
  })
})

describe('batchBundles — 500행 단위 · 글 하나는 쪼개지 않는다', () => {
  const bundle = (n: number, spans: number, withLedger = true): LoadBundle => ({ identity: String(n), article_id: uuid(n), ledger: withLedger ? ledgerRow(n) : null, spans: Array.from({ length: spans }, (_, i) => spanRow(n, i)) })
  const rows = (b: LoadBundle[]) => b.reduce((s, x) => s + (x.ledger ? 1 : 0) + x.spans.length, 0)

  it('단위마다 size 를 넘지 않고 차례가 유지된다', () => {
    const all = Array.from({ length: 10 }, (_, i) => bundle(i + 1, 2))
    const batches = batchBundles(all, 7)
    expect(batches.map(rows)).toEqual([6, 6, 6, 6, 6])
    expect(batches.flat().map((b) => b.article_id)).toEqual(all.map((b) => b.article_id))
  })
  it('혼자 size 를 넘는 글은 혼자 한 단위', () => {
    expect(batchBundles([bundle(1, 1), bundle(2, 9), bundle(3, 1)], 5).map(rows)).toEqual([2, 10, 2])
  })
  it('글 없이 구간만 채우는 묶음은 구간 수로 센다 · 빈 입력은 빈 배열', () => {
    expect(batchBundles([bundle(1, 3, false), bundle(2, 2, false)], 5).map(rows)).toEqual([5])
    expect(batchBundles([], 5)).toEqual([])
  })
})

describe('tally', () => {
  it('값별 개수 — 없는 값은 따로', () => {
    expect(tally([{ d: 'use' }, { d: 'use' }, { d: 'adapt' }, { d: null }], 'd')).toEqual({ use: 2, adapt: 1, '(없음)': 1 })
  })
})
