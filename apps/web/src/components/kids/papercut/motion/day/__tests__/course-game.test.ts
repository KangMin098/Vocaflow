// apps/web/src/components/kids/papercut/motion/day/__tests__/course-game.test.ts
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { activityWords, type KidsCourse } from '@/components/kids/contracts'
import { buildIslandOne } from '@/lib/play-content/island-one'
import { buildLetterIsland } from '@/lib/play-content/letter-island'
import { buildPhonicsIsland } from '@/lib/play-content/phonics-island'
import { buildWordIslandDraft } from '@/lib/play-content/word-island.draft'
import { gateOffered } from '@/lib/play-content/motion-places'
import { CastleRound } from '../../castle-room/round'
import { StampRound } from '../../stamp/orders'
import { BlendRound } from '../../blend/round'
// 섬 1·2 cedar 색인(개발 · 시험 전용 · §92)을 빼고 섬 3~6 색인만 — 이 시험은 로컬 녹음 경로를 본다.
vi.mock('@/lib/play-content/voice-openai', async (orig) => { const m = await orig<typeof import('@/lib/play-content/voice-openai')>(); return { ...m, OPENAI_VOICE: m.OPENAI_VOICE_BASE } })
import { courseGame } from '../course-game'
import { gameMedia } from '../CourseGameOffer'

const islands = [buildIslandOne(), buildLetterIsland(), buildPhonicsIsland(), buildWordIslandDraft()]
const day = (id: string) => islands.flatMap(i => i.courses).find(c => c.id === id)!

it('섬 1 수업과 맞을 때만 성문·항구를 권하고 다음 섬으로 넘기지 않는다', () => {
  expect(courseGame(day('big-small-day-5'), false)).toBeNull()
  expect(courseGame(day('big-small-day-5'), true)?.kind).toBe('Bridge')
  expect(courseGame(day('count-picnic-day-1'), true)?.kind).toBe('Harbor')
  expect(courseGame(day('i2-l06-u1-day-1'), true)).toBeNull()
  expect(courseGame({ ...day('big-small-day-5'), unitId: 'i5-l21-u1' }, true)).toBeNull()
  expect(courseGame({ ...day('big-small-day-5'), unitId: 'i6-l26-u1' }, true)).toBeNull()
})

it('600일을 순서대로 걷는다. 대상과 대조 모두 오늘 쓴 낱말이고 섬 1·2의 파일이 실제 있다', () => {
  const completed: string[] = []
  const catalog = islands.flatMap(i => i.units)
  const counts: Record<string, number> = {}
  const media = new Set<string>()
  for (const [i, island] of islands.entries()) {
    expect(island.courses).toHaveLength(150)
    for (const course of island.courses) {
      const game = courseGame(course, gateOffered(catalog, completed, course.id))
      completed.push(course.id)
      if (!game) continue
      const kind = game.kind === 'Stamp' ? game.lesson.edge : game.kind
      const key = i + 1 + '/' + kind
      counts[key] = (counts[key] ?? 0) + 1
      if (i < 2) gameMedia(game).forEach(url => media.add(url))
      if (game.kind === 'Bridge' || game.kind === 'Harbor') { expect(i).toBe(0); continue }
      if (game.kind === 'Room') { expect(i).toBe(3); continue }
      if (game.kind === 'Train' || game.kind === 'Theatre') continue
      const words = new Set(course.activities.flatMap(activityWords).map(w => w.word))
      const pairs = game.kind === 'Stamp' ? game.lesson.pairs : game.lesson
      for (const [a, b] of pairs) {
        expect(a.letter).not.toBe(b.letter)
        expect(['CK', 'KC']).not.toContain(a.letter + b.letter)
        for (const card of [a, b]) {
          expect(words.has(card.word)).toBe(true)
        }
      }
      if (game.kind === 'Mill') for (const [a, b] of game.lesson) {
        expect(a.at).toBe(b.at)
        for (const card of [a, b]) {
          expect(card.chunks?.join('')).toBe(card.word)
          expect(card.chunks?.[card.at]).toBe(card.letter)
        }
        expect(a.chunks?.filter((_, j) => j !== a.at)).toEqual(b.chunks?.filter((_, j) => j !== b.at))
      }
    }
  }
  console.info('course games', counts)
  expect(Object.keys(counts).sort()).toEqual(['1/Bridge', '1/Harbor', '2/Mill', '2/first', '2/last', '3/Mill', '4/Room'])
  expect([...media].filter(src => !existsSync(join(process.cwd(), 'public', src)))).toEqual([])
})

it('첫 글자, 끝 글자, CVC, sh 묶음. 녹음 전에는 선택할 수 없다', () => {
  for (const [id, edge] of [['i2-l06-u6-day-1', 'first'], ['i2-l07-u6-day-2', 'last']]) {
    const game = courseGame(day(id), false)
    if (game?.kind !== 'Stamp') throw Error(id)
    expect(game.lesson.edge).toBe(edge)
    const r = new StampRound(() => .1, game.lesson)
    expect(r.choose(0)).toBeNull()
    for (let i = 0; i < 4 && !r.done; i++) {
      r.heard = true
      expect(r.choose(r.pair.indexOf(r.target))?.firstTry).toBe(true)
    }
    expect(r.done).toBe(true)
  }
  for (const id of ['i2-l10-u1-day-1', 'i3-l11-u1-day-3']) {
    const game = courseGame(day(id), true)
    if (game?.kind !== 'Mill') throw Error(id)
    const round = new BlendRound(() => .4, game.lesson)
    expect(round.choose(0)).toBeNull()
    if (id.startsWith('i3')) {
      expect(round.pair.map(p => p.word).sort()).toEqual(['ship', 'shop'])
      expect(round.target.chunks?.[0]).toBe('sh')
      expect(round.target.at).toBe(1)
    }
  }
})

it('섬 4에서 실제 대조를 배운 뒤에만 보기가 두 개에서 세 개로 늘고, 듣지 않은 응답은 무효다', () => {
  for (const [id, places] of [['i4-l16-u3-day-4', ['in', 'on']], ['i4-l19-u2-day-4', ['in', 'on', 'under']]] as const) {
    const c: KidsCourse = day(id)
    const game = courseGame(c, true)
    if (game?.kind !== 'Room') throw Error(id)
    const r = new CastleRound('toys', 'test', game.lesson)
    expect(r.layout().choices.sort()).toEqual(places)
    expect(r.pick(0)).toBeNull()
    expect(r.pick(0, true)?.heardFull).toBe(true)
    expect(courseGame({ ...c, activities: [] }, true)).toBeNull()
  }
  expect(courseGame(day('i4-l16-u2-day-4'), true)).toBeNull()
  expect(courseGame(day('i4-l20-u1-day-5'), true)).toBeNull()
})

it('섬 3은 글자 바꾸기 11일 중 끝 e를 따로 읽게 되는 3일을 보류한다', () => {
  const candidates = islands[2].courses.filter(c => courseGame(c, false)?.kind === 'Mill')
  expect(candidates.map(c => c.id)).toEqual([
    'i3-l11-u1-day-3', 'i3-l11-u4-day-3', 'i3-l11-u6-day-4', 'i3-l12-u1-day-3',
    'i3-l12-u3-day-3', 'i3-l14-u1-day-3', 'i3-l14-u4-day-3', 'i3-l15-u1-day-3',
  ])
  for (const unit of [1, 4, 5]) expect(courseGame(day('i3-l13-u' + unit + '-day-3'), true)).toBeNull()
})
