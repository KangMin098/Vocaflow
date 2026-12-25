// apps/web/src/lib/play-world/__tests__/scene-core.test.ts
// 장면 핵심: 문장 틀–상태 표 검사가 심은 결함을 잡는지, 그리고 3D(바닥 xy)와 2.5D(화면 px)가
// 같은 놓기에 같은 자리 · 같은 판정 · 같은 이야기를 내는지.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  canPlace,
  checkScene,
  drop,
  initialState,
  judge,
  nearestSlot,
  parseSay,
  slotForMeaning,
} from '../scene-core.mjs'

const repo = join(__dirname, '../../../../../..')
const sceneJson = JSON.parse(readFileSync(join(repo, 'world-src/scenes/island1.my-room.json'), 'utf8'))
const setHosts = ['desk']
const clone = () => JSON.parse(JSON.stringify(sceneJson))

describe('문장 틀', () => {
  it('다섯 문장과 만들기 문장을 뜻으로 읽는다', () => {
    expect(parseSay('Put the hat on Pip.')).toEqual({ thing: 'hat', rel: 'on', place: 'pip' })
    expect(parseSay('Give the cup to Pip.')).toEqual({ thing: 'cup', rel: 'with', place: 'pip' })
    expect(parseSay('The cup is in the box.')).toEqual({ thing: 'cup', rel: 'in', place: 'box' })
    expect(parseSay('put the cup in the box')).toBeNull()
    expect(slotForMeaning(sceneJson, { thing: 'hat', rel: 'under', place: 'bed' })).toBe('bed.under')
  })
})

describe('장면 자료 검사', () => {
  it('견본 장면은 통과한다', () => {
    expect(checkScene(sceneJson, setHosts)).toEqual([])
  })

  it('표의 자리를 문장과 다르게 적으면 걸린다', () => {
    const s = clone()
    s.tasks[2].goal = { cup: 'box.on' }
    expect(checkScene(s, setHosts).join('\n')).toMatch(/문장 3/)
  })

  it('받지 않는 물건을 목표로 적으면 걸린다', () => {
    const s = clone()
    s.slots['box.in'].accepts = ['hat']
    s.slots['box.on'].accepts = ['hat']
    expect(checkScene(s, setHosts).some((e) => e.includes('받지 않는다'))).toBe(true)
  })

  it('처음부터 참인 문제는 걸린다', () => {
    const s = clone()
    s.things.find((t: { id: string }) => t.id === 'cup').at = 'desk.on'
    expect(checkScene(s, setHosts).some((e) => e.includes('처음부터 참'))).toBe(true)
  })

  it('없는 주인 · 틀린 자리 이름 · 빠진 낱말 조각이 걸린다', () => {
    const s = clone()
    s.slots['shelf.on'] = { host: 'shelf', rel: 'on', xy: [0, 0], accepts: ['cup'], phrase: 'on the shelf' }
    s.tasks[5].tiles = ['The', 'cup', 'is', 'on', 'the', 'box']
    const errs = checkScene(s, setHosts).join('\n')
    expect(errs).toMatch(/주인 shelf/)
    expect(errs).toMatch(/낱말 조각에 in/)
  })
})

describe('놓기와 판정', () => {
  it('차지된 자리에는 못 놓고, 목표 상태에서 판정이 참이 된다', () => {
    let st = initialState(sceneJson)
    expect(canPlace(sceneJson, st, 'cup', 'bed.on')).toBe(false) // 모자가 있다
    const r = drop(sceneJson, st, 'hat', 'pip.head')
    expect(r.said).toBe('The hat is on Pip.')
    st = r.state
    expect(judge(sceneJson.tasks[0], st)).toBe(true)
    const r2 = drop(sceneJson, st, 'cup', 'box.on') // 상자 위는 모자만
    expect(r2.moved).toBe(false)
  })
})

// 빌드 묶음이 있으면: 같은 놓기를 3D 바닥 점과 2.5D 화면 점으로 넣어 같은 결과인지
const bundlePath = join(repo, 'apps/web/public/kids/world/scenes/island1.my-room/scene.bundle.json')
const hasBundle = existsSync(bundlePath)

describe.skipIf(!hasBundle)('3D 와 2.5D 가 같은 판정', () => {
  const bundle = hasBundle ? JSON.parse(readFileSync(bundlePath, 'utf8')) : null
  const scene = bundle?.scene

  function pointsFor(thing: string, mode: '3d' | '2d') {
    const pts: Record<string, [number, number]> = {}
    for (const [name, byThing] of Object.entries<Record<string, { pick: [number, number]; screen: [number, number] }>>(bundle.resolved)) {
      const r = byThing[thing]
      if (r) pts[name] = mode === '3d' ? r.pick : r.screen
    }
    return pts
  }

  function project(p: [number, number, number]): [number, number] {
    const P = bundle.camera.projection
    return [P[0][0] * p[0] + P[0][1] * p[1] + P[0][2] * p[2] + P[0][3], P[1][0] * p[0] + P[1][1] * p[1] + P[1][2] * p[2] + P[1][3]]
  }

  it('자리마다 그 자리 점에 놓으면 두 표현이 같은 자리 · 같은 이야기 · 같은 판정', () => {
    const start = initialState(scene)
    for (const thing of ['hat', 'cup']) {
      const p3 = pointsFor(thing, '3d')
      const p2 = pointsFor(thing, '2d')
      for (const slot of Object.keys(p3)) {
        // 다른 물건은 방 바닥(자리 아님)에 둔다 → 모든 자리가 비어 있다
        const free: Record<string, string> = { ...start, hat: 'floor.front', cup: 'floor.front' }
        expect(canPlace(scene, free, thing, slot)).toBe(true)
        const a = nearestSlot(scene, free, thing, p3, p3[slot], bundle.pick_radius.world_m)
        const b = nearestSlot(scene, free, thing, p2, p2[slot], bundle.pick_radius.screen_px)
        expect([slot, a]).toEqual([slot, b])
        const ra = drop(scene, free, thing, a)
        const rb = drop(scene, free, thing, b)
        expect(ra.said).toBe(rb.said)
        for (const task of scene.tasks) expect(judge(task, ra.state)).toBe(judge(task, rb.state))
      }
    }
  })

  it('놓일 점의 화면 좌표는 묶음의 사영식과 맞는다(조각 위치 검산)', () => {
    for (const byThing of Object.values<Record<string, { pos: [number, number, number]; screen: [number, number] }>>(bundle.resolved)) {
      for (const r of Object.values(byThing)) {
        const [x, y] = project(r.pos)
        // 화면 점은 물건 바닥 가운데 기준이라 원점과 몇 px 다를 수 있다 — 물건 크기(<0.12m) 안
        expect(Math.abs(x - r.screen[0])).toBeLessThan(0.12 / bundle.camera.ortho_scale * bundle.camera.size[0])
        expect(Math.abs(y - r.screen[1])).toBeLessThan(0.12 / bundle.camera.ortho_scale * bundle.camera.size[0])
      }
    }
  })

  it('기하 검사: 문장–상태 표가 장면에서 모두 참이고 심은 결함을 잡았다', () => {
    expect(bundle.truth.every((r: { ok: boolean }) => r.ok)).toBe(true)
    expect(bundle.planted.caught).toBe(true)
  })
})
