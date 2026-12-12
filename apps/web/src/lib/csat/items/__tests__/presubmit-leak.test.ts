// apps/web/src/lib/csat/items/__tests__/presubmit-leak.test.ts
//
// 정답 보호(지시 10 · P6) — 등록된 모든 단독 문항 흐름의 제출 전 응답(publicBundleOf)에
// 정답 · 근거 · 함정 문구가 실리지 않고, 공개 전에는 근거→정답 조각이 나오지 않는지 본다.

import { describe, expect, it } from 'vitest'

import { getBundle, getBundleLecture, pickFragment, publicBundleOf } from '@/lib/csat/bundles/load'
import { itemFlowId, itemFlowIds, itemV1Of } from '@/lib/csat/items/flow'

const EXAMS = ['2014A', '2014B', '2015', '2017', '2018', '2019', '2020', '2022', '2023', '2024', '2025', '2026', 'M1809', 'M2006', 'M2106', 'M2109', 'M2206', 'M2209', 'M2306', 'M2309', 'M2406', 'M2409', 'M2506', 'M2509', 'M2606', 'M2609', 'M2706']

/** 문항 메모의 문자열(근거 · 함정 문구 · 변환 짝) — 8자 이상만. 밑줄 구절(문제지에 이미 보임) · 역할 이름(구조 라벨)은 뺀다 */
function noteTexts(v: unknown, out: string[] = []): string[] {
  if (typeof v === 'string') {
    if (v.trim().length >= 8) out.push(v.trim())
  } else if (Array.isArray(v)) v.forEach((x) => noteTexts(x, out))
  else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => { if (!/^(underline|roles$)/.test(k)) noteTexts(x, out) })
  return out
}

describe('제출 전 응답 정답 보호 — 등록 회차 전부', () => {
  const ids = itemFlowIds()

  it('지정 회차가 모두 등록되어 있다 (2016 · 2021 제외)', () => {
    const exams = new Set(ids.map((id) => id.split('#')[0]))
    for (const ex of EXAMS) expect(exams.has(ex), ex).toBe(true)
    expect(exams.has('2016')).toBe(false)
    expect(exams.has('2021')).toBe(false)
  })

  it.each(EXAMS)('%s — 제출 전 응답에 정답 · 근거 · 함정 문구가 없다', (ex) => {
    const mine = ids.filter((id) => id.split('#')[0] === ex)
    expect(mine.length).toBeGreaterThan(0)
    for (const id of mine) {
      const def = getBundle(itemFlowId(id))!
      expect(def, id).toBeTruthy()
      const v = def.items[0].analysisVersion
      const pub = publicBundleOf(def, { [id]: { label: id, analysisVersion: v, sentences: [10, 20], judgeable: true } }, '안내문')
      const json = JSON.stringify(pub)
      expect(json, id).not.toMatch(/evidence|lureHow|lureSpots|typeScene|pairs|accept|"answer"/)
      for (const t of noteTexts(itemV1Of(id)?.note)) expect(json.includes(t), `${id}: ${t.slice(0, 20)}`).toBe(false)
      const lec = getBundleLecture(itemFlowId(id))
      if (lec) expect(pickFragment(lec, { kind: 'transform', itemId: id, choice: null, size: null, reveal: false }), id).toBeNull()
    }
  })
})
