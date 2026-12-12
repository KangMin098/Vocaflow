// packages/library-pipeline/src/textbook/legacy-cover-lock.test.ts
//
// **기존 세 시리즈(이미 낸 19권)의 표지 · 판권면 · 문서 머리가 학교급 브랜드 작업 전과 같다.**
//
// 2026-12-05 brand-portfolio: 표지·판권면에 브랜드 → 시리즈 → 권 · 대상 · 기본/선행 경로를 더했다.
// 그 경로는 `rung.audience` 가 있는 권에만 열린다. 여기서는 audience 가 없는 권 전부의 출력을
// 한 지문으로 묶어 **작업 전(HEAD 379bb6659) 코드로 잰 값**과 대조한다 — 한 글자라도 바뀌면 깨진다.
// 이 값이 바뀌면 이미 낸 19권이 「옛 표지」가 된다. 고치지 말고 원인을 찾는다.

import { describe, expect, it } from 'vitest'

import { buildColophon } from './brand'
import { coverSpecOf, coverSvg } from './cover'
import { SERIES_CATALOG } from './series-catalog'
import { renderVolumeDocument } from './volume-document'

function fnv(s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

const LEGACY = SERIES_CATALOG.filter((s) => s.rungs.every((r) => !r.audience))

function legacyMaterial(): string {
  const out: string[] = []
  for (const s of LEGACY) {
    const coverBrand = s.brand.split(' ').slice(-1)[0] ?? s.brand
    for (const r of s.rungs) {
      const spec = coverSpecOf(r, coverBrand, s.rungs.length, false, 'subject line')
      out.push(coverSvg({ ...spec, accent: s.accent }))
      out.push(coverSvg({ ...spec, accent: s.accent }, 290, { fluid: true }))
      out.push(coverSvg({ ...spec, pending: true }))
      const colophon = buildColophon({
        title: r.volumeTitle,
        step: r.step,
        schoolBand: r.schoolBand,
        vLevel: r.vLevels[0] ?? r.step,
        issued: new Date('2026-12-01T00:00:00Z'),
        autoPassed: 9,
        autoTotal: 10,
      })
      out.push(JSON.stringify(colophon))
      out.push(
        renderVolumeDocument({
          colophon,
          step: r.step,
          schoolBand: r.schoolBand,
          vLevel: r.vLevels[0] ?? r.step,
          totalSteps: s.rungs.length,
          coverBrand,
          accent: s.accent,
          unitCount: 3,
          itemCount: 30,
          totalMinutes: 90,
          autoPassed: 9,
          autoTotal: 10,
          passageChip: '13곳',
          answerBias: null,
          proof: { passages: 3, defective: 0 },
          unitsHtml: '<section class="unit"></section>',
          answers: [{ no: 1, answer: 3, explanation: null }],
        }),
      )
    }
  }
  return out.join('\u0000')
}

/** HEAD 379bb6659(학교급 브랜드 표지 경로 전)에서 같은 함수로 잰 값. */
const LEGACY_COVER_FINGERPRINT = 'bfb5aa9c'

describe('기존 세 시리즈 표지 · 판권면 불변', () => {
  it('audience 없는 시리즈가 셋이고 19권이다', () => {
    expect(LEGACY.map((s) => s.id).length).toBe(3)
    expect(LEGACY.reduce((n, s) => n + s.rungs.length, 0)).toBe(19)
  })

  it('표지 SVG · 판권면 · 문서가 작업 전 출력과 한 글자도 다르지 않다', () => {
    expect(fnv(legacyMaterial())).toBe(LEGACY_COVER_FINGERPRINT)
  })

  it('옛 판권면에는 새 키(brand·series·volume·audience·role)가 없다 — 조판 기록 jsonb 불변', () => {
    const c = buildColophon({ title: 't', step: 1, schoolBand: '초등', vLevel: 1, autoPassed: 1, autoTotal: 1 })
    expect(Object.keys(c).sort()).toEqual(['edition', 'issued', 'ladder', 'review', 'sourcePolicy', 'title'])
  })
})
