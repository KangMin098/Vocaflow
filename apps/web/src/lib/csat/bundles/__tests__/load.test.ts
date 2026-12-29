// apps/web/src/lib/csat/bundles/__tests__/load.test.ts
//
// 정답 보호(수용 #3) — 첫 응답(PublicBundle)에 정답 · 근거 · 비튼 자리 · 역할 · 함정 · 대조 · 기준 · accept 가 없다.
// 강의 조각: 공개 전 open 은 멈춤 accept 를 지우고, transform · lure · contrast 는 주지 않는다.
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import def from '../purpose-01.json'
import lecture from '../purpose-01.lecture.json'
import { fragmentParts, gradeTask, pickFragment, publicBundleOf, type BundleLectureData } from '../load'
import type { BundleDef } from '../model'
import { optionOrder } from '../option-order'

const bundle = def as BundleDef
const lec = lecture as unknown as BundleLectureData

const info = {
  '2026#18': { label: '2026 수능 18번', analysisVersion: 4, sentences: [80, 90, 70, 60, 100, 120, 80, 40, 30], judgeable: true },
  'M2609#18': { label: '2025.09 모평 18번', analysisVersion: 4, sentences: null, judgeable: true },
  'M2706#18': { label: '2026.06 모평 18번', analysisVersion: 5, sentences: [50, 60, 70, 80, 90, 60, 50, 40], judgeable: true },
}

describe('publicBundleOf — 판단 전 응답', () => {
  const pub = publicBundleOf(bundle, info, '글의 목적')
  const text = JSON.stringify(pub)

  it('정답을 담는 칸이 하나도 없다', () => {
    for (const key of ['itemNotes', 'contrast', 'criterion', 'accept', 'why', 'roles', 'evidence', 'lureSpots', 'lureHow', 'roleLabels', 'speechAct', 'cue', 'trap']) {
      expect(text).not.toContain(`"${key}"`)
    }
  })
  it('정답 성분 문장도 새지 않는다(이유 · 비튼 방식 · 기준 · 같았던 것 · 역할 이름)', () => {
    expect(text).not.toContain(bundle.task.why)
    expect(text).not.toContain(bundle.criterion.rule)
    expect(text).not.toContain(bundle.contrast.same[0])
    for (const n of Object.values(bundle.itemNotes)) {
      for (const how of Object.values(n.lureHow ?? {})) expect(text).not.toContain(how)
      if (n.cue) expect(text).not.toContain(n.cue)
    }
  })
  it('지도는 길이만 — 없으면 문장 수만큼 같은 폭 · 과제 보기는 글만', () => {
    expect(pub.items[0].sentences).toEqual(info['2026#18'].sentences)
    expect(pub.items[1].sentences).toEqual(Array.from({ length: 9 }, () => 1))
    expect(pub.task.prompt).toBe(bundle.task.prompt)
    expect([...pub.task.options].sort()).toEqual([...bundle.task.options].sort())
    expect(pub.items[2]).toMatchObject({ role: 'transfer', slug: 'M2706-18', srcSlug: 'M2609-18' })
  })
  it('분석 판본이 묶음 판본과 다르면 판단을 받지 않는다(fail-closed)', () => {
    const p = publicBundleOf(bundle, { ...info, '2026#18': { ...info['2026#18'], analysisVersion: 5 } }, '글의 목적')
    expect(p.items[0].judgeable).toBe(false)
  })
})

describe('과제 판정 · 강의 조각 공개 범위', () => {
  it('과제 판정은 서버에서 — accept · why 를 판정 응답에만', () => {
    const shown = optionOrder(bundle.task.prompt, bundle.task.options).indexOf(bundle.task.accept)
    expect(gradeTask(bundle, shown)).toEqual({ correct: true, accept: shown, why: bundle.task.why })
    expect(gradeTask(bundle, (shown + 1) % bundle.task.options.length).correct).toBe(false)
  })
  it('공개 전: open 은 멈춤 accept 를 지우고, transform · lure · contrast 는 없다', () => {
    const open = pickFragment(lec, { kind: 'open', itemId: '2026#18', choice: null, size: null, reveal: false })
    expect(open).not.toBeNull()
    for (const p of open!.parts) if (p.pause) expect(p.pause.accept).toBeUndefined()
    expect(pickFragment(lec, { kind: 'transform', itemId: '2026#18', choice: null, size: null, reveal: false })).toBeNull()
    expect(pickFragment(lec, { kind: 'lure', itemId: '2026#18', choice: 4, size: 'long', reveal: false })).toBeNull()
    expect(pickFragment(lec, { kind: 'contrast', itemId: null, choice: null, size: null, reveal: false })).toBeNull()
  })
  it('공개 뒤: 멈춤 자리에서 토막이 나뉘고 accept 가 실린다 · 오답 짧은 판은 한꺼번에', () => {
    const tr = pickFragment(lec, { kind: 'transform', itemId: '2026#18', choice: null, size: null, reveal: true })!
    expect(tr.parts.length).toBeGreaterThanOrEqual(1)
    const paused = tr.parts.find((p) => p.pause)
    if (paused) expect(paused.pause!.accept).toBeDefined()
    expect(tr.parts.flatMap((p) => p.cues).every((c) => c.est_sec > 0)).toBe(true)
    const long = pickFragment(lec, { kind: 'lure', itemId: '2026#18', choice: 4, size: 'long', reveal: true })!
    expect(long).toMatchObject({ kind: 'lure', choice: 4, size: 'long' })
    const shorts = pickFragment(lec, { kind: 'lure', itemId: '2026#18', choice: null, size: 'short', reveal: true })!
    expect(shorts.size).toBe('short')
    expect(pickFragment(lec, { kind: 'contrast', itemId: null, choice: null, size: null, reveal: true })!.parts.length).toBeGreaterThan(0)
  })
  it('fragmentParts — 멈춤 뒤 토막 경계', () => {
    const parts = fragmentParts({ cues: [{ r: 'intro', t: 'head', s: ['가'] }, { r: 'intro', t: 'ability', s: ['나'] }], pauses: [{ after: 'c1', ask: 'pick-option', prompt: 'p', options: ['a', 'b'], accept: 0 }] }, false)
    expect(parts).toHaveLength(2)
    expect(parts[0].pause).toEqual({ after: 'c1', ask: 'pick-option', prompt: 'p', options: optionOrder('p', ['a', 'b']).map((i) => ['a', 'b'][i]) })
    expect(parts[1].pause).toBeNull()
  })
})

describe('큐 안 시점 표시(규격 v2.2)', () => {
  const f = {
    cues: [
      { r: 'evidence' as const, t: 'sentence:1', s: ['앞부분 배경이죠? // 배경.', { to: 'sentence:6' }, '여기 여섯 번째 문장.', { en: 'Therefore' }] },
      { r: 'evidence' as const, t: 'sentence:6', s: ['그래서 이 번.'] },
    ],
    pauses: [{ after: 'c1', ask: 'pick-sentence' as const, prompt: '어디?', accept: 6 }],
  }
  const parts = fragmentParts(f, true)
  const cues = parts.flatMap((p) => p.cues)

  it('표시 자리에서 큐가 나뉘고 타깃이 바뀐다(나뉜 사이 쉼 0)', () => {
    expect(cues.map((c) => c.target.id)).toEqual(['sentence:1', 'sentence:6', 'sentence:6'])
    expect(cues[0].pause_after_ms).toBe(0)
    expect(cues[1].pause_after_ms).toBeGreaterThan(0)
  })
  it('멈춤 after 는 원 큐의 마지막 조각 뒤에 걸린다', () => {
    expect(parts[0].cues).toHaveLength(2)
    expect(parts[0].pause?.after).toBe('c1')
  })
  it('쉼 // 은 토막으로 나뉜다', () => {
    expect(cues[0].segments.filter((s) => s.lang === 'ko-KR').length).toBeGreaterThanOrEqual(2)
  })
})
