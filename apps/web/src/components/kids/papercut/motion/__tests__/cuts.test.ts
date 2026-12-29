// apps/web/src/components/kids/papercut/motion/__tests__/cuts.test.ts
import { afterEach, describe, expect, it } from 'vitest'
import pad from '../pad-cuts.json'
import { cutsFor, cutsOf, isCut, sharpest, STEPS, tryCuts, type Cut } from '../cuts'
import { CUT_SAY, padCuts, readBack, STAGE_OF, summary } from '../world/speed/count'
import { SCENES } from '../world/speed/SpeedRun'

afterEach(() => tryCuts(null))
describe('줄이기 스위치', () => {
  it('느릴수록 더 많이 끄고, 50장부터는 아무것도 끄지 않는다', () => {
    expect(cutsFor(60)).toEqual([]); expect(cutsFor(45)).toEqual(['weather', 'glow']); expect(cutsFor(31)).toEqual(['weather', 'glow', 'sharp']); expect(cutsFor(10)).toContain('sharper')
    for (let i = 1; i < STEPS.length; i++) { expect(STEPS[i].from).toBeLessThan(STEPS[i - 1].from); expect(STEPS[i].cut.length).toBeGreaterThanOrEqual(STEPS[i - 1].cut.length) }
  })
  it('장면은 가장 길게 맞는 이름의 값을 쓴다', () => {
    tryCuts({ stages: { 'moment-': ['weather'], 'moment-symbol': ['glow', 'sharp'] } })
    expect(cutsOf('moment-body-foot')).toEqual(['weather']); expect(cutsOf('moment-symbol')).toEqual(['glow', 'sharp']); expect(isCut('sway', 'home-world')).toBe(false); expect(sharpest('moment-symbol')).toBe(1.5); expect(sharpest('home-world')).toBe(2)
  })
  it('복사한 결과를 도로 읽어 파일에 넣을 값을 만든다', () => {
    const row = (name: string, fps: number | null) => ({ name, fps, slow: 20, ready: 300, shed: '', wide: 1 }), text = summary([row('홈 · 첫째 무리', 58), row('홈 · 셋째 무리, 비', 33), row('유닛 마침 · 섬 6', 22), row('항구 · 밤', 55), row('첫 만남', null)], '화면 1180×820, 배율 2, 그림 장치 시험')
    expect(readBack(text).rows).toEqual([{ name: '홈 · 첫째 무리', fps: 58 }, { name: '홈 · 셋째 무리, 비', fps: 33 }, { name: '유닛 마침 · 섬 6', fps: 22 }, { name: '항구 · 밤', fps: 55 }])
    expect(padCuts(text)).toEqual({ from: '화면 1180×820, 배율 2, 그림 장치 시험', all: [], stages: { 'home-world': ['weather', 'glow', 'sharp'], 'moment-symbol': ['weather', 'glow', 'sharper', 'sway'] } })
  })
  it('재는 화면은 모두 장면 층 이름을 가지고, 파일의 값은 아는 것뿐이다', () => {
    for (const s of SCENES) expect(STAGE_OF.some(([h]) => s.name.startsWith(h)), s.name).toBe(true)
    for (const c of [...pad.all, ...Object.values(pad.stages as Record<string, string[]>).flat()]) expect(CUT_SAY[c as Cut]).toBeTruthy()
  })
})
