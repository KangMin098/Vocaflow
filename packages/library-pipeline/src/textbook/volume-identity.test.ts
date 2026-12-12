// packages/library-pipeline/src/textbook/volume-identity.test.ts
//
// 학교급 브랜드 권의 표지 · 판권면 — 브랜드 → 시리즈 → 권 · 대상 · 기본/선행이 맞게 찍히는가.

import { describe, expect, it } from 'vitest'

import { buildColophon, ladderStrip } from './brand'
import { coverSvg } from './cover'
import { SERIES_CATALOG } from './series-catalog'
import { renderVolumeDocument } from './volume-document'
import { brandById } from './brand-catalog'
import { audienceOf } from './level-scale'
import { volumeAudience, volumeIdentityOf } from './volume-identity'

function pick(seriesName: string, n: number) {
  const s = SERIES_CATALOG.find((x) => x.brand === seriesName)
  if (!s) throw new Error(seriesName)
  const r = s.rungs.find((x) => x.step === n)
  if (!r) throw new Error(`${seriesName} ${n}`)
  return { s, r }
}

function doc(seriesName: string, n: number): string {
  const { s, r } = pick(seriesName, n)
  const identity = volumeIdentityOf(s, r)
  const colophon = buildColophon({
    title: r.volumeTitle,
    step: r.step,
    schoolBand: r.schoolBand,
    vLevel: r.vLevels[0]!,
    issued: new Date('2026-12-05T00:00:00Z'),
    autoPassed: 1,
    autoTotal: 1,
    identity,
  })
  return renderVolumeDocument({
    colophon,
    step: r.step,
    schoolBand: r.schoolBand,
    vLevel: r.vLevels[0]!,
    totalSteps: s.rungs.length,
    accent: s.accent,
    identity,
    unitCount: 0,
    itemCount: 0,
    totalMinutes: 0,
    autoPassed: 1,
    autoTotal: 1,
    passageChip: '',
    answerBias: null,
    proof: { passages: 0, defective: 0 },
    unitsHtml: '',
    answers: [],
  })
}

describe('volumeIdentityOf', () => {
  it('Kite Grammar 4 = 카이트 · 6권 중 4권 · V4 대상 · 기본', () => {
    const { s, r } = pick('Kite Grammar', 4)
    expect(volumeIdentityOf(s, r)).toEqual({
      brandName: 'Kite',
      brandNameKo: '카이트',
      seriesName: 'Kite Grammar',
      short: 'GRAMMAR',
      n: 4,
      total: 6,
      vLevel: 4,
      audienceLabel: 'V4 · 초6~중1 · 선행 초3~4',
      audiencePrimary: 'V4 · 초6~중1',
      audienceSecondary: '선행 초3~4',
      role: '기본',
    })
  })

  it('브랜드 기본 범위 밖은 선행 — Kite Grammar 5(V5)', () => {
    const { s, r } = pick('Kite Grammar', 5)
    expect(volumeIdentityOf(s, r)?.role).toBe('선행')
  })

  it('기존 세 시리즈는 신원이 없다 — 예전 경로로 찍힌다', () => {
    for (const s of SERIES_CATALOG.filter((x) => x.brandId === 'vocaflow')) {
      for (const r of s.rungs) expect(volumeIdentityOf(s, r)).toBeNull()
    }
  })
})

describe('학교급 브랜드 권의 문서', () => {
  const html = doc('Kite Grammar', 4)

  it('표지 브랜드 줄이 브랜드 → 시리즈다(Vocaflow·READING 이 아니다)', () => {
    // 표지는 브랜드 · 시리즈를 두 줄로 찍는다(REVIEW-3 3).
    expect(html).toContain('>KITE</text>')
    expect(html).toContain('>GRAMMAR</text>')
    expect(html).not.toMatch(/>READING</)
    expect(html).not.toContain('Vocaflow')
  })

  it('대상 표기와 기본/선행을 찍는다', () => {
    expect(html).toContain('V4 · 초6~중1 · 선행 초3~4')
    expect(html).toContain('>기본<')
  })

  it('사다리 띠는 그 시리즈의 권 수(6칸)다 — 일곱 단이 아니다', () => {
    expect(html).toContain('Kite Grammar 6권 중 이 권의 자리')
    expect(html).not.toContain('일곱 단')
    expect(ladderStrip(4, 6)).toEqual(['1', '2', '3', '[4]', '5', '6'])
  })

  it('판권면 — 브랜드 · 시리즈 · 대상 · 구분, 「n단 · 학령」이 없다', () => {
    expect(html).toContain('<dt>브랜드</dt><dd>Kite 카이트</dd>')
    expect(html).toContain('<dt>시리즈</dt><dd>Kite Grammar — 4권 / 전 6권</dd>')
    expect(html).not.toMatch(/\d단 · /)
  })

  it('선행 권은 꼬리표가 「선행」, 고등·수능 V8 은 「최상위」다', () => {
    expect(doc('Dot Spelling', 2)).toContain('>선행<')
    expect(doc('Zenith Voca', 2)).toContain('>최상위<')
  })

  it('판권면 「대상」 — 선행 권은 선행 대상을 먼저 적는다', () => {
    expect(doc('Dot Spelling', 2)).toContain('7세 선행 · 제 학년 초2~3 · V2')
  })

  it('긴 브랜드 줄도 표지 폭 안에 든다 — 글자를 줄인다', () => {
    const svg = coverSvg({ brand: 'Keystone Grammar', line: 'Keystone · GRAMMAR', step: 2, totalSteps: 3, schoolBand: 'V5 · 중2~3 · 선행 초5~6', role: '기본' })
    // 두 줄(KEYSTONE / GRAMMAR) — 각 줄이 표지 글줄 폭(112 − 여백 22 − 책등 5 = 85px) 안에 든다.
    const lines = [...svg.matchAll(/font-size="([\d.]+)" font-weight="600" letter-spacing="[\d.]+"[^>]*>([A-Z]+)<\/text>/g)]
    expect(lines.map((m) => m[2])).toEqual(['KEYSTONE', 'GRAMMAR'])
    for (const m of lines) expect(Number(m[1]) * m[2]!.length * 0.88).toBeLessThanOrEqual(85)
  })
})

describe('대상 표기 — 그 브랜드의 독자를 먼저(REVIEW-3 2)', () => {
  it('Dot Spelling 2(V2) — 「7세 선행」이 주 표기, 초2~3 은 보조', () => {
    const { s, r } = pick('Dot Spelling', 2)
    const id = volumeIdentityOf(s, r)!
    expect(id.role).toBe('선행')
    expect(id.audiencePrimary).toBe('7세 선행')
    expect(id.audienceSecondary).toBe('제 학년 초2~3 · V2')
  })

  it('고등·수능 V8 은 최상위 — 「고3 상위」가 주 표기', () => {
    const a = volumeAudience(brandById('zenith'), [8])
    expect(a).toEqual({ role: '최상위', primary: '고3 상위', secondary: '최상위 · V8', label: '고3 상위 · 최상위 · V8' })
  })

  it('28 시리즈 76권 전부 — 구분별 첫 낱말이 그 독자다', () => {
    const count: Record<string, number> = {}
    let series = 0
    for (const s of SERIES_CATALOG) {
      if (s.brandId === 'vocaflow') continue
      series++
      for (const r of s.rungs) {
        const id = volumeIdentityOf(s, r)
        expect(id, `${s.brand} ${r.step}`).not.toBeNull()
        const v = r.vLevels[0]!
        const { reality, advanced } = audienceOf(v)
        const first = id!.audienceLabel.split(' · ')[0]
        const want = id!.role === '기본' ? `V${v}` : id!.role === '선행' ? `${advanced} 선행` : reality
        expect(first, `${s.brand} ${r.step}(V${v} ${id!.role})`).toBe(want)
        expect(id!.audienceLabel).toBe(`${id!.audiencePrimary} · ${id!.audienceSecondary}`)
        count[id!.role] = (count[id!.role] ?? 0) + 1
      }
    }
    expect(series).toBe(28)
    expect(count).toEqual({ 기본: 50, 선행: 17, 최상위: 9 })
  })
})
