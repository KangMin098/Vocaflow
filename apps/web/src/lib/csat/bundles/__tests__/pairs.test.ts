// apps/web/src/lib/csat/bundles/__tests__/pairs.test.ts
//
// 핵심 장면 자료(변환 짝 · 오답 어긋남 짝 · 지도 위 깨지는 경우) — 묶음 1~3.
//   ① 모양: 문항마다 정답 짝 2~3 · 오답마다 짝 1~2(무엇이 바뀌었나 kind 필수)
//   ② 원문 보호: 조각은 한국어 뜻 조각이거나 6낱말 이하 영어 조각 — 원문 문장을 싣지 않는다
//   ③ 공개 경계: 첫 응답(PublicBundle)에 짝 · 표시가 없고, 공개 자료(itemRevealOf)에만 있다
//   ④ 과제 보기: 정답 보기만 길어서 길이로 맞힐 수 없다
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import blank from '../blank-01.json'
import insert from '../insert-01.json'
import purpose from '../purpose-01.json'
import { contrastRevealOf, itemRevealOf, publicBundleOf } from '../load'
import type { BundleDef } from '../model'

const DEFS = [purpose, blank, insert] as unknown as BundleDef[]
const englishWords = (s: string) => (/[가-힣]/.test(s) ? 0 : s.replace(/…/g, ' ').split(/\s+/).filter((w) => /[a-z]/i.test(w)).length)

describe.each(DEFS.map((d) => [d.id, d] as const))('%s — 장면 자료', (_id, def) => {
  const studyIds = def.items.filter((x) => x.role === 'study').map((x) => x.id)

  it('문항마다 정답 짝 2~3 · 오답 짝은 오답마다 1~2(kind 필수)', () => {
    for (const ref of def.items) {
      const p = def.itemNotes[ref.id].pairs!
      expect(p.answer.length).toBeGreaterThanOrEqual(2)
      expect(p.answer.length).toBeLessThanOrEqual(3)
      for (const [n, xs] of Object.entries(p.lures ?? {})) {
        expect(Object.keys(def.itemNotes[ref.id].lureHow ?? {})).toContain(n)
        expect(xs.length).toBeGreaterThanOrEqual(1)
        expect(xs.length).toBeLessThanOrEqual(2)
        for (const x of xs) expect(x.kind.trim()).not.toBe('')
      }
    }
  })

  it('조각은 뜻 조각이거나 6낱말 이하 영어 — 원문 문장이 없다', () => {
    for (const ref of def.items) {
      const p = def.itemNotes[ref.id].pairs!
      const frags = [...p.answer.flatMap((x) => [x.from, x.to, x.lid ?? '']), ...Object.values(p.lures ?? {}).flat().flatMap((x) => [x.from, x.to, x.keep ?? ''])]
      for (const f of frags) {
        expect(englishWords(f), f).toBeLessThanOrEqual(6)
        expect(f.length, f).toBeLessThanOrEqual(40)
      }
    }
  })

  it('빈칸은 틀(lid)이 · 삽입은 앞 고리와 뒤 고리가 있다', () => {
    for (const ref of def.items) {
      const a = def.itemNotes[ref.id].pairs!.answer
      if (def.typeId === 'R-BLANK') expect(a.some((x) => x.lid)).toBe(true)
      if (def.typeId === 'R-INSERT') expect(a.map((x) => x.hook).filter(Boolean).sort()).toEqual(['back', 'fwd'])
    }
  })

  it('지도 위 깨지는 경우는 1~2가지 · 두 공부 문항의 실제 문장 자리', () => {
    const marks = def.contrast.marks ?? []
    expect(marks.length).toBeGreaterThanOrEqual(1)
    expect(new Set(marks.map((m) => m.note.split(' ')[0])).size).toBeLessThanOrEqual(2)
    for (const m of marks) {
      expect(studyIds).toContain(m.item)
      expect(m.at).toBeLessThan(def.itemNotes[m.item].roles!.length)
    }
    expect(contrastRevealOf(def).contrast.marks).toEqual(marks)
    expect(contrastRevealOf(def).maps.every((m) => m.frame)).toBe(true)
  })

  it('첫 응답에는 짝 · 표시가 없고, 공개 자료에만 있다', () => {
    const info = Object.fromEntries(def.items.map((x) => [x.id, { label: x.id, analysisVersion: x.analysisVersion, sentences: null, judgeable: true }]))
    const text = JSON.stringify(publicBundleOf(def, info, '관계'))
    for (const key of ['pairs', 'marks', 'lid', 'hook', 'kind']) expect(text).not.toContain(`"${key}"`)
    for (const ref of def.items) {
      const p = def.itemNotes[ref.id].pairs!
      for (const x of p.answer) expect(text).not.toContain(x.to)
      expect(itemRevealOf(def, ref.id)!.pairs).toEqual({ answer: p.answer, lures: p.lures ?? {} })
    }
  })

  it('과제 보기 길이가 비슷하다 — 정답 보기만 길지 않다', () => {
    const lens = def.task.options.map((o) => o.length)
    const others = lens.filter((_, i) => i !== def.task.accept)
    expect(lens[def.task.accept] - Math.max(...others)).toBeLessThanOrEqual(4)
    expect(Math.max(...lens) / Math.min(...lens)).toBeLessThan(1.25)
  })
})
