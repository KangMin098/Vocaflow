// apps/web/src/lib/library/vocab/__tests__/share-alike-wordlist.test.ts
import { describe, expect, it } from 'vitest'
import type { SetAttribution } from '../attributions'
import { buildShareAlikeWordlistCsv, isShareAlike, shareAlikeSources } from '../share-alike-wordlist'

const ngsl: SetAttribution = {
  title: 'New General Service List',
  author: 'Browne, Culligan & Phillips',
  license: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  url: 'https://www.newgeneralservicelist.com/',
  modified: true,
  modificationNote: null,
  rightsStatus: 'attribution_required_share_alike',
  attributionText: 'NGSL by Browne, Culligan & Phillips',
}
const own: SetAttribution = { ...ngsl, title: 'own', license: 'Vocaflow', rightsStatus: 'confirmed', attributionText: null }

describe('share-alike word list', () => {
  it('BY-SA 판정 — 권리 상태 또는 라이선스 문자열', () => {
    expect(isShareAlike(ngsl)).toBe(true)
    expect(isShareAlike(own)).toBe(false)
    expect(isShareAlike({ ...own, license: 'CC BY-SA 3.0' })).toBe(true)
    expect(shareAlikeSources({ reviewed: [own, ngsl], unreviewedCount: 1 })).toEqual([ngsl])
    expect(shareAlikeSources(null)).toEqual([])
  })

  it('머리 주석에 고지·라이선스 URL·변경 사항, 본문은 표제어만 세트 순서로', () => {
    const csv = buildShareAlikeWordlistCsv({ setTitle: 'NGSL 1', words: ['the', 'be', 'a, b', 'say "hi"', ' '], sources: [ngsl] })
    const lines = csv.trimEnd().split('\n')
    expect(csv).toContain('# Attribution: NGSL by Browne, Culligan & Phillips')
    expect(csv).toContain('https://creativecommons.org/licenses/by-sa/4.0/')
    expect(csv).toContain('Changes: selected and reordered by Vocaflow.')
    const body = lines.slice(lines.indexOf('word') + 1)
    expect(body).toEqual(['the', 'be', '"a, b"', '"say ""hi"""'])
    expect(lines.filter((l) => !l.startsWith('#')).length).toBe(5)
  })

  it('자료별 변경 표시와 원 제공자 고지(저작권·라이선스·보증 부인·이전 변경)를 보존하고, 잘림을 밝힌다', () => {
    const src: SetAttribution = {
      ...ngsl,
      modificationNote: 'subset reordered',
      copyrightNotice: '(c) Authors',
      licenseNotice: 'NGSL is licensed under CC BY-SA 4.0',
      disclaimer: 'Provided as is',
      priorChanges: 'v1.2 revised by authors',
    }
    const csv = buildShareAlikeWordlistCsv({ setTitle: 's', words: ['a'], sources: [src], truncated: true })
    expect(csv).toContain('# Changes to this source: subset reordered')
    expect(csv).toContain('# Copyright notice: (c) Authors')
    expect(csv).toContain('# License notice: NGSL is licensed under CC BY-SA 4.0')
    expect(csv).toContain('# Disclaimer: Provided as is')
    expect(csv).toContain('# Prior changes: v1.2 revised by authors')
    expect(csv).toContain('# Note: truncated to the first 1 headwords')
    expect(buildShareAlikeWordlistCsv({ setTitle: 's', words: ['a'], sources: [ngsl] })).not.toContain('truncated')
  })
})
