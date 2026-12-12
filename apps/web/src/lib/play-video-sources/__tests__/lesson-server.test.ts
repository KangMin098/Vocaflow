// apps/web/src/lib/play-video-sources/__tests__/lesson-server.test.ts
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn(() => { throw new Error('테스트에서 실제 DB 를 쓰지 않는다') }) }))

import { rightsFingerprint } from '../fingerprint'
import type { LessonDraft } from '../lesson'
import {
  AUTO_WITHDRAW_REASON,
  LessonConflict,
  LessonForbidden,
  LessonIntegrityError,
  LessonNotFound,
  LessonStoreError,
  assertLessonWords,
  createLessonRevision,
  lessonFingerprint,
  listLessons,
  listPublishedOpenVideoLessons,
  publishLesson,
  reviewLesson,
  withdrawLesson,
  type LessonDb,
  type LessonQuery,
  type LessonStorageFile,
} from '../lesson-server'
import { normalizeCandidateInput, type CandidateInput } from '../model'
import { PLAY_VIDEO_SOURCES } from '../registry'

const CREATOR = '11111111-1111-4111-8111-111111111111'
const REVIEWER = '22222222-2222-4222-8222-222222222222'
const PUBLISHER = '33333333-3333-4333-8333-333333333333'
const CANDIDATE = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001'
const OTHER_CANDIDATE = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000002'
const T0 = '2026-12-12T00:00:00.000Z'
const fixedNow = { now: () => new Date('2026-12-13T09:30:00.000Z') }
const SHA_V = 'a'.repeat(64)
const SHA_P = 'b'.repeat(64)
const CREDITS = '“Daily Dweebs” (CC) Blender Foundation | studio.blender.org (https://studio.blender.org/projects/dailydweebs/). English narration and quiz added by everyEn Play.'
const V0_WORDS = ['apple', 'ball', 'big', 'cat', 'dog', 'hat', 'rabbit', 'red', 'sun']
const EVIDENCE = { kind: 'ai_review', model: 'claude-opus-5-5', checks: ['자막 시각이 장면과 맞음', '정답이 화면에 보임', '크레디트가 끝에 보임'], framesChecked: 120 }
const NOTE = '영상 전편과 장면 자막을 대조했습니다.'

type Row = Record<string, unknown>
type Err = { code?: string; message?: string }

function draft(change: (d: LessonDraft) => void = () => {}): LessonDraft {
  const d: LessonDraft = {
    slug: 'ov-daily-dweebs',
    titleKo: '강아지의 하루',
    media: {
      bucket: 'video', path: `play-open/ov-daily-dweebs/${SHA_V}.mp4`, sha256: SHA_V, bytes: 5_000_000, mime: 'video/mp4', durationSec: 60, width: 1280, height: 720,
      poster: { path: `play-open/ov-daily-dweebs/${SHA_P}.jpg`, sha256: SHA_P },
      original: { url: 'https://download.blender.org/demo/movies/dailydweebs.mp4', sha256: 'c'.repeat(64), bytes: 9_000_000 },
    },
    cues: [
      { id: 'c1', atSec: 0, endSec: 4, caption: 'The sun is up.', words: ['sun'], stop: { prompt: '무엇이 보여요?', choices: ['sun', 'cat', 'dog'], answer: 'sun' } },
      { id: 'c2', atSec: 4, endSec: 9, caption: 'A big rabbit sits.', words: ['big', 'rabbit'] },
      { id: 'c3', atSec: 9.5, endSec: 14, caption: 'He sees a red apple.', words: ['red', 'apple'], stop: { prompt: '무엇을 봤어요?', choices: ['apple', 'ball', 'hat'], answer: 'apple' } },
    ],
    credits: CREDITS,
  }
  change(d)
  return d
}

function candidateInput(change: Partial<CandidateInput> = {}): CandidateInput {
  return {
    sourceId: 'blender', externalId: 'blender-daily-dweebs', title: 'The Daily Dweebs (2017)', url: 'https://studio.blender.org/projects/dailydweebs/', mediaKind: 'video', useMode: 'overlay', durationSec: 60,
    license: 'CC-BY-4.0', licenseEvidenceUrl: 'https://studio.blender.org/terms-and-conditions', attribution: CREDITS,
    rightsChecks: Object.fromEntries(PLAY_VIDEO_SOURCES.blender.rightsChecks.map(c => [c.id, true])), ageBand: 'kids', kidFit: 'fit', vLevel: 0, words: ['dog'], ...change,
  }
}

/** 승인된(현재) 후보 행 — 권리 지문은 실제 함수로 계산한다. */
function candidateRow(id = CANDIDATE, change: Partial<CandidateInput> = {}, over: Row = {}): Row {
  const n = normalizeCandidateInput(candidateInput(change))
  const sha = rightsFingerprint(n)
  return {
    id, source_id: n.sourceId, external_id: n.externalId, title: n.title, series: n.series, url: n.url, media_kind: n.mediaKind, use_mode: n.useMode, duration_sec: n.durationSec,
    license: n.license, license_evidence_url: n.licenseEvidenceUrl, attribution: n.attribution, rights_checks: n.rightsChecks, age_band: n.ageBand, kid_fit: n.kidFit, v_level: n.vLevel, words: n.words,
    status: 'approved', note: null, rights_sha256: sha, created_by: CREATOR, reviewed_by: REVIEWER, approved_sha256: sha, decision_reason: null, created_at: T0, updated_at: T0, ...over,
  }
}

interface FakeOptions {
  selectError?: Partial<Record<string, Err>>
  insertError?: Err
  /** n번째(1부터) update 호출이 실패하는가 — 테스트 도중 바꿀 수 있다 */
  failUpdate?: (n: number) => boolean
  beforeUpdate?: (tables: Record<string, Row[]>) => void
  files?: Record<string, LessonStorageFile[]>
  listError?: boolean
  /** 발행 DB 함수가 (상태를 바꾸기 전에) 이 오류로 실패한다 — 트랜잭션이라 아무것도 바뀌지 않는다 */
  rpcError?: Err
  beforeRpc?: (tables: Record<string, Row[]>) => void
}
/** 가짜 DB 시계(발행 함수의 clock_timestamp) */
const DB_NOW = '2026-12-13T09:45:00.000Z'

function fakeDb(options: FakeOptions = {}) {
  const tables: Record<string, Row[]> = {
    play_open_video_lessons: [],
    play_video_sources: [candidateRow()],
    dictionary_kid_core: V0_WORDS.map(word => ({ word, kid_v_level: 0 })),
    shared_dictionary: V0_WORDS.map(word => ({ word, kid_safe: true })),
  }
  const files: Record<string, LessonStorageFile[]> = options.files ?? { 'play-open/ov-daily-dweebs': [{ name: `${SHA_V}.mp4`, metadata: { size: 5_000_000 } }, { name: `${SHA_P}.jpg`, metadata: { size: 1000 } }] }
  const calls = { inserts: [] as Row[], updates: [] as { table: string; patch: Row; filters: [string, unknown][] }[], selects: [] as { table: string; order?: [string, { ascending: boolean }]; limit?: number }[], lists: [] as [string, { search: string }][], rpcs: [] as { fn: string; args: Row }[] }
  let seq = 0, updateCount = 0
  const match = (row: Row, filters: [string, unknown][]) => filters.every(([c, v]) => Array.isArray(v) ? v.includes(row[c]) : row[c] === v)
  function query(table: string, kind: 'select' | 'insert' | 'update', payload?: Row): LessonQuery {
    const filters: [string, unknown][] = []
    const log: { table: string; order?: [string, { ascending: boolean }]; limit?: number } = { table }
    let limit: number | undefined
    async function run(): Promise<{ data: Row[] | null; error: Err | null }> {
      const rows = tables[table]
      if (!rows) throw new Error(`unexpected table ${table}`)
      if (kind === 'select') {
        calls.selects.push(log)
        const err = options.selectError?.[table]
        if (err) return { data: null, error: err }
        const found = rows.filter(r => match(r, filters)).map(r => structuredClone(r))
        return { data: limit === undefined ? found : found.slice(0, limit), error: null }
      }
      if (kind === 'insert') {
        calls.inserts.push(structuredClone(payload!))
        if (options.insertError) return { data: null, error: options.insertError }
        seq += 1
        const row = { reviewed_by: null, reviewed_at: null, review_note: null, review_evidence: null, reviewed_lesson_sha256: null, published_by: null, published_at: null, withdrawn_by: null, withdrawn_at: null, withdraw_reason: null, ...structuredClone(payload!), id: `bbbbbbbb-bbbb-4bbb-8bbb-${String(seq).padStart(12, '0')}` }
        rows.push(row)
        return { data: [structuredClone(row)], error: null }
      }
      options.beforeUpdate?.(tables)
      updateCount += 1
      calls.updates.push({ table, patch: structuredClone(payload!), filters: [...filters] })
      if (options.failUpdate?.(updateCount)) return { data: null, error: { code: 'XX000', message: 'boom' } }
      const hit = rows.filter(r => match(r, filters))
      for (const r of hit) Object.assign(r, structuredClone(payload!))
      return { data: hit.map(r => structuredClone(r)), error: null }
    }
    const q: LessonQuery = {
      select: () => q,
      eq: (column, value) => { filters.push([column, value]); return q },
      in: (column, values) => { filters.push([column, [...values]]); return q },
      order: (column, opts) => { log.order = [column, opts]; return q },
      limit: count => { limit = count; log.limit = count; return q },
      maybeSingle: () => run().then(r => ({ data: r.data?.[0] ?? null, error: r.error })),
      single: () => run().then(r => ({ data: r.data?.[0] ?? null, error: r.error })),
      then: (resolve, reject) => run().then(resolve, reject),
    }
    return q
  }
  /** play_open_video_lesson_publish 흉내 — 확인을 모두 마친 뒤에만 두 행을 함께 바꾼다(전부 아니면 전무). */
  async function rpc(fn: string, args: Row): Promise<{ data: Row | null; error: Err | null }> {
    calls.rpcs.push({ fn, args: structuredClone(args) })
    if (fn !== 'play_open_video_lesson_publish') throw new Error(`unexpected rpc ${fn}`)
    options.beforeRpc?.(tables)
    if (options.rpcError) return { data: null, error: options.rpcError }
    const rows = tables.play_open_video_lessons
    const cur = rows.find(r => r.id === args.p_id)
    if (!cur) return { data: null, error: { code: 'P0002', message: 'lesson not found' } }
    if (cur.updated_at !== args.p_expected_updated_at) return { data: null, error: { code: '40001', message: 'stale lesson' } }
    if (cur.status !== 'approved' || cur.reviewed_lesson_sha256 !== cur.lesson_sha256) return { data: null, error: { code: '22023', message: 'lesson is not approved' } }
    for (const r of rows.filter(r => r.slug === cur.slug && r.status === 'published' && r.id !== cur.id)) {
      Object.assign(r, { status: 'withdrawn', withdrawn_by: args.p_actor, withdrawn_at: DB_NOW, withdraw_reason: args.p_auto_reason, updated_at: DB_NOW })
    }
    Object.assign(cur, { status: 'published', published_by: args.p_actor, published_at: DB_NOW, updated_at: DB_NOW })
    return { data: structuredClone(cur), error: null }
  }
  const client: LessonDb = {
    from: table => ({ select: () => query(table, 'select'), insert: row => query(table, 'insert', row), update: patch => query(table, 'update', patch) }),
    rpc,
    storage: {
      from: bucket => {
        if (bucket !== 'video') throw new Error(`unexpected bucket ${bucket}`)
        return {
          list: async (dir, opts) => {
            calls.lists.push([dir, opts])
            if (options.listError) return { data: null, error: { message: 'storage down' } }
            return { data: (files[dir] ?? []).filter(f => f.name.includes(opts.search)), error: null }
          },
          getPublicUrl: path => ({ data: { publicUrl: `https://cdn.test/storage/v1/object/public/video/${path}` } }),
        }
      },
    },
  }
  const lessons = () => tables.play_open_video_lessons
  return { client, tables, calls, lessons }
}

async function created(db = fakeDb(), d = draft()) {
  return createLessonRevision(d, CANDIDATE, CREATOR, db.client, fixedNow)
}
async function approved(db = fakeDb()) {
  const lesson = await created(db)
  return reviewLesson(lesson.id, 'approve', REVIEWER, NOTE, EVIDENCE, db.client, fixedNow)
}

describe('lessonFingerprint', () => {
  it('is stable, normalizes input and binds candidate + rights SHA', () => {
    const base = lessonFingerprint(draft(), CANDIDATE, 'f'.repeat(64))
    expect(base).toMatch(/^[a-f0-9]{64}$/)
    expect(lessonFingerprint(draft(d => { d.cues[1].words = ['BIG', 'rabbit'] ; d.titleKo = ' 강아지의 하루 ' }), CANDIDATE, 'f'.repeat(64))).toBe(base)
    expect(lessonFingerprint(draft(d => { d.cues[1].caption = 'A big rabbit runs.' }), CANDIDATE, 'f'.repeat(64))).not.toBe(base)
    expect(lessonFingerprint(draft(), OTHER_CANDIDATE, 'f'.repeat(64))).not.toBe(base)
    expect(lessonFingerprint(draft(), CANDIDATE, 'e'.repeat(64))).not.toBe(base)
  })

  it('does not depend on object key order', () => {
    const d = draft()
    const reordered = JSON.parse(JSON.stringify({ credits: d.credits, cues: d.cues, media: { ...d.media, original: d.media.original }, titleKo: d.titleKo, slug: d.slug }))
    expect(lessonFingerprint(reordered, CANDIDATE, 'f'.repeat(64))).toBe(lessonFingerprint(d, CANDIDATE, 'f'.repeat(64)))
  })
})

describe('assertLessonWords', () => {
  it('lists every word outside V0 core or kid_safe', async () => {
    const db = fakeDb()
    db.tables.dictionary_kid_core.push({ word: 'moon', kid_v_level: 1 })
    db.tables.shared_dictionary.push({ word: 'moon', kid_safe: true }, { word: 'zebra', kid_safe: false })
    db.tables.dictionary_kid_core.push({ word: 'zebra', kid_v_level: 0 })
    await expect(assertLessonWords(['sun', 'moon', 'zebra', 'ghost'], db.client)).rejects.toThrow('V0 핵심 사전에 없음: moon, ghost / kid_safe 아님: zebra, ghost')
    await expect(assertLessonWords(['sun', 'dog'], db.client)).resolves.toBeUndefined()
  })

  it('never passes on a dictionary read error', async () => {
    await expect(assertLessonWords(['sun'], fakeDb({ selectError: { shared_dictionary: { message: 'down' } } }).client)).rejects.toBeInstanceOf(LessonStoreError)
    await expect(assertLessonWords(['sun'], fakeDb({ selectError: { dictionary_kid_core: { message: 'down' } } }).client)).rejects.toBeInstanceOf(LessonStoreError)
  })
})

describe('createLessonRevision', () => {
  it('stores an in_review revision bound to the candidate rights SHA with a server-computed fingerprint', async () => {
    const db = fakeDb()
    const lesson = await created(db)
    const candidateSha = db.tables.play_video_sources[0].rights_sha256 as string
    expect(lesson).toMatchObject({ slug: 'ov-daily-dweebs', revision: 1, status: 'in_review', createdBy: CREATOR, candidateId: CANDIDATE, candidateRightsSha256: candidateSha })
    expect(lesson.lessonSha256).toBe(lessonFingerprint(draft(), CANDIDATE, candidateSha))
    expect(db.calls.inserts[0]).toMatchObject({ status: 'in_review', created_by: CREATOR, updated_at: '2026-12-13T09:30:00.000Z' })
    const second = await created(db)
    expect(second.revision).toBe(2)
  })

  it('accepts the candidate ID in upper case but stores it normalized', async () => {
    const db = fakeDb()
    const lesson = await createLessonRevision(draft(), CANDIDATE.toUpperCase(), CREATOR, db.client, fixedNow)
    expect(lesson.candidateId).toBe(CANDIDATE)
  })

  it('rejects candidates that are not approved, stale, tampered, missing or the wrong kind', async () => {
    const cases: [string, Row, RegExp | string][] = [
      ['rights_ok', { status: 'rights_ok', approved_sha256: null }, '승인 상태가 아님'],
      ['stale approval', { approved_sha256: 'd'.repeat(64) }, '승인 뒤 권리 내용이 바뀜'],
      ['tampered columns', { attribution: `${CREDITS} edited` }, '권리 지문이 현재 내용과 다름'],
    ]
    for (const [, over, message] of cases) {
      const db = fakeDb()
      Object.assign(db.tables.play_video_sources[0], over)
      await expect(created(db, draft(d => { d.credits = String(db.tables.play_video_sources[0].attribution) }))).rejects.toThrow(message)
      expect(db.calls.inserts).toHaveLength(0)
    }
    const missing = fakeDb()
    missing.tables.play_video_sources = []
    await expect(created(missing)).rejects.toBeInstanceOf(LessonNotFound)
  })

  it('rejects a footage-only candidate (Pexels)', async () => {
    const db = fakeDb()
    const pexels = candidateRow(CANDIDATE, { sourceId: 'pexels', externalId: 'pexels-dog-1', url: 'https://www.pexels.com/video/dog-1/', useMode: 'footage', license: 'Pexels-License', licenseEvidenceUrl: 'https://www.pexels.com/license/', attribution: CREDITS, rightsChecks: Object.fromEntries(PLAY_VIDEO_SOURCES.pexels.rightsChecks.map(c => [c.id, true])) })
    db.tables.play_video_sources = [pexels]
    await expect(created(db)).rejects.toThrow('원본 그대로·학습판 덧입히기로만')
    expect(db.calls.inserts).toHaveLength(0)
  })

  it('requires credits to equal the candidate attribution exactly', async () => {
    const db = fakeDb()
    await expect(created(db, draft(d => { d.credits = `${CREDITS}.` }))).rejects.toThrow('크레디트가 승인된 후보의 출처 표기와 글자 그대로 같아야 합니다')
    expect(db.calls.inserts).toHaveLength(0)
  })

  it('runs the V0 · kid_safe word gate over cue words and choices', async () => {
    const db = fakeDb()
    db.tables.shared_dictionary = db.tables.shared_dictionary.map(r => (r.word === 'hat' ? { ...r, kid_safe: false } : r))
    await expect(created(db)).rejects.toThrow('kid_safe 아님: hat')
    expect(db.calls.inserts).toHaveLength(0)
  })

  it('rejects a slug already bound to a different candidate', async () => {
    const db = fakeDb()
    db.tables.play_video_sources.push(candidateRow(OTHER_CANDIDATE, { externalId: 'blender-other' }))
    await created(db)
    await expect(createLessonRevision(draft(), OTHER_CANDIDATE, CREATOR, db.client, fixedNow)).rejects.toBeInstanceOf(LessonConflict)
    expect(db.calls.inserts).toHaveLength(1)
  })

  it('reports revision races and DB errors without claiming success', async () => {
    await expect(created(fakeDb({ insertError: { code: '23505' } }))).rejects.toBeInstanceOf(LessonConflict)
    await expect(created(fakeDb({ insertError: { code: '500' } }))).rejects.toBeInstanceOf(LessonStoreError)
    await expect(created(fakeDb({ selectError: { play_video_sources: { message: 'down' } } }))).rejects.toBeInstanceOf(LessonStoreError)
  })

  it('rejects invalid drafts and actors before any DB access', async () => {
    const db = fakeDb()
    await expect(createLessonRevision(draft(d => { d.cues[1].atSec = 3 }), CANDIDATE, CREATOR, db.client)).rejects.toThrow('겹침')
    await expect(createLessonRevision(draft(), CANDIDATE, 'not-a-uuid', db.client)).rejects.toThrow('작업자 계정')
    expect(db.calls.selects).toHaveLength(0)
  })
})

describe('reviewLesson', () => {
  it('forbids the creator from reviewing their own lesson', async () => {
    const db = fakeDb()
    const lesson = await created(db)
    await expect(reviewLesson(lesson.id, 'approve', CREATOR, NOTE, EVIDENCE, db.client)).rejects.toThrow(LessonForbidden)
    await expect(reviewLesson(lesson.id, 'approve', CREATOR, NOTE, EVIDENCE, db.client)).rejects.toThrow('제작자는 검수할 수 없습니다')
    expect(db.calls.updates).toHaveLength(0)
  })

  it('binds an independent approval to the stored fingerprint with normalized evidence', async () => {
    const db = fakeDb()
    const lesson = await created(db)
    const out = await reviewLesson(lesson.id, 'approve', REVIEWER, `  ${NOTE}  `, { ...EVIDENCE, checks: [...EVIDENCE.checks, '  ', ' 보기 셋이 서로 다름 '] }, db.client, fixedNow)
    expect(out).toMatchObject({ status: 'approved', reviewedBy: REVIEWER, reviewNote: NOTE, reviewedLessonSha256: lesson.lessonSha256, reviewedAt: '2026-12-13T09:30:00.000Z' })
    expect(out.reviewEvidence).toEqual({ kind: 'ai_review', model: 'claude-opus-5-5', checks: [...EVIDENCE.checks, '보기 셋이 서로 다름'], framesChecked: 120 })
    expect(db.calls.updates[0].filters).toEqual([['id', lesson.id], ['updated_at', lesson.updatedAt]])
  })

  it('records a rejection the same way (status rejected)', async () => {
    const db = fakeDb()
    const lesson = await created(db)
    const out = await reviewLesson(lesson.id, 'reject', REVIEWER, '3번 자막이 장면보다 늦게 나옵니다.', { kind: 'human_review', checks: ['자막 시각', '정답 화면', '크레디트'] }, db.client, fixedNow)
    expect(out.status).toBe('rejected')
    expect(out.reviewEvidence).toEqual({ kind: 'human_review', checks: ['자막 시각', '정답 화면', '크레디트'] })
  })

  it('validates note and evidence', async () => {
    const db = fakeDb()
    const lesson = await created(db)
    await expect(reviewLesson(lesson.id, 'approve', REVIEWER, '짧음', EVIDENCE, db.client)).rejects.toThrow('검수 메모은(는) 10~4000자')
    await expect(reviewLesson(lesson.id, 'approve', REVIEWER, NOTE, { ...EVIDENCE, checks: ['하나', '둘'] }, db.client)).rejects.toThrow('확인 항목은 3~30개')
    await expect(reviewLesson(lesson.id, 'approve', REVIEWER, NOTE, { kind: 'ai_review', checks: EVIDENCE.checks }, db.client)).rejects.toThrow('AI 검수는 실제 모델 이름')
    await expect(reviewLesson(lesson.id, 'approve', REVIEWER, NOTE, { kind: 'human', checks: EVIDENCE.checks }, db.client)).rejects.toThrow('검수 종류')
    await expect(reviewLesson(lesson.id, 'approve', REVIEWER, NOTE, { ...EVIDENCE, framesChecked: -1 }, db.client)).rejects.toThrow('본 프레임 수')
    await expect(reviewLesson(lesson.id, 'publish' as 'approve', REVIEWER, NOTE, EVIDENCE, db.client)).rejects.toThrow('검수 판정')
    expect(db.calls.updates).toHaveLength(0)
  })

  it('refuses a lesson whose stored content no longer matches its fingerprint', async () => {
    const db = fakeDb()
    const lesson = await created(db)
    const row = db.lessons()[0]
    row.cues = (row.cues as Row[]).map((c, i) => (i === 1 ? { ...c, caption: 'A big rabbit runs.' } : c))
    await expect(reviewLesson(lesson.id, 'approve', REVIEWER, NOTE, EVIDENCE, db.client)).rejects.toBeInstanceOf(LessonIntegrityError)
    row.cues = 'broken'
    await expect(reviewLesson(lesson.id, 'approve', REVIEWER, NOTE, EVIDENCE, db.client)).rejects.toBeInstanceOf(LessonIntegrityError)
    expect(db.calls.updates).toHaveLength(0)
  })

  it('only reviews lessons in review and reports concurrent writes as conflicts', async () => {
    const db = fakeDb()
    const lesson = await approved(db)
    await expect(reviewLesson(lesson.id, 'reject', REVIEWER, NOTE, EVIDENCE, db.client)).rejects.toThrow('검수 대기 상태에서만')
    const raced = fakeDb({ beforeUpdate: tables => { tables.play_open_video_lessons[0].updated_at = '2026-12-13T10:00:00.000Z' } })
    const fresh = await created(raced)
    await expect(reviewLesson(fresh.id, 'approve', REVIEWER, NOTE, EVIDENCE, raced.client)).rejects.toBeInstanceOf(LessonConflict)
    await expect(reviewLesson('bbbbbbbb-bbbb-4bbb-8bbb-999999999999', 'approve', REVIEWER, NOTE, EVIDENCE, db.client)).rejects.toBeInstanceOf(LessonNotFound)
  })
})

describe('publishLesson', () => {
  it('re-checks everything and publishes an approved lesson', async () => {
    const db = fakeDb()
    const lesson = await approved(db)
    const out = await publishLesson(lesson.id, PUBLISHER, db.client)
    expect(out).toMatchObject({ status: 'published', publishedBy: PUBLISHER, publishedAt: DB_NOW })
    expect(db.calls.lists).toEqual([['play-open/ov-daily-dweebs', { search: `${SHA_V}.mp4`, limit: 10 }], ['play-open/ov-daily-dweebs', { search: `${SHA_P}.jpg`, limit: 10 }]])
    // 상태 전이는 DB 함수 한 번 — 직접 update 로 제공 상태를 쓰지 않는다
    expect(db.calls.rpcs).toEqual([{ fn: 'play_open_video_lesson_publish', args: { p_id: lesson.id, p_actor: PUBLISHER, p_expected_updated_at: lesson.updatedAt, p_auto_reason: AUTO_WITHDRAW_REASON } }])
    expect(db.calls.updates.some(u => u.patch.status === 'published')).toBe(false)
  })

  it('withdraws the previously published revision of the same slug before publishing', async () => {
    const db = fakeDb()
    const first = await approved(db)
    await publishLesson(first.id, PUBLISHER, db.client)
    const second = await created(db, draft(d => { d.cues[1].caption = 'A big rabbit hops.'; d.cues[1].words = ['big', 'rabbit'] }))
    await reviewLesson(second.id, 'approve', REVIEWER, NOTE, EVIDENCE, db.client, fixedNow)
    const out = await publishLesson(second.id, PUBLISHER, db.client)
    expect(out.status).toBe('published')
    const old = db.lessons().find(r => r.id === first.id)!
    expect(old).toMatchObject({ status: 'withdrawn', withdrawn_by: PUBLISHER, withdraw_reason: AUTO_WITHDRAW_REASON })
    expect(AUTO_WITHDRAW_REASON.length).toBeGreaterThanOrEqual(10)
    expect(db.lessons().filter(r => r.status === 'published').map(r => r.id)).toEqual([second.id])
  })

  it('a failed publish transaction leaves the previously published revision serving', async () => {
    const options: FakeOptions = {}
    const db = fakeDb(options)
    const first = await approved(db)
    await publishLesson(first.id, PUBLISHER, db.client)
    const second = await created(db)
    await reviewLesson(second.id, 'approve', REVIEWER, NOTE, EVIDENCE, db.client, fixedNow)
    options.rpcError = { code: 'XX000', message: 'boom' }
    await expect(publishLesson(second.id, PUBLISHER, db.client)).rejects.toThrow('아무것도 바뀌지 않았습니다')
    expect(db.lessons().find(r => r.id === first.id)).toMatchObject({ status: 'published', withdrawn_by: null, withdraw_reason: null })
    expect(db.lessons().find(r => r.id === second.id)!.status).toBe('approved')
  })

  it('maps DB function errors: stale read → conflict, unique race → conflict, gone → not found, not approved', async () => {
    const raced = fakeDb({ beforeRpc: tables => { tables.play_open_video_lessons[0].updated_at = '2026-12-13T10:00:00.000Z' } })
    const a = await approved(raced)
    await expect(publishLesson(a.id, PUBLISHER, raced.client)).rejects.toBeInstanceOf(LessonConflict)
    expect(raced.lessons()[0].status).toBe('approved')

    const unique = fakeDb({ rpcError: { code: '23505', message: 'dup' } })
    const b = await approved(unique)
    await expect(publishLesson(b.id, PUBLISHER, unique.client)).rejects.toBeInstanceOf(LessonConflict)

    const gone = fakeDb({ beforeRpc: tables => { tables.play_open_video_lessons.length = 0 } })
    const c = await approved(gone)
    await expect(publishLesson(c.id, PUBLISHER, gone.client)).rejects.toBeInstanceOf(LessonNotFound)

    const flipped = fakeDb({ beforeRpc: tables => { tables.play_open_video_lessons[0].status = 'rejected' } })
    const d = await approved(flipped)
    await expect(publishLesson(d.id, PUBLISHER, flipped.client)).rejects.toThrow('검수 통과 상태에서만')
  })

  it('refuses a DB function result that is not this lesson in published state', async () => {
    const db = fakeDb()
    const lesson = await approved(db)
    const real = db.client.rpc
    db.client.rpc = async () => ({ data: { id: lesson.id, status: 'approved' }, error: null })
    await expect(publishLesson(lesson.id, PUBLISHER, db.client)).rejects.toBeInstanceOf(LessonStoreError)
    db.client.rpc = real
  })

  it('refuses when the candidate was edited after approval (re-opened or re-approved with new rights)', async () => {
    const reopened = fakeDb()
    const a = await approved(reopened)
    Object.assign(reopened.tables.play_video_sources[0], { status: 'candidate', approved_sha256: null })
    await expect(publishLesson(a.id, PUBLISHER, reopened.client)).rejects.toThrow('승인 상태가 아님')

    const reapproved = fakeDb()
    const b = await approved(reapproved)
    const edited = candidateRow(CANDIDATE, { words: ['dog', 'cat'] })
    reapproved.tables.play_video_sources = [edited]
    expect(edited.rights_sha256).not.toBe(b.candidateRightsSha256)
    await expect(publishLesson(b.id, PUBLISHER, reapproved.client)).rejects.toThrow('수업을 만든 뒤 후보 권리 내용이 바뀜')
    expect(reapproved.lessons()[0].status).toBe('approved')
  })

  it('re-runs the word gate at publish time', async () => {
    const db = fakeDb()
    const lesson = await approved(db)
    db.tables.dictionary_kid_core = db.tables.dictionary_kid_core.map(r => (r.word === 'ball' ? { ...r, kid_v_level: 2 } : r))
    await expect(publishLesson(lesson.id, PUBLISHER, db.client)).rejects.toThrow('V0 핵심 사전에 없음: ball')
  })

  it('requires the video and poster files in the video bucket (size checked for video)', async () => {
    const noVideo = fakeDb({ files: { 'play-open/ov-daily-dweebs': [{ name: `${SHA_P}.jpg` }] } })
    const a = await approved(noVideo)
    await expect(publishLesson(a.id, PUBLISHER, noVideo.client)).rejects.toThrow('영상 파일이 저장소에 없습니다')
    const noPoster = fakeDb({ files: { 'play-open/ov-daily-dweebs': [{ name: `${SHA_V}.mp4`, metadata: { size: 5_000_000 } }] } })
    const b = await approved(noPoster)
    await expect(publishLesson(b.id, PUBLISHER, noPoster.client)).rejects.toThrow('포스터 파일이 저장소에 없습니다')
    const wrongSize = fakeDb({ files: { 'play-open/ov-daily-dweebs': [{ name: `${SHA_V}.mp4`, metadata: { size: 4 } }, { name: `${SHA_P}.jpg` }] } })
    const c = await approved(wrongSize)
    await expect(publishLesson(c.id, PUBLISHER, wrongSize.client)).rejects.toThrow('영상 파일 크기가 기록과 다릅니다')
    const down = fakeDb({ listError: true })
    const d = await approved(down)
    await expect(publishLesson(d.id, PUBLISHER, down.client)).rejects.toBeInstanceOf(LessonStoreError)
    for (const db of [noVideo, noPoster, wrongSize, down]) expect(db.lessons()[0].status).toBe('approved')
  })

  it('only publishes approved lessons whose review is bound to the current fingerprint', async () => {
    const db = fakeDb()
    const inReview = await created(db)
    await expect(publishLesson(inReview.id, PUBLISHER, db.client)).rejects.toThrow('검수 통과 상태에서만')
    const other = fakeDb()
    const lesson = await approved(other)
    other.lessons()[0].reviewed_lesson_sha256 = 'f'.repeat(64)
    await expect(publishLesson(lesson.id, PUBLISHER, other.client)).rejects.toBeInstanceOf(LessonIntegrityError)
  })
})

describe('withdrawLesson', () => {
  it('withdraws only published lessons with a 10~2000 char reason and keeps the row', async () => {
    const db = fakeDb()
    const lesson = await approved(db)
    await expect(withdrawLesson(lesson.id, PUBLISHER, '자막 오류를 발견했습니다.', db.client, fixedNow)).rejects.toThrow('제공 중인 수업만')
    await publishLesson(lesson.id, PUBLISHER, db.client)
    await expect(withdrawLesson(lesson.id, PUBLISHER, '짧다', db.client, fixedNow)).rejects.toThrow('중지 사유은(는) 10~2000자')
    const out = await withdrawLesson(lesson.id, PUBLISHER, '  자막 오류를 발견했습니다.  ', db.client, fixedNow)
    expect(out).toMatchObject({ status: 'withdrawn', withdrawnBy: PUBLISHER, withdrawReason: '자막 오류를 발견했습니다.', publishedBy: PUBLISHER })
    expect(db.lessons()).toHaveLength(1)
  })
})

describe('listLessons', () => {
  it('reads the latest 200 revisions and throws on DB error', async () => {
    const db = fakeDb()
    await created(db)
    const list = await listLessons(db.client)
    expect(list).toHaveLength(1)
    expect(db.calls.selects.at(-1)).toMatchObject({ table: 'play_open_video_lessons', order: ['updated_at', { ascending: false }], limit: 200 })
    await expect(listLessons(fakeDb({ selectError: { play_open_video_lessons: { message: 'down' } } }).client)).rejects.toBeInstanceOf(LessonStoreError)
  })
})

describe('listPublishedOpenVideoLessons', () => {
  async function publishedDb() {
    const db = fakeDb()
    const lesson = await approved(db)
    await publishLesson(lesson.id, PUBLISHER, db.client)
    return { db, lesson }
  }

  it('returns valid published lessons with public URLs and the source name', async () => {
    const { db, lesson } = await publishedDb()
    const out = await listPublishedOpenVideoLessons(db.client)
    expect(out).toEqual([{
      id: lesson.id, slug: 'ov-daily-dweebs', revision: 1, titleKo: '강아지의 하루', sourceName: 'Blender Studio Open Movies',
      videoUrl: `https://cdn.test/storage/v1/object/public/video/play-open/ov-daily-dweebs/${SHA_V}.mp4`,
      posterUrl: `https://cdn.test/storage/v1/object/public/video/play-open/ov-daily-dweebs/${SHA_P}.jpg`,
      durationSec: 60, cues: draft().cues, credits: CREDITS, lessonSha256: lesson.lessonSha256,
    }])
  })

  it('silently excludes rows whose bindings broke, keeping the good ones', async () => {
    const { db } = await publishedDb()
    db.tables.play_video_sources.push(candidateRow(OTHER_CANDIDATE, { externalId: 'blender-other' }))
    const good = db.lessons()[0]
    const clone = (id: string, over: Row) => ({ ...structuredClone(good), id, ...over })
    db.lessons().push(
      clone('bbbbbbbb-bbbb-4bbb-8bbb-0000000000a1', { reviewed_lesson_sha256: 'f'.repeat(64) }),
      clone('bbbbbbbb-bbbb-4bbb-8bbb-0000000000a2', { title_ko: '바뀐 제목' }),
      clone('bbbbbbbb-bbbb-4bbb-8bbb-0000000000a3', { candidate_id: 'aaaaaaaa-aaaa-4aaa-8aaa-00000000ffff' }),
      clone('bbbbbbbb-bbbb-4bbb-8bbb-0000000000a4', { cues: [{ id: 'x' }] }),
      clone('bbbbbbbb-bbbb-4bbb-8bbb-0000000000a5', { candidate_id: OTHER_CANDIDATE }),
    )
    const out = await listPublishedOpenVideoLessons(db.client)
    expect(out.map(l => l.id)).toEqual([good.id])
  })

  it('excludes a lesson once its candidate approval is no longer current', async () => {
    const { db } = await publishedDb()
    db.tables.play_video_sources[0].approved_sha256 = 'd'.repeat(64)
    expect(await listPublishedOpenVideoLessons(db.client)).toEqual([])
  })

  it('throws on DB read errors instead of returning an empty list', async () => {
    const { db } = await publishedDb()
    const lessonsDown = fakeDb({ selectError: { play_open_video_lessons: { message: 'down' } } })
    await expect(listPublishedOpenVideoLessons(lessonsDown.client)).rejects.toBeInstanceOf(LessonStoreError)
    const sourcesDown = fakeDb({ selectError: { play_video_sources: { message: 'down' } } })
    sourcesDown.tables.play_open_video_lessons = db.lessons()
    await expect(listPublishedOpenVideoLessons(sourcesDown.client)).rejects.toBeInstanceOf(LessonStoreError)
    expect(await listPublishedOpenVideoLessons(fakeDb().client)).toEqual([])
  })
})
