// apps/web/src/lib/play-content/__tests__/play-edition.test.ts
// 섬 1·2 새 판(isl12-e2): 주소 지도(이어 하기) · 쪽 그림 · 물음 · 소리 지도 · 운영 닫힘.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { editionElements, editionIdMap, editionIllustrations, editionVoiceClip, readPlayEdition, type PlayEdition } from '../play-edition'
import { readAloudLayerQuestions } from '../today-book-shelf'
import { devEditionOpen } from '@/app/kids/_data/edition-server'
import fixture from '../__fixtures__/sky-things.bundle.json'

const ROOT = path.resolve(__dirname, '../../../../../..')
const json = (p: string) => JSON.parse(readFileSync(path.join(ROOT, p), 'utf8'))
const base = json('scripts/play/bundle/dev-channel/story-island-release.manifest.json')
const editionFile = json('scripts/play/edition/isl12-e2/edition.json')
const next = { ...base, revision: '2', edition: editionFile }
const edition = readPlayEdition(next) as PlayEdition
const SKY = '09153631-171d-4fcd-9961-f96d77b0f49c'

describe('isl12-e2 edition', () => {
  it('reads the edition block and refuses a malformed one', () => {
    expect(edition?.id).toBe('isl12-e2')
    expect(edition.base).toMatchObject({ bundle: 'story-island-release', revision: '1' })
    expect(readPlayEdition(base)).toBeNull()
    expect(readPlayEdition({ edition: { ...editionFile, channel: 'prod' } })).toBeNull()
    expect(readPlayEdition({ edition: { ...editionFile, voice: undefined } })).toBeNull()
  })

  it('maps every old course · unit · quiz address to the same address (progress continues)', () => {
    const map = editionIdMap(base, next)
    expect(map.changed).toEqual([])
    expect(Object.keys(map.courses)).toHaveLength(905)
    expect(Object.keys(map.units)).toHaveLength(181)
    expect(Object.keys(map.quizzes)).toHaveLength(181)
    const island12 = base.islands.slice(0, 2).flatMap((i: { levels: { unitIds: string[] }[] }) => i.levels.flatMap(l => l.unitIds))
    const courses = base.units.filter((u: { id: string }) => island12.includes(u.id)).flatMap((u: { courseIds: string[] }) => u.courseIds)
    expect(courses).toHaveLength(305)
    for (const c of base.courses.filter((c: { id: string }) => courses.includes(c.id))) expect(map.courses[`${c.id}@${c.revision}`]).toBe(`${c.id}@${c.revision}`)
  })

  it('reports a course whose revision or unit changed, and a lost quiz', () => {
    const [first, ...rest] = base.courses
    const bumped = { ...base, courses: [{ ...first, revision: '9' }, ...rest], quizzes: base.quizzes.slice(1) }
    const map = editionIdMap(base, bumped)
    expect(map.changed).toEqual([`course ${first.id}@${first.revision}`, `quiz ${base.quizzes[0].id}@${base.quizzes[0].revision}`])
  })

  it('swaps only judged pages whose text is unchanged', () => {
    const ills = fixture.book.illustrations
    const { illustrations, swapped } = editionIllustrations(SKY, ills, edition)
    const pages = edition.art.books[SKY].pages
    expect(swapped).toBe(pages.length)
    expect(pages.length).toBeLessThan(ills.length) // sky-things p8 failed its last judge → old picture
    for (const p of pages) expect(illustrations.find(i => i.idx === p.idx)?.url).toBe(p.src)
    expect(illustrations.find(i => i.idx === 7)?.url).toBe(ills.find(i => i.idx === 7)?.url)
    const edited = ills.map(i => (i.idx === 0 ? { ...i, alt: 'I see the big sun.' } : i))
    expect(editionIllustrations(SKY, edited, edition).swapped).toBe(pages.length - 1)
    expect(editionIllustrations(SKY, ills, null).swapped).toBe(0)
    expect(editionIllustrations('another-book', ills, edition).swapped).toBe(0)
  })

  it('every art page points at a content address in the edition folder', () => {
    let n = 0
    for (const book of Object.values(edition.art.books)) for (const p of book.pages) { n++; expect(p.src).toMatch(new RegExp(`/book-reader-assets/editions/isl12-e2/${book.story}/${p.sha256}\\.webp$`)) }
    expect(n).toBe(177)
  })

  it('replaces the read-aloud question only when the old one is the one the edition saw', () => {
    const elements = fixture.bundle.elements as Record<string, unknown>
    const out = editionElements(SKY, elements, edition) as { read_aloud: { questions: { prompt_ko: string; choices: number[]; answer: number; evidence: { quote: string } }[] } }
    const q = out.read_aloud.questions[0]
    expect(q.prompt_ko).toContain("'cup'")
    expect(q.choices[q.answer]).toBe(4)
    expect(q.evidence.quote).toBe('Here is my red cup.')
    const pictures = [...fixture.book.illustrations].sort((a, b) => a.idx - b.idx)
    const asked = readAloudLayerQuestions(out, pictures, [{ page: 5, text: 'Here is my red cup.', clear: { url: 'https://clip/cup.wav' } }])
    expect(asked).toHaveLength(1)
    const layer = elements.read_aloud as { questions: unknown[] }
    const other = { ...elements, read_aloud: { ...layer, questions: [{ ...(layer.questions[0] as object), answer: 2 }] } }
    expect(editionElements(SKY, other, edition)).toBe(other)
    expect(editionElements(SKY, elements, null)).toBe(elements)
    expect(Object.keys(edition.questions.books)).toHaveLength(15)
  })

  it('keeps sound swappable by map: the edition names its map and resolves clips from it', () => {
    expect(edition.voice.map).toBe('r37-g12')
    expect(Object.keys(edition.voice.swap).length).toBe(4343) // 4,344 ready lines · one app path shared by two identical lines
    const [appPath, rel] = Object.entries(edition.voice.swap)[0]
    expect(editionVoiceClip(edition, appPath)?.url).toBe(`${edition.voice.base}${rel}.wav`)
    expect(editionVoiceClip(edition, '/kids/media/none.wav')).toBeNull()
    const recast = { ...edition, voice: { ...edition.voice, map: 'teacher-v1', swap: { [appPath]: 'teacher/0123456789abcdef0123' } } }
    expect(editionVoiceClip(recast, appPath)?.url).toBe(`${edition.voice.base}teacher/0123456789abcdef0123.wav`)
  })

  it('never opens in production', () => {
    expect(devEditionOpen({ NODE_ENV: 'production', PLAY_DEV_BUNDLE_CHANNEL: 'dev' })).toBe(false)
    expect(devEditionOpen({ NODE_ENV: 'development', VERCEL_ENV: 'production', PLAY_DEV_BUNDLE_CHANNEL: 'dev' })).toBe(false)
    expect(devEditionOpen({ NODE_ENV: 'development' })).toBe(false)
    expect(devEditionOpen({ NODE_ENV: 'development', PLAY_DEV_BUNDLE_CHANNEL: 'dev' })).toBe(true)
  })
})
