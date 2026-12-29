// apps/web/src/app/admin/curation/__tests__/classic-editor.test.ts
import { beforeEach, expect, it, vi } from 'vitest'
import { checkStoryCandidate, type StoryRpcClient } from '@/lib/library/story/admin'
import type { ClassicSource } from '@/lib/library/story/classic-source'
import { openClassicAction, prepareClassicAction, previewClassicAction } from '../classic-actions'
import { CAROL_ID, classicTemplate, illustrationContext, placementError, pendingScenes, picturePassage, sceneStamp, type ClassicDraft } from '../classic-editor'
import pilot from '../carol-draft.json'
import { readerWebpEvidence } from '@/lib/reader/__tests__/reader-delivery-evidence'
import manifest from '@/lib/reader/books/a-christmas-carol.json'
import { classicArtUrl } from '@/lib/library/story/classic-art'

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

it('장 안의 단서를 전권 번호로 표시하고 앞 장 발화를 섞지 않는다', () => {
  expect(illustrationContext(source, 2, 1)).toEqual([
    { number: 2, text: 'A girl stood at the gate.', clue: false },
    { number: 3, text: 'The gate opened.', clue: true },
  ])
  const bad = { ...source, illustrations: source.illustrations.map(pic => ({ ...pic, clueParagraph: 2 })) }
  expect(illustrationContext(bad, 1, 1)).toBeNull()
  expect(placementError(bad, filled())).toContain('해당 장의 범위')
})

async function confirmed(d: ClassicDraft, quote = 'gate') {
  d.checks = {}
  for (const [i, unit] of d.units.entries()) {
    const record = { quote, speaker: '소녀가 본 사실', cause: '문을 밀어 길을 연다', suspense: '문 너머의 인물',
      pictures: Object.fromEntries(unit.paragraphs.map((_, j) => [j, '문과 소녀의 위치'])), conflict: false }
    d.checks[i] = record
    d.checks[i] = { ...record, confirmed: await sceneStamp(d, i) }
  }
  return d
}

it('기존 초안은 미리보기만 가능하고 대조 기록 없이는 후보 파일을 내주지 않는다', async () => {
  mock.load.mockResolvedValue({ ...source, illustrations: [] })
  const json = JSON.stringify({ ...filled(), placements: [] })
  expect(await previewClassicAction(CAROL_ID, json)).toHaveProperty('edition')
  expect((await prepareClassicAction(CAROL_ID, json)).error).toContain('원문')
})

it('대조 후 본문과 회차 경계 변경을 감지하고 원문 외 인용과 그림 충돌을 차단한다', async () => {
  const d = await confirmed(filled())
  expect(await pendingScenes(source, d)).toEqual([])
  d.units[0]!.paragraphs[0] += ' She smiled.'
  expect((await pendingScenes(source, d)).map(x => x.index)).toEqual([0, 1])
  expect((await prepareClassicAction(CAROL_ID, JSON.stringify(d))).error).toContain('다시 확인')
  d.checks![0]!.quote = 'not in the book'
  d.checks![1]!.conflict = true
  const pending = await pendingScenes(source, d)
  expect(pending[0]?.issue).toContain('원문')
  expect(pending[1]?.issue).toContain('일치')
  d.checks![1]!.pictures = {}
  expect((await pendingScenes(source, d))[1]?.issue).toContain('실제 그림')
})

it('그림의 원문 전체 범위와 단서 위치는 전권 번호로 일치해야 한다', () => {
  expect(picturePassage(source, 2, 1).map(p => [p.number, p.clue])).toEqual([[2, false], [3, true]])
  expect(picturePassage({ ...source, illustrations: [{ ...source.illustrations[0]!, endParagraph: 0 }] }, 1, 1)).toEqual([])
})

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
  mock.load.mockResolvedValue({ ...source, illustrations: [] })
  const result = await prepareClassicAction(CAROL_ID, JSON.stringify(await confirmed({ ...filled(), placements: [] })))
  if (!result.files) throw new Error(result.error)
  const form = new FormData()
  for (const [name, text] of Object.entries(result.files)) form.append(name, new Blob([text]), name + '.json')
  const checked = await checkStoryCandidate({ client, now: () => new Date(JSON.parse(result.files.source).captured_at) }, form)
  if (!checked.ok) throw new Error(checked.code)
  expect(checked.data.importable).toBe(true)
  expect(JSON.parse(result.files.edition).assets).toEqual([])
})

it('원서 검수 목록에 없는 그림은 후보로 만들지 않는다', async () => {
  expect((await prepareClassicAction(CAROL_ID, JSON.stringify(await confirmed(filled())))).error).toBeTruthy()
})

it('원화 48점을 서버에서 연결하고 파일 검사에서 원화 교체를 거부한다', async () => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co')
  try {
    const book = {
      ...source, sourceHash: pilot.sourceHash,
      chapters: manifest.chapters.map(ch => ({
        chapterIndex: ch.chapter, sourceHash: ch.sourceHash, title: null, sourceUrl: null,
        paragraphs: Array.from({ length: [173, 151, 148, 166, 71][ch.chapter - 1]! }, (_, i) => 'Chapter ' + ch.chapter + ' paragraph ' + i),
      })),
      illustrations: manifest.chapters.flatMap(ch => ch.pages.map(page => {
        const sha = readerWebpEvidence(page.imageBase, 720).sha256
        const imageUrl = classicArtUrl(sha)!
        const placement = pilot.placements.find(p => p.chapterIndex === ch.chapter && p.pageNumber === page.number)!
        return { chapterIndex: ch.chapter, pageNumber: page.number, imageUrl, imageBase: imageUrl.replace('-720.webp', ''),
          alt: page.alt, clueParagraph: pilot.units[placement.unit]!.first_paragraph - [0,173,324,472,638][ch.chapter - 1]! }
      })),
    }
    mock.load.mockResolvedValue(book)
    const { files, error } = await prepareClassicAction(CAROL_ID, JSON.stringify(await confirmed(pilot as ClassicDraft, 'Chapter')))
    if (!files) throw new Error(error)
    const edition = JSON.parse(files.edition)
    expect(edition.assets).toHaveLength(48)
    expect(edition.assets[0]).toMatchObject({ origin: 'inherited_from_source', rights_status: 'unverified', alignment: 'unverified' })
    const inspect = async () => {
      const form = new FormData()
      for (const [name, text] of Object.entries(files)) form.append(name, new Blob([text]), name + '.json')
      const result = await checkStoryCandidate({ client, now: () => new Date(JSON.parse(files.source).captured_at) }, form)
      if (!result.ok) throw new Error(result.code)
      return result.data
    }
    expect((await inspect()).importable).toBe(true)
    edition.assets[0].illustration.alt_ko = '다른 그림'
    files.edition = JSON.stringify(edition)
    expect((await inspect()).importable).toBe(false)
  } finally { vi.unstubAllEnvs() }
})

it('캐럴 시안의 모든 원화가 해당 장면의 공개 문구와 연결된다', () => {
  expect(pilot.placements).toHaveLength(48)
  expect(new Set(pilot.placements.map(p => p.chapterIndex + '/' + p.pageNumber)).size).toBe(48)
  for (const p of pilot.placements) expect(pilot.units[p.unit]!.paragraphs[p.after]).toContain(p.reveal)
})
