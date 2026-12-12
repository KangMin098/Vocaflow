// apps/web/src/lib/play-video-sources/__tests__/server.test.ts
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn(() => { throw new Error('테스트에서 실제 DB 를 쓰지 않는다') }) }))

import { rightsFingerprint } from '../fingerprint'
import { normalizeCandidateInput, type CandidateInput } from '../model'
import { PLAY_VIDEO_SOURCES } from '../registry'
import {
  VideoSourceConflict,
  VideoSourceIntegrityError,
  VideoSourceNotFound,
  VideoSourceStoreError,
  candidateGates,
  createVideoSourceCandidate,
  decideVideoSourceCandidate,
  listVideoSourceCandidates,
  updateVideoSourceCandidate,
  type VideoSourceDb,
  type VideoSourceQuery,
} from '../server'

const CREATOR = '11111111-1111-4111-8111-111111111111'
const REVIEWER = '22222222-2222-4222-8222-222222222222'
const T0 = '2026-12-12T00:00:00.000000+00:00'
const fixedNow = { now: () => new Date('2026-12-12T09:30:00.000Z') }

type Row = Record<string, unknown>
interface FakeOptions {
  selectError?: { code?: string; message?: string }
  insertError?: { code?: string; message?: string }
  updateError?: { code?: string; message?: string }
  /** 읽은 뒤 쓰기 전에 다른 작업자가 끼어드는 상황 */
  beforeUpdate?: (rows: Row[]) => void
}

function fakeDb(options: FakeOptions = {}) {
  const rows: Row[] = []
  const calls = { inserts: [] as Row[], updates: [] as { patch: Row; filters: [string, string][] }[], orders: [] as [string, { ascending: boolean }][], limits: [] as number[] }
  let seq = 0
  const match = (row: Row, filters: [string, string][]) => filters.every(([c, v]) => row[c] === v)
  function query(kind: 'select' | 'insert' | 'update', payload?: Row): VideoSourceQuery {
    const filters: [string, string][] = []
    async function run(): Promise<{ data: Row[] | null; error: { code?: string; message?: string } | null }> {
      if (kind === 'select') {
        if (options.selectError) return { data: null, error: options.selectError }
        const found = rows.filter(r => match(r, filters)).map(r => structuredClone(r))
        found.sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))
        return { data: found, error: null }
      }
      if (kind === 'insert') {
        calls.inserts.push(structuredClone(payload!))
        if (options.insertError) return { data: null, error: options.insertError }
        if (rows.some(r => r.source_id === payload!.source_id && r.external_id === payload!.external_id)) return { data: null, error: { code: '23505', message: 'duplicate key' } }
        seq += 1
        const row = { ...structuredClone(payload!), id: `aaaaaaaa-aaaa-4aaa-8aaa-${String(seq).padStart(12, '0')}`, created_at: T0, updated_at: T0 }
        rows.push(row)
        return { data: [structuredClone(row)], error: null }
      }
      options.beforeUpdate?.(rows)
      calls.updates.push({ patch: structuredClone(payload!), filters: [...filters] })
      if (options.updateError) return { data: null, error: options.updateError }
      const hit = rows.filter(r => match(r, filters))
      for (const r of hit) Object.assign(r, structuredClone(payload!))
      return { data: hit.map(r => structuredClone(r)), error: null }
    }
    const q: VideoSourceQuery = {
      select: () => q,
      eq: (column, value) => { filters.push([column, value]); return q },
      order: (column, opts) => { calls.orders.push([column, opts]); return q },
      limit: count => { calls.limits.push(count); return q },
      maybeSingle: () => run().then(r => ({ data: r.data?.[0] ?? null, error: r.error })),
      single: () => run().then(r => ({ data: r.data?.[0] ?? null, error: r.error })),
      then: (resolve, reject) => run().then(resolve, reject),
    }
    return q
  }
  const client: VideoSourceDb = {
    from: table => {
      if (table !== 'play_video_sources') throw new Error(`unexpected table ${table}`)
      return { select: () => query('select'), insert: row => query('insert', row), update: patch => query('update', patch) }
    },
  }
  return { client, rows, calls }
}

function input(change: Partial<CandidateInput> = {}): CandidateInput {
  return {
    sourceId: 'pexels',
    externalId: 'pexels-surfing-123',
    title: 'Surfing at sunset',
    url: 'https://www.pexels.com/video/surfing-123/',
    mediaKind: 'video',
    useMode: 'footage',
    durationSec: 14,
    license: 'Pexels-License',
    licenseEvidenceUrl: 'https://www.pexels.com/license/',
    attribution: 'Video from Pexels.',
    rightsChecks: Object.fromEntries(PLAY_VIDEO_SOURCES.pexels.rightsChecks.map(c => [c.id, true])),
    ageBand: 'kids',
    kidFit: 'fit',
    vLevel: 0,
    words: ['surf', 'wave'],
    ...change,
  }
}

async function seeded(status: 'candidate' | 'rights_ok' | 'approved' | 'held' = 'candidate', options: FakeOptions = {}) {
  const db = fakeDb(options)
  const created = await createVideoSourceCandidate(input(), CREATOR, db.client)
  const row = db.rows[0]
  if (status === 'rights_ok') row.status = 'rights_ok'
  if (status === 'approved') Object.assign(row, { status: 'approved', reviewed_by: REVIEWER, approved_sha256: row.rights_sha256, decision_reason: '검수 완료 기록' })
  if (status === 'held') Object.assign(row, { status: 'held', reviewed_by: REVIEWER, decision_reason: '음악 권리 확인 대기' })
  return { ...db, created }
}

describe('rightsFingerprint', () => {
  it('is stable under word order and rights-check key order', () => {
    const a = normalizeCandidateInput(input({ words: ['surf', 'wave'], rightsChecks: { license_page: true, kid_content: true, px_transformed: true } }))
    const b = normalizeCandidateInput(input({ words: ['wave', 'surf'], rightsChecks: { px_transformed: true, license_page: true, kid_content: true } }))
    expect(rightsFingerprint(a)).toMatch(/^[a-f0-9]{64}$/)
    expect(rightsFingerprint(b)).toBe(rightsFingerprint(a))
  })

  it('ignores unchecked (false) rights entries', () => {
    const base = normalizeCandidateInput(input())
    expect(rightsFingerprint({ ...base, rightsChecks: { ...base.rightsChecks, extra: false } })).toBe(rightsFingerprint(base))
  })

  it('ignores presentation-only fields but changes with every rights fact', () => {
    const base = normalizeCandidateInput(input())
    const sha = rightsFingerprint(base)
    const presentation = { ...base, title: 'Other', note: 'memo', series: 's', durationSec: 99 }
    expect(rightsFingerprint(presentation)).toBe(sha)
    for (const change of [{ url: 'https://www.pexels.com/video/other/' }, { license: 'CC0-1.0' }, { licenseEvidenceUrl: 'https://www.pexels.com/license/x' }, { attribution: 'Other text' }, { ageBand: 'teen' }, { kidFit: 'unfit' as const }, { vLevel: 1 }, { words: ['surf'] }, { rightsChecks: {} }, { externalId: 'other' }]) {
      expect(rightsFingerprint({ ...base, ...change })).not.toBe(sha)
    }
  })
})

describe('createVideoSourceCandidate', () => {
  it('stores a normalized candidate with a server-computed fingerprint and the real actor', async () => {
    const db = fakeDb()
    const forged = { ...input({ title: '  Surfing at sunset  ' }), status: 'approved', rightsSha256: 'f'.repeat(64), createdBy: REVIEWER } as unknown as CandidateInput
    const created = await createVideoSourceCandidate(forged, CREATOR, db.client)
    expect(created).toMatchObject({ sourceId: 'pexels', externalId: 'pexels-surfing-123', title: 'Surfing at sunset', status: 'candidate', createdBy: CREATOR, reviewedBy: null, approvedSha256: null, rightsChecks: input().rightsChecks, words: ['surf', 'wave'] })
    expect(created.rightsSha256).toBe(rightsFingerprint(normalizeCandidateInput(input())))
    const inserted = db.calls.inserts[0]
    expect(inserted).toMatchObject({ status: 'candidate', created_by: CREATOR, rights_sha256: created.rightsSha256, source_id: 'pexels', license_evidence_url: 'https://www.pexels.com/license/' })
    expect(inserted).not.toHaveProperty('rightsSha256')
    expect(inserted).not.toHaveProperty('id')
  })

  it('reports a duplicate source ID as a conflict', async () => {
    const db = fakeDb()
    await createVideoSourceCandidate(input(), CREATOR, db.client)
    const duplicate = createVideoSourceCandidate(input({ title: 'Again' }), REVIEWER, db.client)
    await expect(duplicate).rejects.toBeInstanceOf(VideoSourceConflict)
    await expect(createVideoSourceCandidate(input(), REVIEWER, db.client)).rejects.toThrow('이미 등록된 원천 ID입니다.')
  })

  it('does not write invalid input or an unbound actor', async () => {
    const db = fakeDb()
    await expect(createVideoSourceCandidate(input({ useMode: 'as_is' }), CREATOR, db.client)).rejects.toThrow('이 방식으로 쓸 수 없습니다')
    await expect(createVideoSourceCandidate(input(), 'admin', db.client)).rejects.toThrow('작업자 계정')
    expect(db.calls.inserts).toHaveLength(0)
  })

  it('surfaces other insert failures as store errors', async () => {
    const db = fakeDb({ insertError: { code: '08006', message: 'connection failure' } })
    await expect(createVideoSourceCandidate(input(), CREATOR, db.client)).rejects.toBeInstanceOf(VideoSourceStoreError)
  })
})

describe('listVideoSourceCandidates', () => {
  it('maps snake_case rows to the camelCase candidate shape, newest first, limit 300', async () => {
    const db = fakeDb()
    await createVideoSourceCandidate(input(), CREATOR, db.client)
    await createVideoSourceCandidate(input({ externalId: 'pexels-cooking-9', url: 'https://www.pexels.com/video/cooking-9/' }), CREATOR, db.client)
    db.rows[1].updated_at = '2026-12-12T05:00:00.000000+00:00'
    const list = await listVideoSourceCandidates(db.client)
    expect(list.map(c => c.externalId)).toEqual(['pexels-cooking-9', 'pexels-surfing-123'])
    expect(list[0]).toMatchObject({ licenseEvidenceUrl: 'https://www.pexels.com/license/', mediaKind: 'video', useMode: 'footage', ageBand: 'kids', kidFit: 'fit', vLevel: 0, durationSec: 14, createdBy: CREATOR, updatedAt: '2026-12-12T05:00:00.000000+00:00' })
    expect(db.calls.orders).toEqual([['updated_at', { ascending: false }]])
    expect(db.calls.limits).toEqual([300])
  })

  it('throws on a DB error instead of returning an empty list', async () => {
    const db = fakeDb({ selectError: { message: 'offline' } })
    await expect(listVideoSourceCandidates(db.client)).rejects.toBeInstanceOf(VideoSourceStoreError)
    await expect(listVideoSourceCandidates(db.client)).rejects.toThrow('영상 원천 후보를 읽지 못했습니다.')
  })

  it('reports gates per candidate ID', async () => {
    const { client, created } = await seeded()
    const [listed] = await listVideoSourceCandidates(client)
    expect(candidateGates([listed])).toEqual({ [created.id]: { rights: { ok: true, issues: [] }, kids: { ok: true, issues: [] } } })
  })
})

describe('updateVideoSourceCandidate', () => {
  it('returns an approved candidate to candidate when a rights fact changes and clears the approval', async () => {
    const { client, rows, created, calls } = await seeded('approved')
    const updated = await updateVideoSourceCandidate(created.id, input({ url: 'https://www.pexels.com/video/surfing-456/' }), CREATOR, client, fixedNow)
    expect(updated).toMatchObject({ status: 'candidate', reviewedBy: null, approvedSha256: null, url: 'https://www.pexels.com/video/surfing-456/' })
    expect(updated.rightsSha256).not.toBe(created.rightsSha256)
    expect(rows[0].updated_at).toBe('2026-12-12T09:30:00.000Z')
    expect(calls.updates[0].filters).toEqual([['id', created.id], ['updated_at', T0]])
  })

  it('keeps an approval when only presentation fields change', async () => {
    const { client, created } = await seeded('approved')
    const updated = await updateVideoSourceCandidate(created.id, input({ title: 'Surfing — 바다', note: '자막 위치 확인', words: ['wave', 'surf'] }), REVIEWER, client, fixedNow)
    expect(updated).toMatchObject({ status: 'approved', reviewedBy: REVIEWER, approvedSha256: created.rightsSha256, title: 'Surfing — 바다' })
  })

  it('keeps rights_ok when the fingerprint is unchanged', async () => {
    const { client, created } = await seeded('rights_ok')
    expect((await updateVideoSourceCandidate(created.id, input({ note: '메모' }), CREATOR, client, fixedNow)).status).toBe('rights_ok')
  })

  it('returns a candidate whose stored fingerprint was already broken to candidate even if input matches', async () => {
    const { client, rows, created } = await seeded('approved')
    rows[0].rights_sha256 = 'b'.repeat(64)
    rows[0].approved_sha256 = 'b'.repeat(64)
    const updated = await updateVideoSourceCandidate(created.id, input(), CREATOR, client, fixedNow)
    expect(updated).toMatchObject({ status: 'candidate', approvedSha256: null, reviewedBy: null, rightsSha256: created.rightsSha256 })
  })

  it('refuses to change the source or source ID', async () => {
    const { client, created, calls } = await seeded()
    await expect(updateVideoSourceCandidate(created.id, input({ externalId: 'pexels-other' }), CREATOR, client, fixedNow)).rejects.toThrow('원천 ID는 바꿀 수 없습니다')
    await expect(updateVideoSourceCandidate(created.id, input({ sourceId: 'nasa', url: 'https://images.nasa.gov/x', licenseEvidenceUrl: 'https://www.nasa.gov/x', license: 'NASA-media-guidelines', useMode: 'overlay', rightsChecks: {} }), CREATOR, client, fixedNow)).rejects.toThrow('바꿀 수 없습니다')
    expect(calls.updates).toHaveLength(0)
  })

  it('refuses to edit a held candidate before reopening', async () => {
    const { client, created } = await seeded('held')
    await expect(updateVideoSourceCandidate(created.id, input({ note: 'x' }), CREATOR, client, fixedNow)).rejects.toThrow('재개한 뒤')
  })

  it('reports a concurrent write (0 rows) as a conflict', async () => {
    let writes = 0
    const { client, created } = await seeded('candidate', { beforeUpdate: rows => { writes += 1; rows[0].updated_at = `2026-12-12T09:00:0${writes}.000000+00:00` } })
    const attempt = updateVideoSourceCandidate(created.id, input({ note: '늦은 수정' }), CREATOR, client, fixedNow)
    await expect(attempt).rejects.toBeInstanceOf(VideoSourceConflict)
    await expect(updateVideoSourceCandidate(created.id, input({ note: '늦은 수정' }), CREATOR, client, fixedNow)).rejects.toThrow('다른 작업자가 먼저 고쳤습니다. 새로 읽으세요.')
  })

  it('reports a missing candidate and DB read failures distinctly', async () => {
    const db = fakeDb()
    await expect(updateVideoSourceCandidate('aaaaaaaa-aaaa-4aaa-8aaa-999999999999', input(), CREATOR, db.client, fixedNow)).rejects.toBeInstanceOf(VideoSourceNotFound)
    const broken = fakeDb({ selectError: { message: 'offline' } })
    await expect(updateVideoSourceCandidate('aaaaaaaa-aaaa-4aaa-8aaa-999999999999', input(), CREATOR, broken.client, fixedNow)).rejects.toBeInstanceOf(VideoSourceStoreError)
  })

  it('surfaces update failures as store errors', async () => {
    const { client, created } = await seeded('candidate', { updateError: { message: 'timeout' } })
    await expect(updateVideoSourceCandidate(created.id, input({ note: 'x' }), CREATOR, client, fixedNow)).rejects.toBeInstanceOf(VideoSourceStoreError)
  })
})

describe('decideVideoSourceCandidate', () => {
  it('screens then lets a different reviewer approve, binding the approval to the fingerprint', async () => {
    const { client, created, calls } = await seeded()
    const screened = await decideVideoSourceCandidate(created.id, 'screen', CREATOR, null, client, fixedNow)
    expect(screened.status).toBe('rights_ok')
    expect(calls.updates[0].filters).toEqual([['id', created.id], ['updated_at', T0]])
    const approved = await decideVideoSourceCandidate(created.id, 'approve', REVIEWER, '검수 계정 확인 완료', client, fixedNow)
    expect(approved).toMatchObject({ status: 'approved', reviewedBy: REVIEWER, approvedSha256: created.rightsSha256, decisionReason: '검수 계정 확인 완료', updatedAt: '2026-12-12T09:30:00.000Z' })
    expect(calls.updates[1].filters).toEqual([['id', created.id], ['updated_at', '2026-12-12T09:30:00.000Z']])
    expect(calls.updates[1].patch).not.toHaveProperty('rights_sha256')
  })

  it('refuses self-approval without writing', async () => {
    const { client, created, calls } = await seeded('rights_ok')
    await expect(decideVideoSourceCandidate(created.id, 'approve', CREATOR, null, client, fixedNow)).rejects.toThrow('등록자는 승인할 수 없습니다')
    expect(calls.updates).toHaveLength(0)
  })

  it('detects a stored row whose rights facts no longer match its fingerprint', async () => {
    const { client, rows, created, calls } = await seeded('rights_ok')
    rows[0].license_evidence_url = 'https://www.pexels.com/other-license/'
    await expect(decideVideoSourceCandidate(created.id, 'approve', REVIEWER, null, client, fixedNow)).rejects.toBeInstanceOf(VideoSourceIntegrityError)
    for (const action of ['screen', 'hold', 'reject'] as const) await expect(decideVideoSourceCandidate(created.id, action, REVIEWER, '열 글자 이상의 사유입니다', client, fixedNow)).rejects.toBeInstanceOf(VideoSourceIntegrityError)
    expect(calls.updates).toHaveLength(0)
  })

  it('lets a tampered approved row be reopened, which clears approval and rebinds the fingerprint', async () => {
    const { client, rows, created } = await seeded('approved')
    rows[0].words = ['surf', 'shark']
    const reopened = await decideVideoSourceCandidate(created.id, 'reopen', REVIEWER, '저장 내용이 승인 때와 다릅니다', client, fixedNow)
    expect(reopened).toMatchObject({ status: 'candidate', reviewedBy: null, approvedSha256: null })
    expect(reopened.rightsSha256).toBe(rightsFingerprint(normalizeCandidateInput(input({ words: ['surf', 'shark'] }))))
  })

  it('reports a concurrent decision as a conflict', async () => {
    const { client, created } = await seeded('candidate', { beforeUpdate: rows => { rows[0].updated_at = '2026-12-12T09:00:00.000000+00:00' } })
    await expect(decideVideoSourceCandidate(created.id, 'screen', CREATOR, null, client, fixedNow)).rejects.toThrow('다른 작업자가 먼저 고쳤습니다')
  })

  it('rejects malformed IDs, actors and actions before reading', async () => {
    const { client, created } = await seeded()
    await expect(decideVideoSourceCandidate('not-a-uuid', 'screen', CREATOR, null, client, fixedNow)).rejects.toThrow('후보 ID')
    await expect(decideVideoSourceCandidate(created.id, 'screen', '', null, client, fixedNow)).rejects.toThrow('작업자 계정')
    await expect(decideVideoSourceCandidate(created.id, 'publish' as never, CREATOR, null, client, fixedNow)).rejects.toThrow('알 수 없는 판정')
  })

  it('surfaces DB read failures', async () => {
    const db = fakeDb({ selectError: { message: 'offline' } })
    await expect(decideVideoSourceCandidate('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'screen', CREATOR, null, db.client, fixedNow)).rejects.toBeInstanceOf(VideoSourceStoreError)
  })
})
