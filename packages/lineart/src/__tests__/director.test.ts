// packages/lineart/src/__tests__/director.test.ts
// setLine 이동 계획 — 전진 · 후진 · 장면 경계 · 건너뛰기 · force 재적용 · 페이드.
// 핵심 성질: 어떤 경로로 줄 i 에 와도 끝 상태(배우 · 불빛 · 카메라 · 때)가 같다.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { applyPlanToModel, faceEachOther, modelAt, planLine, type SceneModel, type StagePos } from '../director'
import { validateSpec } from '../schema'
import type { LineArtSpec } from '../spec'

const seedPath = fileURLToPath(new URL('../../specs/a-study-in-scarlet.ch1.json', import.meta.url))
const r = validateSpec(JSON.parse(readFileSync(seedPath, 'utf8')))
if (!r.ok) throw new Error(r.errors.join('\n'))
const SPEC: LineArtSpec = r.spec
const N = SPEC.lines.length
const sceneStart = (name: string) => SPEC.lines.findIndex((l) => l.s === name)

/** 실제 무대처럼 위치를 들고 다니며 줄을 옮긴다(즉시 끝 상태로) */
function walker() {
  let pos: StagePos = { scene: null, line: -1 }
  let model: SceneModel | null = null
  return {
    go(i: number, opts: { playing: boolean; force?: boolean } = { playing: true }) {
      const plan = planLine(SPEC, pos, i, { ...opts })
      model = applyPlanToModel(SPEC, model, plan)
      pos = { scene: plan.scene, line: plan.line }
      return plan
    },
    get model() { return model as SceneModel },
  }
}

describe('planLine — 같은 장면 순차 전진', () => {
  it('다음 줄은 장면을 다시 세우지 않고 그 줄 동작만 지연과 함께 올린다', () => {
    const p = planLine(SPEC, { scene: 'maiwand', line: 5 }, 6, { playing: true })
    expect(p.reenter).toBe(false)
    expect(p.replay).toEqual([])
    expect(p.fade).toBe(false)
    expect(p.queue.map((q) => q.action[1])).toEqual(['lights', 'walk', 'pose'])
    expect(p.queue.map((q) => q.delay)).toEqual([0.3, 0.4, 1.2])
    expect(p.tauTo).toBe(0.72)
  })

  it('instant 면 지연이 0', () => {
    const p = planLine(SPEC, { scene: 'maiwand', line: 5 }, 6, { playing: true, instant: true })
    expect(p.queue.every((q) => q.delay === 0)).toBe(true)
    expect(p.instant).toBe(true)
  })
})

describe('planLine — 장면 경계', () => {
  const b = sceneStart('bombay')
  it('재생 중 다음 장면으로 넘어가면 장면을 새로 세우고 페이드한다', () => {
    const p = planLine(SPEC, { scene: 'london78', line: b - 1 }, b, { playing: true })
    expect(p.scene).toBe('bombay')
    expect(p.reenter).toBe(true)
    expect(p.fade).toBe(true)
    expect(p.replay).toEqual([]) // 새 장면의 첫 줄 — 앞선 같은 장면 줄 없음
    expect(p.baseCam).toEqual(SPEC.scenes.bombay.cam)
  })
  it('멈춘 상태(문장 클릭 · 이전/다음)로 경계를 넘으면 페이드 없이 바로', () => {
    const p = planLine(SPEC, { scene: 'london78', line: b - 1 }, b, { playing: false })
    expect(p.reenter).toBe(true)
    expect(p.fade).toBe(false)
  })
  it('뒤 장면에서 앞 장면으로 되돌아가면 그 장면의 앞선 줄 동작을 즉시 다시 적용한다', () => {
    const last = sceneStart('candahar') - 1 // bombay 마지막 줄
    const p = planLine(SPEC, { scene: 'candahar', line: last + 1 }, last, { playing: false })
    expect(p.scene).toBe('bombay')
    expect(p.reenter).toBe(true)
    expect(p.fade).toBe(false)
    expect(p.replay).toEqual(SPEC.lines[b].do)
    expect(p.baseCam).toEqual(SPEC.lines[b].cam)
  })
})

describe('planLine — 후진 · 건너뛰기 · force', () => {
  const m = sceneStart('maiwand')
  it('같은 장면 안에서 한 줄 뒤로: 장면을 다시 세우고 그 앞 줄들만 재적용', () => {
    const p = planLine(SPEC, { scene: 'maiwand', line: m + 2 }, m + 1, { playing: false })
    expect(p.reenter).toBe(true)
    expect(p.replay).toEqual(SPEC.lines[m].do)
  })
  it('같은 장면에서 두 줄 앞으로 건너뛰면 건너뛴 줄 동작도 재적용(원본의 구멍)', () => {
    const p = planLine(SPEC, { scene: 'maiwand', line: m }, m + 2, { playing: false })
    expect(p.reenter).toBe(true)
    expect(p.replay).toEqual([...(SPEC.lines[m].do ?? []), ...(SPEC.lines[m + 1].do ?? [])])
    expect(p.baseTau).toBe(0.72) // m+1 줄이 바꾼 때가 이어진다
  })
  it('force 면 같은 줄로 와도 다시 세운다(문장 다시 클릭)', () => {
    const p = planLine(SPEC, { scene: 'maiwand', line: m + 1 }, m + 2, { playing: true, force: true })
    expect(p.reenter).toBe(true)
  })
  it('범위 밖 줄 번호는 끝으로 묶인다', () => {
    expect(planLine(SPEC, { scene: null, line: -1 }, 999, { playing: false }).line).toBe(N - 1)
    expect(planLine(SPEC, { scene: null, line: -1 }, -5, { playing: false }).line).toBe(0)
  })
})

describe('경로와 무관한 끝 상태', () => {
  it('처음부터 차례로 넘긴 상태 = 바로 건너뛴 상태(모든 줄)', () => {
    const w = walker()
    for (let i = 0; i < N; i++) {
      w.go(i)
      expect(w.model, `line ${i}`).toEqual(modelAt(SPEC, i))
    }
  })
  it('끝에서 처음까지 거꾸로 넘겨도 같다', () => {
    const w = walker()
    w.go(N - 1, { playing: false })
    for (let i = N - 1; i >= 0; i--) {
      w.go(i, { playing: false })
      expect(w.model, `line ${i}`).toEqual(modelAt(SPEC, i))
    }
  })
  it('무작위 점프(문장 클릭 흉내) 40번도 같다', () => {
    let seed = 7
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
    const w = walker()
    for (let k = 0; k < 40; k++) {
      const i = Math.floor(rnd() * N)
      w.go(i, { playing: rnd() < 0.5 })
      expect(w.model, `jump ${k} → ${i}`).toEqual(modelAt(SPEC, i))
    }
  })
})

describe('장면별 끝 상태가 문장 내용과 맞다', () => {
  it('마이완드: 맞은 뒤 다친 자세, 구출 뒤 왓슨은 사라지고 짐말이 사람을 태웠다', () => {
    const m = sceneStart('maiwand')
    expect(modelAt(SPEC, m + 2).actors.watson_army.pose).toBe('hurt')
    expect(modelAt(SPEC, m + 1).lights).toBe(1)
    const after = modelAt(SPEC, m + 3)
    expect(after.actors.watson_army.visible).toBe(false)
    expect(after.actors.packhorse.holding).toBe(true)
    expect(after.actors.packhorse.x).toBeLessThan(0)
  })
  it('페샤와르: 장티푸스 줄에서 밤으로 바뀐다', () => {
    const p = sceneStart('peshawar')
    expect(modelAt(SPEC, p).tau).toBe(0.5)
    expect(modelAt(SPEC, p + 2).tau).toBe(0.92)
  })
})

describe('faceEachOther', () => {
  it('가까운 상대 쪽으로 돌고, 움직이는 중 · 안 보임 · 화면 밖은 그대로', () => {
    const turns = faceEachOther([
      { id: 'a', x: 300, dir: -1, moving: false, visible: true },
      { id: 'b', x: 400, dir: 1, moving: false, visible: true },
      { id: 'c', x: 420, dir: 1, moving: true, visible: true },
      { id: 'd', x: -50, dir: -1, moving: false, visible: true },
      { id: 'e', x: 310, dir: -1, moving: false, visible: false },
    ])
    expect(turns.get('a')).toBe(1)
    expect(turns.has('c')).toBe(false)
    expect(turns.has('d')).toBe(false)
    expect(turns.has('e')).toBe(false)
  })
})
