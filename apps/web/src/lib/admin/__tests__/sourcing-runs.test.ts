// apps/web/src/lib/admin/__tests__/sourcing-runs.test.ts
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import {
  attachLiveStatus,
  committedBookIds,
  interpretRequest,
  isSafeRunId,
  normalizeSourcingRun,
  safeHttpUrl,
  sortRunIds,
} from '../sourcing-runs'

vi.mock('server-only', () => ({}))

const ID = '44f43a01-0e53-4200-baa6-c5f694f336c6'
const request = {
  utterance: '판타지 3권',
  kind: 'book',
  genres: ['fantasy'],
  audience: 'teen',
  level: { vLevelMin: null, vLevelMax: 8 },
  rank: 'popularity',
  count: 3,
  sources: 'auto',
  rights: { market: ['KR', 'US'], commercial: true, derivatives: true, allowShareAlike: false },
  exclude: { alreadyInLibrary: true, authors: [], titles: [] },
  after: 'enqueue',
}
const candidates = {
  generated_at: '2026-12-03T22:54:10Z',
  sources: [{ source: 'gutenberg', status: 'error', fetched: 0, reason: 'HTTP 503' }],
  ranked: [],
  held: [{
    key: 'princess of mars|burroughs', title: 'A Princess of Mars', author: 'Burroughs', score: 0.9,
    text_edition: { source_url: 'https://standardebooks.org/x' },
    rights: { us: 'free', kr: 'unknown', licenseClass: 'pd', verdict: 'hold', reasons: ['사망연도 모름'] },
    license: 'PD-US',
  }],
  already_owned: [{ key: 'alice|carroll', title: 'Alice', owned_as: 'library_books:ready' }],
}
const selection = {
  picks: [{ key: 'princess of mars|burroughs', why: '1권', rights_basis: { author: 'Burroughs', author_death_year: 1950, death_year_source_url: 'javascript:alert(1)', license: 'PD-US', source_url: 'https://standardebooks.org/x' }, cautions: ['폭력'] }],
  runners_up: [{ key: 'x|y', title: 'X', reason: '7권' }],
  overrode_rank: true,
  override_reason: '시리즈 1권',
}
const commit = { committed_at: '2026-12-03T22:55Z', books: [{ key: 'princess of mars|burroughs', title: 'A Princess of Mars', book_id: ID, state: '기존(queued)' }] }
const status = { checked_at: '2026-12-03T23:57Z', books: [{ id: ID, status: 'ready', chapter_count: 28, word_count: 66095, book_v_level: 8 }] }

describe('sourcing-runs', () => {
  it('rejects unsafe run ids', () => {
    for (const bad of ['..', '../x', 'a/b', 'a\b', '.hidden', '', 'x'.repeat(81), 5]) expect(isSafeRunId(bad)).toBe(false)
    expect(isSafeRunId('20261204-fantasy-teen')).toBe(true)
    expect(sortRunIds(['20261203-a', '..', '20261204-b'])).toEqual(['20261204-b', '20261203-a'])
  })

  it('normalizes a full run', () => {
    const run = normalizeSourcingRun({
      id: 'r1',
      files: {
        'request.json': JSON.stringify(request),
        'candidates.json': JSON.stringify(candidates),
        'selection.json': JSON.stringify(selection),
        'commit.json': JSON.stringify(commit),
        'status.json': JSON.stringify(status),
        'report.md': '# 보고',
      },
    })
    expect(run.missing).toEqual([])
    expect(run.utterance).toBe('판타지 3권')
    expect(run.interpreted).toContainEqual({ label: 'V-Level', value: '…–8' })
    expect(run.interpreted).toContainEqual({ label: '권리', value: 'KR+US · 상업 이용 · 변경 허용 · 동일조건 제외' })
    expect(run.candidates.map((c) => c.bucket)).toEqual(['held', 'owned'])
    expect(run.candidates[0]).toMatchObject({ verdict: 'hold', reasons: ['사망연도 모름'], rights: { us: 'free', kr: 'unknown', license: 'PD-US', evidenceUrl: 'https://standardebooks.org/x' } })
    expect(run.selection?.picks[0]).toMatchObject({ title: 'A Princess of Mars', authorDeathYear: 1950, evidenceUrl: null })
    expect(run.selection?.overrodeRank).toBe(true)
    expect(run.books[0].snapshot).toMatchObject({ status: 'ready', chapterCount: 28, vLevel: 8 })
    expect(committedBookIds([run])).toEqual([ID])
    const live = attachLiveStatus([run], [{ id: ID, status: 'published', published_at: '2026-12-05' }])
    expect(live[0].books[0].live).toMatchObject({ status: 'published', publishedAt: '2026-12-05' })
  })

  it('tolerates missing and broken files', () => {
    const run = normalizeSourcingRun({ id: 'r2', files: { 'candidates.json': JSON.stringify({ request, held: [null, { title: 'no key' }] }), 'selection.json': '{bad' } })
    expect(run.missing).toEqual(['request.json', 'commit.json', 'status.json', 'report.md'])
    expect(run.errors).toEqual(['selection.json: JSON 형식 오류'])
    expect(run.utterance).toBe('판타지 3권')
    expect(run.candidates).toEqual([])
    expect(run.selection).toBeNull()
    expect(run.books).toEqual([])
    expect(normalizeSourcingRun({ id: 'r3', files: {} }).interpreted).toEqual([])
    expect(interpretRequest('x')).toEqual([])
    expect(safeHttpUrl('ftp://x')).toBeNull()
  })

  it('loads run directories from disk and skips unsafe names', async () => {
    const { loadSourcingRuns } = await import('../sourcing-runs.server')
    const root = mkdtempSync(path.join(tmpdir(), 'sourcing-runs-'))
    mkdirSync(path.join(root, '20261204-a'))
    writeFileSync(path.join(root, '20261204-a', 'request.json'), JSON.stringify(request))
    mkdirSync(path.join(root, '.hidden'))
    writeFileSync(path.join(root, 'loose.json'), '{}')
    const runs = await loadSourcingRuns(root)
    expect(runs.map((r) => r.id)).toEqual(['20261204-a'])
    expect(runs[0].missing).toContain('commit.json')
    expect(await loadSourcingRuns(path.join(root, 'nope'))).toEqual([])
  })
})
