// apps/web/src/lib/play-content/__tests__/pip-demo.test.ts
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { KidsActivity } from '@/components/kids/contracts'
import { PIP_DEMO_ONE_STEP_MS, PIP_DEMO_TIMES, PIP_DEMO_TWO_STEP_MS, pipDemoFrames, pipDemoKinds, pipDemoOf, shouldShowDemo, startSupport } from '../pip-demo'
import { autoCueSrc, CUE_OF_KIND } from '../guide-cue'
import { parseDemoSeen } from '@/lib/play-device/pip-demo-seen'

type Kind = KidsActivity['kind']
type Bundle = { islands: { id: string; levels: { unitIds: string[] }[] }[]; courses: { unitId: string; activities: { kind: Kind }[] }[] }
const root = path.resolve(process.cwd(), '../..')
const read = (file: string) => JSON.parse(readFileSync(path.join(root, file), 'utf8')) as Bundle
/** 번들의 섬별 코스 활동 종류(실제 데이터에서 센다). */
function kindsByIsland(bundle: Bundle): Map<string, Set<Kind>> {
  const islandOf = new Map(bundle.islands.flatMap(island => island.levels.flatMap(level => level.unitIds.map(unit => [unit, island.id] as const))))
  const out = new Map<string, Set<Kind>>()
  for (const course of bundle.courses) {
    const island = islandOf.get(course.unitId)
    expect(island, `${course.unitId} 의 섬`).toBeTruthy()
    const kinds = out.get(island!) ?? new Set<Kind>()
    course.activities.forEach(activity => kinds.add(activity.kind))
    out.set(island!, kinds)
  }
  return out
}
const islandOne = kindsByIsland(read('scripts/kids/expansion/island-one.bundle.json')).get('sound-island')!
const release = kindsByIsland(read('scripts/kids/letter-island/letter-island-release.bundle.json'))
const islandTwo = release.get('letter-island')!

describe('shouldShowDemo — 처음 세 번만', () => {
  it.each([[0, true], [1, true], [2, true], [3, false], [4, false]])('본 횟수 %i → %s', (seen, shown) => {
    expect(shouldShowDemo('listen', seen)).toBe(shown)
  })
  it('기기 보관을 읽을 수 없으면(null) · 값이 이상하면(NaN) 보여 준다', () => {
    expect(shouldShowDemo('trace', null)).toBe(true)
    expect(shouldShowDemo('trace', Number.NaN)).toBe(true)
    expect(PIP_DEMO_TIMES).toBe(3)
  })
  it('시범이 없는 종류는 보이지 않는다', () => {
    expect(pipDemoOf('write-frame')).toBeNull()
    expect(shouldShowDemo('write-frame', 0)).toBe(false)
  })
})

describe('pipDemoOf', () => {
  it('2~3초 · 한 자리 2.2초, 두 자리 2.8초', () => {
    for (const kind of pipDemoKinds()) {
      const demo = pipDemoOf(kind)!
      expect(demo.durationMs).toBeGreaterThanOrEqual(2000)
      expect(demo.durationMs).toBeLessThanOrEqual(3000)
      expect(demo.durationMs).toBe(demo.steps.length > 1 ? PIP_DEMO_TWO_STEP_MS : PIP_DEMO_ONE_STEP_MS)
    }
  })
  it('정답을 알려 주지 않는다 — 응답을 고르는 활동은 특정 보기를 눌러 보이지 않고 고를 자리를 쓸어 보인다', () => {
    for (const kind of ['listen', 'initial', 'final', 'case-match', 'missing-letter', 'picture-match', 'word-find', 'listen-order', 'sound-compare', 'read-pick', 'read-match', 'rhyme-match', 'odd-one-out'] as const) {
      const steps = pipDemoOf(kind)!.steps
      expect(steps.some(step => step.action === 'tap' && /kids-answer/.test(step.target)), kind).toBe(false)
      expect(steps.at(-1)!.action, kind).toBe('sweep')
    }
  })
  it('읽기 활동은 소리 단추를 눌러 보이지 않는다(read-pick 은 듣기가 도움으로 기록된다)', () => {
    for (const kind of ['read-pick', 'read-match', 'rhyme-match', 'odd-one-out'] as const) expect(pipDemoOf(kind)!.steps.every(step => step.target !== '.kids-prompt')).toBe(true)
  })
})

describe('발행 코스 활동 종류 — 시작 때 「소리 0 · 시범 0」이 없다', () => {
  it('섬 1 코스는 15종이다(실제 번들에서 센 값)', () => {
    expect([...islandOne].sort()).toEqual(['book', 'chant', 'initial', 'listen', 'listen-color', 'listen-find', 'listen-move', 'listen-order', 'picture-card', 'picture-match', 'repeat', 'sound-compare', 'trace', 'word-bingo', 'word-find'])
    expect(release.get('sound-island')).toEqual(islandOne)
  })
  it('섬 2 코스는 21종, 섬 1·2 합치면 23종', () => {
    expect(islandTwo.size).toBe(21)
    expect(new Set([...islandOne, ...islandTwo]).size).toBe(23)
  })
  it.each([['섬 1', () => islandOne], ['섬 2', () => islandTwo]])('%s: 모든 종류가 영어 한마디 클립이 있거나 시범 정의가 있다', (_, kinds) => {
    for (const kind of kinds()) expect(autoCueSrc(CUE_OF_KIND[kind]) !== null || pipDemoOf(kind) !== null, kind).toBe(true)
  })
  it.each([['섬 1', () => islandOne], ['섬 2', () => islandTwo]])('%s: 처음 세 번은 클립이 하나도 없어도(무음) 시범이 나온다', (_, kinds) => {
    for (const kind of kinds()) for (const seen of [0, 1, 2, null]) {
      const support = startSupport(kind, seen, null)
      expect(support.sound || support.demo, `${kind} · ${seen}`).toBe(true)
    }
  })
})

describe('pipDemoFrames — 손의 움직임 표', () => {
  const origin = { x: 1100, y: 760 }
  const rect = { left: 100, top: 200, width: 400, height: 100 }
  it('핍 자리에서 숨은 채 시작해 시범 길이에 핍 자리로 물러나 사라진다', () => {
    const frames = pipDemoFrames([{ rect, action: 'tap' }], 2200, origin)
    expect(frames[0]).toEqual({ at: 0, ...origin, pressed: false, shown: false })
    expect(frames.at(-1)).toEqual({ at: 2200, ...origin, pressed: false, shown: false })
    expect(frames.map(frame => frame.at)).toEqual([...frames.map(frame => frame.at)].sort((a, b) => a - b))
  })
  it('누르기는 대상 가운데를 한 번 누르고 뗀다', () => {
    const pressed = pipDemoFrames([{ rect, action: 'tap' }], 2200, origin).filter(frame => frame.pressed)
    expect(pressed).toHaveLength(1)
    expect(pressed[0]).toMatchObject({ x: 300, y: 250 })
  })
  it('쓸기는 누른 채 왼쪽 1/4 에서 오른쪽 3/4 으로 옮긴다', () => {
    const pressed = pipDemoFrames([{ rect, action: 'sweep' }], 2200, origin).filter(frame => frame.pressed)
    expect(pressed.map(frame => frame.x)).toEqual([200, 400])
  })
  it('두 자리는 차례로, 모두 시범 길이 안에서', () => {
    const frames = pipDemoFrames([{ rect, action: 'tap' }, { rect: { ...rect, top: 400 }, action: 'sweep' }], 2800, origin)
    expect(frames.filter(frame => frame.pressed).map(frame => frame.y)).toEqual([250, 450, 450])
    expect(Math.max(...frames.map(frame => frame.at))).toBe(2800)
  })
  it('자리가 없으면 보이지 않는다', () => {
    expect(pipDemoFrames([], 2200, origin).every(frame => !frame.shown)).toBe(true)
  })
})

describe('기기 보관 값 읽기', () => {
  it('꼴이 맞는 횟수만, 상한 9', () => {
    expect(parseDemoSeen(null)).toEqual({})
    expect(parseDemoSeen('not json')).toEqual({})
    expect(parseDemoSeen('[1]')).toEqual({})
    expect(parseDemoSeen('{"listen":2,"trace":-1,"book":1.5,"chant":"3","repeat":40}')).toEqual({ listen: 2, repeat: 9 })
  })
})
