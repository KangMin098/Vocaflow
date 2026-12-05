// packages/library-pipeline/src/textbook/volume-identity.test.ts
//
// 학교급 브랜드 권의 표지 · 판권면 — 브랜드 → 시리즈 → 권 · 대상 · 기본/선행이 맞게 찍히는가.

import { describe, expect, it } from 'vitest'

import { buildColophon, ladderStrip } from './brand'
import { coverSvg } from './cover'
import { SERIES_CATALOG } from './series-catalog'
import { renderVolumeDocument } from './volume-document'
import { volumeIdentityOf } from './volume-identity'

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
    expect(html).toContain('KITE · GRAMMAR')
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

  it('선행 권은 꼬리표가 「선행」이다', () => {
    expect(doc('Zenith Voca', 2)).toContain('>선행<')
  })

  it('긴 브랜드 줄도 표지 폭 안에 든다 — 글자를 줄인다', () => {
    const svg = coverSvg({ brand: 'Keystone Grammar', line: 'Keystone · GRAMMAR', step: 2, totalSteps: 3, schoolBand: 'V5 · 중2~3 · 선행 초5~6', role: '기본' })
    const size = Number(/font-size="([\d.]+)" font-weight="600" letter-spacing/.exec(svg)?.[1])
    // 112px 표지 · 18자 · 대문자 ≈0.92em → 8px 이하여야 든다
    expect(size * 18 * 0.92).toBeLessThanOrEqual(112)
  })
})
