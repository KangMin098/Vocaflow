// apps/web/src/lib/textbook/__tests__/volume-cover.test.ts
import { describe, expect, it } from 'vitest'
import { COVER_BRAND, volumeMark } from '@vocaflow/library-pipeline/textbook-cover'
import { SERIES_CATALOG } from '@vocaflow/library-pipeline/textbook-series-catalog'
import { volumeIdentityOf } from '@vocaflow/library-pipeline/textbook-volume-identity'

import { taglineOf } from '../shelf-copy'
import { volumeCoverSpec } from '../volume-cover'

const asVolume = (seriesId: string, r: { step: number; volumeTitle: string; schoolBand: string; rationale: string }) => ({
  seriesId,
  step: r.step,
  title: r.volumeTitle,
  schoolBand: r.schoolBand,
  rationale: r.rationale,
  status: 'ready',
})

describe('매대 표지 사양 — 조판 문서와 같은 길', () => {
  it('기존 세 시리즈는 예전 매대 출력 그대로', () => {
    const olds = SERIES_CATALOG.filter((s) => s.rungs.every((r) => !r.audience))
    expect(olds.length).toBeGreaterThan(0)
    for (const s of olds)
      for (const r of s.rungs)
        expect(volumeCoverSpec(asVolume(s.id, r))).toEqual({
          brand: COVER_BRAND,
          step: r.step,
          volume: volumeMark(r.volumeTitle),
          subject: taglineOf(r.rationale),
          totalSteps: 7,
          schoolBand: r.schoolBand,
          pending: false,
        })
  })

  it('신원이 있는 새 권은 신원에서 표지를 만든다(브랜드 줄 · n/전체 · 대상 · 역할 · 액센트)', () => {
    const fresh = SERIES_CATALOG.filter((s) => s.rungs.some((r) => r.audience))
    expect(fresh.length).toBeGreaterThan(0)
    for (const s of fresh)
      for (const r of s.rungs) {
        const id = volumeIdentityOf(s, r)!
        const spec = volumeCoverSpec({ ...asVolume(s.id, r), status: 'planned' })
        expect(spec).toMatchObject({
          brand: id.seriesName,
          line: `${id.brandName} · ${id.short}`,
          step: id.n,
          volume: String(id.n),
          totalSteps: id.total,
          schoolBand: id.audiencePrimary,
          role: id.role,
          vLevel: id.vLevel,
          accent: s.accent,
          pending: true,
        })
      }
  })
})

describe('표지 그림 판 — 조판 문서와 같은 artPlate', () => {
  it('신원 권만 그림 판을 싣고, 기존 세 시리즈와 인자 없는 호출은 예전 그대로', () => {
    const plate = { url: 'plate.png', needsScrim: true }
    const fresh = SERIES_CATALOG.find((s) => s.rungs.some((r) => r.audience))!
    const r = fresh.rungs.find((x) => x.audience)!
    expect(volumeCoverSpec(asVolume(fresh.id, r), plate).artPlate).toEqual(plate)
    expect(volumeCoverSpec(asVolume(fresh.id, r))).not.toHaveProperty('artPlate')
    const old = SERIES_CATALOG.find((s) => s.rungs.every((x) => !x.audience))!
    expect(volumeCoverSpec(asVolume(old.id, old.rungs[0]!), plate)).not.toHaveProperty('artPlate')
  })
})
