// apps/web/src/lib/learner/__tests__/r0-single-mc-adapter.test.ts
//
// T-0368 합성 — 수락 · 병합된 실제 T-0367 서버 함수와 T-0366 checkReceipt 를 이 브랜치의 자료 목록 · 어댑터와 Node 안에서 잇는다.
// 이중(double)은 명시적이다: 인증 주체 · 자격 · 합성 여부 · 저장소(메모리) · 전송. 실제 Auth · DB · 네트워크 0.
// 자격 qualified · eligible 은 **기술 합성용 픽스처**다 — 실제 승인 · 설치가 아니다(FIXTURE_ONLY).
import fs from 'node:fs'
import path from 'node:path'

import { beforeEach, describe, expect, it } from 'vitest'

import { responseOf, type AttemptWrite } from '@/lib/knowledge/practice-writer'

import { createR0McAdapter, mapServerReply, toUiDisplayItem, uiToRevisions, type R0Transport, type R0UiBinding } from '../r0-single-mc-adapter'
import * as contract from '../r0-single-mc-contract'
import { lookupR0McManifest, ownRowCapture, r0McPublicDescriptor, toR0McEnvelope, type R0McManifestEntryShape } from '../r0-single-mc-material'
import * as server from '../r0-single-mc-server'
import type { R0McStore, StoredAttemptRow } from '../r0-single-mc-store'

const USER = '11111111-1111-4111-8111-111111111111'
const S1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const S2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const GRASS = 'r0-grass-main-01'
const SPREAD = 'r0-spread-main-01'

type Row = StoredAttemptRow
/** 메모리 저장소 — learning_attempt_submit 의 (user, mutation) 유일성만 흉내 낸다. ⚠️ 실제 SQL 동시성 아님 */
class MemStore {
  rows: Array<Row & { user_id: string; client_mutation_id: string }> = []
  submits = 0
  failSubmit: 'throw-after-commit' | null = null
  failRead = false
  async submit(w: AttemptWrite) {
    this.submits++
    if (this.rows.some((r) => r.user_id === w.userId && r.client_mutation_id === w.clientMutationId)) return 'duplicate' as const
    this.rows.push({
      user_id: w.userId, client_mutation_id: w.clientMutationId, item_ref: w.itemRef, task_key: w.taskKey, content_hash: w.contentHash,
      phase: w.phase, help_level: w.helpLevel, is_correct: w.isCorrect, answered_at: w.answeredAt, synthetic: w.synthetic,
      application_id: w.applicationId, response: responseOf(w),
    })
    if (this.failSubmit === 'throw-after-commit') throw new Error('lost ack')
    return 'inserted' as const
  }
  async readOwn({ userId, clientMutationId }: { userId: string; clientMutationId: string }) {
    if (this.failRead) throw new Error('read down')
    return this.rows.find((r) => r.user_id === userId && r.client_mutation_id === clientMutationId) ?? null
  }
  async listOwn() {
    return this.rows
  }
}

let store: MemStore
let manifestFixture: (id: string) => Promise<R0McManifestEntryShape | null>
let sent: unknown[]

/** FIXTURE_ONLY — 실제 목록 항목을 복사해 qualification.status 만 qualified 로. 실제 자격 승인이 아니다 */
const qualifiedFixture = async (id: string) => {
  const e = await lookupR0McManifest(id)
  return e ? { ...e, qualification: { ...e.qualification, status: 'qualified' as const } } : null
}

function deps(over: Partial<Record<string, unknown>> = {}, s: R0McStore = store) {
  let t = 0
  return {
    verifiedUserId: async () => USER,
    lookupManifest: (id: string) => manifestFixture(id),
    currentEligibility: async () => 'eligible' as const, // FIXTURE_ONLY
    isSyntheticUser: async () => true,
    loadStore: () => s,
    now: () => new Date(Date.UTC(2026, 10, 1, 12, 0, t++)).toISOString(),
    ...over,
  }
}
/** 서버 쪽 한 요청 — 요청마다 새 캡처(공유 「마지막 행」 없음) + 실제 0367 함수 + 최소 봉투 */
async function submitEnvelope(req: unknown, over: Partial<Record<string, unknown>> = {}) {
  const cap = ownRowCapture(store)
  return toR0McEnvelope(await server.submitR0SingleMc(req, deps(over, cap.store) as never), cap.rows())
}
async function statusEnvelope(req: unknown, over: Partial<Record<string, unknown>> = {}) {
  const cap = ownRowCapture(store)
  return toR0McEnvelope(await server.readR0SingleMcStatus(req, deps(over, cap.store) as never), cap.rows())
}

/** 서버 쪽 전송 — 보낸 본문을 기록한다 */
function serverTransport(over: Partial<Record<string, unknown>> = {}): R0Transport {
  return {
    submit: async (req) => {
      sent.push({ kind: 'submit', req })
      return submitEnvelope(req, over)
    },
    readStatus: async (req) => {
      sent.push({ kind: 'status', req })
      return statusEnvelope(req, over)
    },
  }
}

const desc = (id: string) => r0McPublicDescriptor(id)!
function uiBinding(id: string, viewerContext = 'viewer-epoch-1', attemptId = S1): R0UiBinding {
  const item = contract.toLearnerItem(toUiDisplayItem(desc(id)))!
  return contract.makeBinding(item, viewerContext, attemptId)!
}

beforeEach(() => {
  store = new MemStore()
  manifestFixture = qualifiedFixture
  sent = []
})

describe('T-0366 ↔ T-0367 합성(병합된 실제 seam)', () => {
  it('사상 표: 다섯 ID ↔ revisions, materialId 는 따로, viewerContext 는 보내지 않는다', async () => {
    const d = desc(GRASS)
    const b = uiBinding(GRASS)
    expect(uiToRevisions(b)).toEqual((await lookupR0McManifest(GRASS))!.revisions)
    const a = createR0McAdapter(d, serverTransport())
    await a.submit({ binding: b, chosen: 2 })
    const body = (sent[0] as { req: Record<string, unknown> }).req
    expect(Object.keys(body).sort()).toEqual(['attemptSessionId', 'choice', 'materialId', 'revisions'])
    expect(body.materialId).toBe(GRASS)
    expect(body.materialId).not.toBe(b.sourceId)
    expect(JSON.stringify(body)).not.toContain('viewer-epoch-1')
    expect(server.parseR0McSubmit(body)).not.toBeNull()
  })

  for (const [id, key, wrong] of [[GRASS, 2, 5], [SPREAD, 4, 1]] as const) {
    it(`${id}: 첫 응답 → 저장 영수증 → 실제 checkReceipt 결과(met/unmet)`, async () => {
      for (const [chosen, result, attempt] of [[key, 'met', S1], [wrong, 'unmet', S2]] as const) {
        const b = uiBinding(id, 'viewer-epoch-1', attempt)
        const reply = await createR0McAdapter(desc(id), serverTransport()).submit({ binding: b, chosen })
        expect(contract.checkReceipt(reply, b, chosen)).toEqual({ kind: 'result', result })
        expect(JSON.stringify(reply)).not.toMatch(/"key"|correct/)
      }
      expect(store.rows).toHaveLength(2)
      expect(store.rows.every((r) => r.content_hash === desc(id).contentHash)).toBe(true)
    })
  }

  it('기본 HOLD 목록(픽스처 없음) → blocked · 저장 0 · 화면은 결과 아님', async () => {
    manifestFixture = lookupR0McManifest
    const b = uiBinding(GRASS)
    const reply = await createR0McAdapter(desc(GRASS), serverTransport()).submit({ binding: b, chosen: 2 })
    expect(reply).toEqual({ status: 'hold', reason: 'server_hold' })
    expect(contract.checkReceipt(reply, b, 2)).toEqual({ kind: 'mismatch' })
    expect(store.submits).toBe(0)
    expect(store.rows).toHaveLength(0)
  })

  it('ACK 유실(커밋 후 예외 · 재읽기 실패) → unknown, 같은 시도 상태 읽기 → 원래 영수증 · 새 제출 0', async () => {
    const b = uiBinding(GRASS)
    store.failSubmit = 'throw-after-commit'
    store.failRead = false
    const origRead = store.readOwn.bind(store)
    let reads = 0
    store.readOwn = async (a) => { reads++; if (reads === 2) throw new Error('read lost'); return origRead(a) }
    const a = createR0McAdapter(desc(GRASS), serverTransport())
    const first = await a.submit({ binding: b, chosen: 2 })
    expect(first).toEqual({ status: 'unknown' })
    expect(contract.checkReceipt(first, b, 2)).toEqual({ kind: 'unknown' })
    const submitsBefore = store.submits
    const status = await a.readStatus({ binding: b, chosen: 2 })
    expect(contract.checkReceipt(status, b, 2)).toEqual({ kind: 'result', result: 'met' })
    expect(store.submits).toBe(submitsBefore)
    const statusReq = (sent.at(-1) as { req: unknown }).req
    expect(statusReq).toEqual({ attemptSessionId: S1 })
  })

  it('상태: 빈 시도 · 읽기 실패 · 전송 예외 → unknown(실패 · 저장 성공 아님)', async () => {
    const b = uiBinding(GRASS)
    const a = createR0McAdapter(desc(GRASS), serverTransport())
    expect(await a.readStatus({ binding: b, chosen: 2 })).toEqual({ status: 'unknown' })
    store.failRead = true
    expect(await a.readStatus({ binding: b, chosen: 2 })).toEqual({ status: 'unknown' })
    const thrower = createR0McAdapter(desc(GRASS), { submit: () => { throw new Error('x') }, readStatus: () => Promise.reject(new Error('y')) })
    expect(await thrower.submit({ binding: b, chosen: 2 })).toEqual({ status: 'unknown' })
    expect(await thrower.readStatus({ binding: b, chosen: 2 })).toEqual({ status: 'unknown' })
  })

  it('signed_out · unavailable · 부적격 · 자격 모름 · conflict → hold / unknown', async () => {
    const b = uiBinding(GRASS)
    const run = async (over: Record<string, unknown>) => createR0McAdapter(desc(GRASS), serverTransport(over)).submit({ binding: b, chosen: 2 })
    expect(await run({ verifiedUserId: async () => null })).toEqual({ status: 'hold', reason: 'server_hold' })
    expect(await run({ verifiedUserId: async () => { throw new Error('auth down') } })).toEqual({ status: 'unknown' })
    expect(await run({ currentEligibility: async () => 'ineligible' })).toEqual({ status: 'hold', reason: 'server_hold' })
    expect(await run({ currentEligibility: async () => 'unknown' })).toEqual({ status: 'hold', reason: 'server_hold' })
    expect(store.rows).toHaveLength(0)
    await run({})
    // 같은 시도 · 다른 선택 → conflict → hold(두 번째 기록 없음)
    const c = await createR0McAdapter(desc(GRASS), serverTransport()).submit({ binding: b, chosen: 3 })
    expect(c).toEqual({ status: 'hold', reason: 'server_hold' })
    expect(store.rows).toHaveLength(1)
  })

  it('전송 전 거부: 화면 결속이 고정 서술과 다르면 보내지 않는다(다섯 필드 각각) · 시도 ID 형식 · 선택 범위', async () => {
    const a = createR0McAdapter(desc(GRASS), serverTransport())
    const b = uiBinding(GRASS)
    for (const k of ['draftId', 'sourceId', 'excerptId', 'promptVersion', 'rubricRevision'] as const) {
      expect(await a.submit({ binding: { ...b, [k]: b[k] + 'x' }, chosen: 2 })).toEqual({ status: 'hold', reason: 'binding_mismatch' })
    }
    // 다른 자료의 결속을 이 자료 어댑터로
    expect(await a.submit({ binding: uiBinding(SPREAD), chosen: 2 })).toEqual({ status: 'hold', reason: 'binding_mismatch' })
    expect(await a.submit({ binding: { ...b, attemptId: 'not-a-uuid' }, chosen: 2 })).toEqual({ status: 'hold', reason: 'invalid_request' })
    expect(await a.submit({ binding: b, chosen: 6 })).toEqual({ status: 'hold', reason: 'invalid_request' })
    expect(sent).toHaveLength(0)
  })

  it('저장 영수증 불일치 거부: contentHash · source · rubric · 자격 개정 · 시도 · 선택 · 자료', async () => {
    const d = desc(GRASS)
    const b = uiBinding(GRASS)
    await createR0McAdapter(d, serverTransport()).submit({ binding: b, chosen: 2 })
    const good = (await statusEnvelope({ attemptSessionId: S1 })) as Record<string, unknown>
    expect(contract.checkReceipt(mapServerReply(good, d, b, 2), b, 2)).toEqual({ kind: 'result', result: 'met' })
    const rc = good.receipt as Record<string, unknown>
    const rev = rc.revisions as Record<string, unknown>
    const bad: unknown[] = [
      { ...good, contentHash: 'f'.repeat(64) },
      { ...good, contentHash: undefined },
      { ...good, receipt: { ...rc, revisions: { ...rev, source: 'other' } } },
      { ...good, receipt: { ...rc, revisions: { ...rev, rubric: 'other' } } },
      { ...good, receipt: { ...rc, revisions: { ...rev, extra: 'x' } } },
      { ...good, receipt: { ...rc, qualificationRevision: 'other' } },
      { ...good, receipt: { ...rc, attemptSessionId: S2 } },
      { ...good, receipt: { ...rc, choice: 3 } },
      { ...good, receipt: { ...rc, materialId: SPREAD } },
      { ...good, receipt: { ...rc, stored: false } },
      { status: 'settled', result: 'met' },
      'stored',
    ]
    for (const x of bad) {
      const r = mapServerReply(x, d, b, 2)
      expect(r).toEqual({ status: 'hold', reason: 'receipt_mismatch' })
      expect(contract.checkReceipt(r, b, 2)).toEqual({ kind: 'mismatch' })
    }
    // 서버 행이 바뀐 자료 내용으로 저장돼 있으면(저장 당시 해시 다름) 상태 읽기도 보류
    store.rows[0].content_hash = 'e'.repeat(64)
    const st = await createR0McAdapter(d, serverTransport()).readStatus({ binding: b, chosen: 2 })
    expect(st).toEqual({ status: 'hold', reason: 'receipt_mismatch' })
  })

  it('보는 맥락이 바뀌면 옛 영수증은 새 화면 결속에서 결과가 아니다(서버엔 viewerContext 없음)', async () => {
    const b1 = uiBinding(GRASS, 'viewer-epoch-1')
    const reply = await createR0McAdapter(desc(GRASS), serverTransport()).submit({ binding: b1, chosen: 2 })
    const b2 = { ...b1, viewerContext: 'viewer-epoch-2' }
    expect(contract.checkReceipt(reply, b1, 2)).toEqual({ kind: 'result', result: 'met' })
    expect(contract.checkReceipt(reply, b2, 2)).toEqual({ kind: 'mismatch' })
    expect(JSON.stringify(store.rows)).not.toContain('viewer-epoch')
  })

  it('옛 영수증은 자기 개정 그대로 — 다른 자료 서술로 다시 매핑되지 않는다', async () => {
    const b = uiBinding(GRASS)
    await createR0McAdapter(desc(GRASS), serverTransport()).submit({ binding: b, chosen: 2 })
    const hist = await server.listR0SingleMcHistory(deps() as never)
    expect(hist.status).toBe('ok')
    const rc = (hist as unknown as { receipts: Array<Record<string, unknown>> }).receipts[0]
    expect(rc.revisions).toEqual((await lookupR0McManifest(GRASS))!.revisions)
    const spreadBinding = { ...uiBinding(SPREAD), attemptId: S1 }
    expect(mapServerReply({ status: 'stored', receipt: rc, contentHash: desc(GRASS).contentHash }, desc(SPREAD), spreadBinding, 2)).toEqual({ status: 'hold', reason: 'receipt_mismatch' })
  })
})

describe('클라이언트 안전', () => {
  it('어댑터 원본은 서버 목록 · server-only · 키 데이터를 import 하지 않는다', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../r0-single-mc-adapter.ts'), 'utf8')
    const imports = src.split('\n').filter((l) => /^\s*import\b/.test(l))
    expect(imports).toEqual([])
    expect(src).not.toMatch(/review-keys|rubric\.json|r0-single-mc-material|server-only|node:/)
  })
  it('자료 모듈은 server-only', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../r0-single-mc-material.ts'), 'utf8')
    expect(src).toMatch(/^import 'server-only'$/m)
  })
})

describe('최소 봉투 — contentHash 는 이 요청이 읽은 자기 행(parseStoredRow)에서만', () => {
  it('stored 봉투는 정확히 status · receipt · contentHash, 그 밖은 status 하나', async () => {
    const b = uiBinding(GRASS)
    await createR0McAdapter(desc(GRASS), serverTransport()).submit({ binding: b, chosen: 2 })
    const env = await statusEnvelope({ attemptSessionId: S1 })
    expect(Object.keys(env).sort()).toEqual(['contentHash', 'receipt', 'status'])
    expect((env as { contentHash: string }).contentHash).toBe(server.parseStoredRow(store.rows[0])!.contentHash)
    expect(JSON.stringify(env)).not.toMatch(/"key"|user_id|client_mutation_id|11111111-1111/)
    expect(toR0McEnvelope({ status: 'blocked', reason: 'not_qualified' }, [])).toEqual({ status: 'blocked' })
    expect(toR0McEnvelope({ status: 'empty' }, [])).toEqual({ status: 'empty' })
  })

  it('자기 행이 없거나 · 해시 형식이 깨졌거나 · 행 영수증이 결과와 다르면 해시 없이 보류(mismatched → 화면 hold)', async () => {
    const b = uiBinding(GRASS)
    await createR0McAdapter(desc(GRASS), serverTransport()).submit({ binding: b, chosen: 2 })
    const res = await server.readR0SingleMcStatus({ attemptSessionId: S1 }, deps() as never)
    const row = store.rows[0]
    const variants: StoredAttemptRow[][] = [
      [],
      [{ ...row, content_hash: 'bad hash!' }],
      [{ ...row, is_correct: !row.is_correct }],
      [{ ...row, response: { ...(row.response as object), choice: 3 } }],
      [{ ...row, response: { ...(row.response as object), client_session_id: S2 } }],
    ]
    for (const rows of variants) {
      const env = toR0McEnvelope(res, rows)
      expect(env).toEqual({ status: 'mismatched' })
      expect(mapServerReply(env, desc(GRASS), b, 2)).toEqual({ status: 'hold', reason: 'server_hold' })
    }
  })

  it('반례: 옛 행(A, 이전 자료 해시)과 현재 행(B)을 동시에 읽어도 A 영수증에는 A 행 해시만 붙는다', async () => {
    // A — 이전 자료 내용으로 저장된 옛 시도(저장 당시 해시 OLD), B — 현재 자료로 저장된 시도
    await submitEnvelope({ attemptSessionId: S1, materialId: GRASS, revisions: uiToRevisions(desc(GRASS)), choice: 2 })
    await submitEnvelope({ attemptSessionId: S2, materialId: GRASS, revisions: uiToRevisions(desc(GRASS)), choice: 5 })
    const OLD = 'o'.repeat(64)
    store.rows[0].content_hash = OLD
    // 끼어들기: A 의 읽기를 붙잡아 두고 B 의 읽기 · 봉투를 먼저 끝낸 뒤 A 를 놓아준다
    const orig = store.readOwn.bind(store)
    let releaseA!: () => void
    const gateA = new Promise<void>((r) => { releaseA = r })
    const aMutation = server.r0McMutationId(USER, S1)
    store.readOwn = async (a) => {
      const row = await orig(a)
      if (a.clientMutationId === aMutation) await gateA
      return row
    }
    const pA = statusEnvelope({ attemptSessionId: S1 })
    const envB = await statusEnvelope({ attemptSessionId: S2 })
    releaseA()
    const envA = await pA
    expect((envA as { contentHash: string }).contentHash).toBe(OLD)
    expect((envB as { contentHash: string }).contentHash).toBe(desc(GRASS).contentHash)
    // 같은 캡처에 두 행이 다 들어와도(공유 상태 흉내) 영수증과 같은 행의 해시만 고른다 · 다른 행만 있으면 보류
    const resA = await server.readR0SingleMcStatus({ attemptSessionId: S1 }, deps() as never)
    expect((toR0McEnvelope(resA, [store.rows[1], store.rows[0]]) as { contentHash: string }).contentHash).toBe(OLD)
    expect(toR0McEnvelope(resA, [store.rows[1]])).toEqual({ status: 'mismatched' })
    // 클라이언트: 옛 A 영수증은 현재 서술 해시와 달라 결과가 아니다
    const b = uiBinding(GRASS, 'viewer-epoch-1', S1)
    expect(mapServerReply(envA, desc(GRASS), b, 2)).toEqual({ status: 'hold', reason: 'receipt_mismatch' })
  })

  it('캡처한 행은 사본 — 저장소 행이 나중에 바뀌어도 이미 읽은 해시는 그대로', async () => {
    const b = uiBinding(GRASS)
    await createR0McAdapter(desc(GRASS), serverTransport()).submit({ binding: b, chosen: 2 })
    const cap = ownRowCapture(store)
    await server.readR0SingleMcStatus({ attemptSessionId: S1 }, deps({}, cap.store) as never)
    const before = cap.rows()[0].content_hash
    store.rows[0].content_hash = 'e'.repeat(64)
    expect(cap.rows()[0].content_hash).toBe(before)
  })
})
