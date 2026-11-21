// packages/lineart/src/__tests__/schema.test.ts
// 스펙 검증 — 시드 스펙은 통과하고, 알 수 없는 배우 · 세트 · 동사 · 자세와 장면에 없는 배우 · 역행 문장 인덱스는 거부한다.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { validateSpec } from '../schema'
import { ACTOR_IDS, SET_IDS, POSE_IDS } from '../registry'
import { SETS } from '../assets/sets'
import { LOOKS } from '../assets/figures'

const seedPath = fileURLToPath(new URL('../../specs/a-study-in-scarlet.ch1.json', import.meta.url))
const seed = () => JSON.parse(readFileSync(seedPath, 'utf8'))

function minimal() {
  return {
    version: 1,
    scenes: { a: { title: '거리', set: 'street', tau: 0.4, actors: { watson: { x: 10 } } } },
    lines: [{ sentence: 0, s: 'a', do: [['watson', 'walk', 300, 0, 'pocket']] }],
  }
}

describe('validateSpec', () => {
  it('시드 스펙(A Study in Scarlet 1장)은 통과하고 줄이 15–30개다', () => {
    const r = validateSpec(seed())
    expect(r.ok ? [] : r.errors).toEqual([])
    if (!r.ok) return
    expect(r.spec.lines.length).toBeGreaterThanOrEqual(15)
    expect(r.spec.lines.length).toBeLessThanOrEqual(30)
  })

  it('최소 스펙 통과', () => {
    expect(validateSpec(minimal()).ok).toBe(true)
  })

  it.each([
    ['알 수 없는 배우(장면)', (s: any) => { s.scenes.a.actors.moriarty = { x: 0 } }, 'scenes.a.actors'],
    ['알 수 없는 배우(동작)', (s: any) => { s.lines[0].do = [['moriarty', 'walk', 10]] }, '알 수 없는 배우'],
    ['장면에 없는 배우', (s: any) => { s.lines[0].do = [['holmes', 'walk', 10]] }, '장면 a 에 없는 배우'],
    ['알 수 없는 세트', (s: any) => { s.scenes.a.set = 'moon' }, 'scenes.a.set'],
    ['알 수 없는 동사', (s: any) => { s.lines[0].do = [['watson', 'fly', 10]] }, '알 수 없는 동사'],
    ['알 수 없는 자세', (s: any) => { s.lines[0].do = [['watson', 'pose', 'dance']] }, '알 수 없는 자세'],
    ['알 수 없는 도착 자세', (s: any) => { s.lines[0].do = [['watson', 'walk', 10, 0, 'dance']] }, '알 수 없는 자세'],
    ['알 수 없는 무대 동사', (s: any) => { s.lines[0].do = [['@', 'thunder', 1]] }, '알 수 없는 무대 동사'],
    ['말이 자세를 취함', (s: any) => { s.scenes.a.actors.hansom = { x: 0 }; s.lines[0].do = [['hansom', 'pose', 'wave']] }, '말(hansom)은 pose'],
    ['walk 값이 문자', (s: any) => { s.lines[0].do = [['watson', 'walk', 'far']] }, 'walk 값'],
    ['face 값', (s: any) => { s.lines[0].do = [['watson', 'face', 2]] }, 'face 값'],
    ['지연 초과', (s: any) => { s.lines[0].do = [['watson', 'pose', 'wave', 99]] }, '지연'],
    ['알 수 없는 장면 참조', (s: any) => { s.lines[0].s = 'nowhere' }, '알 수 없는 장면'],
    ['문장 인덱스 역행', (s: any) => { s.lines.push({ sentence: 0, s: 'a' }) }, '증가'],
    ['모르는 키', (s: any) => { s.lines[0].mood = 'dark' }, 'lines.0'],
    ['버전', (s: any) => { s.version = 2 }, 'version'],
  ])('%s → 거부', (_name, mutate, needle) => {
    const s = minimal()
    mutate(s)
    const r = validateSpec(s)
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.errors.join('\n')).toContain(needle)
  })
})

describe('이름 목록 = 그림', () => {
  it('registry 의 세트마다 그리기 함수가 있다', () => {
    expect(Object.keys(SETS).sort()).toEqual([...SET_IDS].sort())
  })
  it('사람 배우마다 모습(LOOKS)이 있다', () => {
    for (const id of ACTOR_IDS) if (id !== 'packhorse' && id !== 'hansom') expect(LOOKS).toHaveProperty(id)
  })
  it('자세 목록에 원본 열 가지가 그대로 있다', () => {
    for (const p of ['stand', 'pocket', 'wave', 'shake', 'point', 'up', 'surprised', 'hold', 'talk', 'tip']) expect(POSE_IDS).toContain(p)
  })
})
