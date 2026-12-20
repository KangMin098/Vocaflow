// apps/web/src/app/admin/curation/__tests__/classic-editor.test.ts
import { beforeEach, expect, it, vi } from 'vitest'
import { checkStoryCandidate, type StoryRpcClient } from '@/lib/library/story/admin'
import type { ClassicSource } from '@/lib/library/story/classic-source'
import { openClassicAction, prepareClassicAction } from '../classic-actions'
import { CAROL_ID, classicTemplate, placementError, type ClassicDraft } from '../classic-editor'
import pilot from '../carol-draft.json'

const mock = vi.hoisted(() => ({ load: vi.fn(), user: vi.fn() }))
vi.mock('@/lib/library/story/classic-source', () => ({ loadClassicSource: mock.load }))
vi.mock('@/lib/supabase/server', () => ({ createClient: () => client }))
const client = {
  auth: { getUser: mock.user },
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => ({ data: { role: 'curator', status: 'active' } }) }) }) }),
} as unknown as StoryRpcClient

const source: ClassicSource = {
  bookId: CAROL_ID, source: 'standard_ebooks', sourceId: 'test-book', sourceUrl: null,
  title: 'The Gate', author: 'Author', license: null, attribution: null, sourceHash: 'a'.repeat(64),
  chapters: [1, 2].map(n => ({ chapterIndex: n, title: 'Chapter ' + n, sourceHash: 'b'.repeat(64),
    sourceUrl: null, paragraphs: ['A girl stood at the gate.', 'The gate opened.'] })),
  illustrations: [1, 2].map(n => ({ chapterIndex: n, pageNumber: 1, startParagraph: 0, endParagraph: 1,
    clueParagraph: 1, imageBase: '/gate', imageUrl: '/gate.webp', alt: '문', imagePosition: 'center' })),
}

function filled() {
  const draft = classicTemplate(source)
  draft.hook = 'Who is behind the gate?'
  draft.originalLanguage = 'en'
  draft.units.forEach((u, i) => {
    u.paragraphs = [i ? 'She left the gate open.' : 'She pushed the gate open.']
    u.observation = '문을 바라보는 시간을 줄였다.'
    u.rationale = '소녀의 행동을 앞에 두었다.'
    u.reader_expectation = '문 너머에는 누가 있을까?'
    draft.placements[i]!.reveal = 'gate open'
  })
  return draft
}

beforeEach(() => {
  vi.clearAllMocks()
  mock.load.mockResolvedValue(source)
  mock.user.mockResolvedValue({ data: { user: { id: 'curator' } } })
})

it('인증 실패 시 원문을 읽지 않는다', async () => {
  mock.user.mockResolvedValue({ data: { user: null } })
  expect((await openClassicAction(CAROL_ID)).error).toBeTruthy()
  expect((await prepareClassicAction(CAROL_ID, '{}')).error).toBeTruthy()
  expect(mock.load).not.toHaveBeenCalled()
})

it('검사 직전에 원문을 다시 읽고 바뀐 버전을 거부한다', async () => {
  await openClassicAction(CAROL_ID)
  mock.load.mockResolvedValueOnce({ ...source, sourceHash: 'b'.repeat(64) })
  expect((await prepareClassicAction(CAROL_ID, JSON.stringify(filled()))).error).toMatch(/버전/)
  expect(mock.load).toHaveBeenCalledTimes(2)
})

it('그림 누락, 교체, 선공개, 잘못된 문구와 순서를 거부한다', () => {
  for (const mutate of [
    (d: ClassicDraft) => d.placements.pop(),
    (d: ClassicDraft) => Object.assign(d.placements[0]!, { imageUrl: 'other' }),
    (d: ClassicDraft) => d.placements[1]!.unit = 0,
    (d: ClassicDraft) => d.placements[0]!.reveal = 'missing',
    (d: ClassicDraft) => d.placements.reverse(),
  ]) {
    const draft = filled()
    mutate(draft)
    expect(placementError(source, draft)).toBeTruthy()
  }
})

it('실제 후보 파일 검사까지 연결하며 삽화 권리를 자동 부여하지 않는다', async () => {
  const result = await prepareClassicAction(CAROL_ID, JSON.stringify(filled()))
  if (!result.files) throw new Error(result.error)
  const form = new FormData()
  for (const [name, text] of Object.entries(result.files)) form.append(name, new Blob([text]), name + '.json')
  const checked = await checkStoryCandidate({ client, now: () => new Date(JSON.parse(result.files.source).captured_at) }, form)
  if (!checked.ok) throw new Error(checked.code)
  expect(checked.data.importable).toBe(true)
  expect(JSON.parse(result.files.edition).assets).toEqual([])
})

it('캐럴 시안의 모든 원화가 해당 장면의 공개 문구와 연결된다', () => {
  expect(pilot.placements).toHaveLength(48)
  expect(new Set(pilot.placements.map(p => p.chapterIndex + '/' + p.pageNumber)).size).toBe(48)
  for (const p of pilot.placements) expect(pilot.units[p.unit]!.paragraphs[p.after]).toContain(p.reveal)
})
