import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { captionSentences } from '@/components/csat/bundle/caption-sentences'
import { BUNDLE_IDS, getBundle, getBundleLecture, pickFragment } from '@/lib/csat/bundles/load'
import { itemFlowDef, itemFlowIds, itemFlowId, itemFlowLecture } from '@/lib/csat/items/flow'

import { captionText, LETTER_TYPES } from '../caption-text'

describe('자막 글자', () => {
  it('선지 번호와 단락 이름을 시험지 표기로 — 진짜 비 · 사람 이름 · 「이번」 은 그대로', () => {
    expect(captionText('그럼 순서는? // 씨, 에이, 비. 사 번.', 'R-ORDER')).toBe('그럼 순서는? // (C), (A), (B). 4번.')
    expect(captionText('답이 든 비 단락을 에이보다 앞세웠죠. 비로소 알아요.', 'R-ORDER')).toBe('답이 든 (B) 단락을 (A)보다 앞세웠죠. 비로소 알아요.')
    expect(captionText('달래는 비가 와야 해요.', 'R-ORDER')).toBe('달래는 (B)가 와야 해요.')
    expect(captionText('비가 오지만 경기는 열린다', 'R-SUMMARY')).toBe('비가 오지만 경기는 열린다')
    expect(captionText('비 오는 날, 앤더슨 씨는 이 번을 골랐다', 'R-MOOD')).toBe('비 오는 날, 앤더슨 씨는 2번을 골랐다')
    expect(captionText('이번 문항, 한 번 더, 두 번째', 'R-ORDER')).toBe('이번 문항, 한 번 더, 두 번째')
  })
  it('소리 글자는 바뀌지 않고, 자막에는 소리대로 적은 단락 이름이 남지 않는다(순서 · 요약 전부)', () => {
    const lecs = [
      ...BUNDLE_IDS.map((id) => ({ id, type: getBundle(id)!.typeId, lec: getBundleLecture(id) })),
      ...itemFlowIds().map((x) => itemFlowId(x)).map((id) => ({ id, type: itemFlowDef(id)!.typeId, lec: itemFlowLecture(id) as ReturnType<typeof getBundleLecture> })),
    ].filter((x) => x.lec && LETTER_TYPES.has(x.type))
    expect(lecs.length).toBeGreaterThan(20)
    let shown = 0
    for (const { id, type, lec } of lecs) for (const itemId of Object.keys(lec!.items)) for (const o of [{ kind: 'transform' as const, choice: null }, ...[1, 2, 3, 4, 5].map((choice) => ({ kind: 'lure' as const, choice }))]) {
      const f = pickFragment(lec!, { ...o, itemId, size: 'long', reveal: true, typeId: type })
      for (const p of f?.parts ?? []) {
        for (const c of p.cues) {
          for (const g of c.segments) { if (g.show) shown++; expect(g.text, id).not.toMatch(/\([A-D]\)/) }
          const cap = captionSentences(c.segments, 1000).flatMap((s) => s.segs.map((g) => g.text)).join(' ')
          expect(cap, id).not.toMatch(/(?<![가-힣])(에이|비|씨|디) ?(단락|칸|머리)/)
        }
        expect(p.pause?.prompt ?? '', id).not.toMatch(/(?<![가-힣])(에이|비|씨|디) ?(단락|칸|머리)/)
      }
    }
    expect(shown).toBeGreaterThan(100)
  })
})
