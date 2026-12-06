// apps/web/src/lib/library/sourcing/__tests__/article-commit.test.ts
// 기사형 적재(request.mjs commit kind=article) 규칙 — 권리·SCP 연령/태그·출처 표시·INSERT 모양·본문 추출.

import { describe, expect, it } from 'vitest'

import { extractWpBody,
  articleLicenseClass,
  articleOrderWarnings,
  buildArticleInsert,
  extractScpBody,
  fetchArticleBody,
  planArticleItem,
  robotsDisallows,
  type ArticleCatalogRow,
} from '../article-commit'
import type { HttpGet } from '../../seed-fetchers/http'

const scp = (over: Partial<ArticleCatalogRow> = {}): ArticleCatalogRow => ({
  source: 'scp_wiki',
  source_id: 'scp-173',
  title: 'SCP-173',
  author: 'Moto42',
  subjects: ['euclid', 'sculpture', 'scp'],
  source_url: 'https://scp-wiki.wikidot.com/scp-173',
  curation_meta: {
    license: 'CC BY-SA 3.0',
    license_url: 'https://creativecommons.org/licenses/by-sa/3.0/',
    share_alike: true,
    scp_attributions: [{ name: 'Moto42', type: 'AUTHOR' }, { name: 'Moto42', type: 'SUBMITTER' }],
    rights: { verdict: 'pass', share_alike: true },
  },
  ...over,
})

const owid: ArticleCatalogRow = {
  source: 'owid',
  source_id: 'energy',
  title: 'Energy',
  author: 'Hannah Ritchie; Pablo Rosado; Max Roser',
  subjects: ['data'],
  source_url: 'https://ourworldindata.org/energy',
  curation_meta: { license: 'CC BY 4.0', license_url: 'https://creativecommons.org/licenses/by/4.0/', rights: { verdict: 'pass', share_alike: false } },
}

describe('planArticleItem', () => {
  it('OWID pass → cc_by · 저자 3명 · SA 아님', () => {
    const it0 = planArticleItem(owid, 'teen')
    expect(it0.ok).toBe(true)
    if (!it0.ok) return
    expect(it0.licenseClass).toBe('cc_by')
    expect(it0.attribution).toEqual({
      source_url: 'https://ourworldindata.org/energy',
      authors: ['Hannah Ritchie', 'Pablo Rosado', 'Max Roser'],
      license_name: 'CC BY 4.0',
      license_url: 'https://creativecommons.org/licenses/by/4.0/',
      modified: true,
      share_alike: false,
      derived_license: null,
    })
  })

  it('SCP teen 주문 → cc_by_sa · 동일조건 · derived_license=원 라이선스 · 귀속 중복 제거', () => {
    const it0 = planArticleItem(scp(), 'teen')
    expect(it0.ok).toBe(true)
    if (!it0.ok) return
    expect(it0.licenseClass).toBe('cc_by_sa')
    expect(it0.attribution.share_alike).toBe(true)
    expect(it0.attribution.derived_license).toBe('CC BY-SA 3.0')
    expect(it0.attribution.authors).toEqual(['Moto42'])
  })

  it('SCP 는 child·any 주문에 내지 않는다', () => {
    expect(planArticleItem(scp(), 'child')).toMatchObject({ ok: false, reason: expect.stringContaining('teen·adult') })
    expect(planArticleItem(scp(), 'any').ok).toBe(false)
    expect(planArticleItem(scp(), 'adult').ok).toBe(true)
  })

  it('SCP gore·adult·sexual 태그는 거부', () => {
    expect(planArticleItem(scp({ subjects: ['scp', 'gore'] }), 'teen')).toMatchObject({ ok: false, reason: expect.stringContaining('gore') })
    expect(planArticleItem(scp({ subjects: ['_adult'] }), 'adult').ok).toBe(false)
    expect(planArticleItem(scp({ subjects: ['sexual'] }), 'adult').ok).toBe(false)
  })

  it('보류(hold)·NC·수집기 없는 소스(openstax·nasa)는 거부', () => {
    expect(planArticleItem({ ...owid, curation_meta: { ...owid.curation_meta, rights: { verdict: 'hold' } } }, 'teen').ok).toBe(false)
    expect(planArticleItem({ ...owid, curation_meta: { ...owid.curation_meta, license: 'CC BY-NC 4.0' } }, 'teen').ok).toBe(false)
    expect(planArticleItem({ ...owid, source: 'nasa' }, 'teen')).toMatchObject({ ok: false, reason: expect.stringContaining('수집기') })
    expect(planArticleItem({ ...owid, source: 'openstax' }, 'teen').ok).toBe(false)
  })
})

describe('buildArticleInsert', () => {
  it('queued · copyright_safe_in_kr=true · attribution · SCP 는 narrative', () => {
    const it0 = planArticleItem(scp(), 'teen')
    if (!it0.ok) throw new Error('plan')
    const row = buildArticleInsert(it0, 'Body text')
    expect(row).toMatchObject({
      source: 'scp_wiki',
      source_id: 'scp-173',
      status: 'queued',
      license: 'CC BY-SA 3.0',
      license_class: 'cc_by_sa',
      copyright_safe_in_kr: true,
      register: 'narrative',
      author: 'Moto42',
      content: 'Body text',
    })
    expect(row.attribution.share_alike).toBe(true)
  })
})

describe('라이선스·경고·robots', () => {
  it('license_class 매핑', () => {
    expect(articleLicenseClass('CC BY 2.5')).toBe('cc_by')
    expect(articleLicenseClass('CC BY-SA 4.0')).toBe('cc_by_sa')
    expect(articleLicenseClass('Public domain')).toBe('public_domain')
    expect(articleLicenseClass('CC BY-ND 4.0')).toBeNull()
  })
  it('SCP 가 있으면 공포 소재 경고 한 줄', () => {
    expect(articleOrderWarnings(['owid'])).toEqual([])
    expect(articleOrderWarnings(['owid', 'scp_wiki'])[0]).toContain('공포 소재')
    expect(articleOrderWarnings(['scp_int'])[0]).toContain('공포 소재')
  })
  it('robots Disallow 접두', () => {
    const r = 'User-agent: Googlebot\nDisallow: /\n\nUser-agent: *\nDisallow: /admin:\n'
    expect(robotsDisallows(r, '/scp-173')).toBe(false)
    expect(robotsDisallows(r, '/admin:manage')).toBe(true)
  })
})

describe('SCP 본문', () => {
  const para = 'SCP-173 is constructed from concrete and rebar with traces of Krylon brand spray paint. '.repeat(3)
  const html =
    '<html><body><div id="page-content"><div class="page-rate-widget-box">rating:&nbsp;+11221+–x</div><div class="licensebox"><div class="x"><div>License box</div></div></div>' +
    '<p><strong>Item #:</strong> SCP-173</p><img src="a.jpg"><p>' + para + '<sup class="footnoteref"><a>1</a></sup></p>' +
    '<script>var x=1</script><p>Tom &amp; Jerry</p></div><div class="page-tags">tags</div><div id="page-info">info</div></body></html>'

  it('page-content 만 · 라이선스 상자·이미지·각주·스크립트 제거 · 문단 유지', () => {
    const body = extractScpBody(html)
    expect(body).not.toContain('License box')
    expect(body).not.toContain('tags')
    expect(body).not.toContain('var x')
    expect(body.split('\n\n')).toEqual(['Item #: SCP-173', para.trim(), 'Tom & Jerry'])
  })

  it('fetchArticleBody — robots 확인 후 받는다 · 막히면 throw', async () => {
    const it0 = planArticleItem(scp(), 'teen')
    if (!it0.ok) throw new Error('plan')
    const urls: string[] = []
    const get = (robots: string): HttpGet => async (url) => {
      urls.push(url)
      return url.endsWith('/robots.txt') ? { status: 200, text: robots, headers: {} } : { status: 200, text: html, headers: {} }
    }
    const ingest = { owid: async () => ({ content: '' }), simple_wikipedia: async () => ({ content: '' }), wikinews: async () => ({ content: '' }) }
    const body = await fetchArticleBody(it0, { get: get('User-agent: *\nDisallow: /forum\n'), ingest })
    expect(body).toContain('SCP-173 is constructed')
    expect(urls).toEqual(['https://scp-wiki.wikidot.com/robots.txt', 'https://scp-wiki.wikidot.com/scp-173'])
    await expect(fetchArticleBody(it0, { get: get('User-agent: *\nDisallow: /\n'), ingest })).rejects.toThrow('robots')
  })

  it('짧은 본문은 넣지 않는다(throw)', async () => {
    const it0 = planArticleItem(owid, 'teen')
    if (!it0.ok) throw new Error('plan')
    const get: HttpGet = async () => ({ status: 200, text: '', headers: {} })
    await expect(
      fetchArticleBody(it0, { get, ingest: { owid: async () => ({ content: 'short' }), simple_wikipedia: async () => ({ content: '' }), wikinews: async () => ({ content: '' }) } }),
    ).rejects.toThrow('짧')
  })
})

describe('extractWpBody', () => {
  it('캡션·그림을 떼고 문단만 남긴다', () => {
    const html = '<div class="wp-caption aligncenter"><img src="x.jpg"><p class="wp-caption-text">Photo by X</p></div><p>First &amp; best.</p>\n<p>Second<br>line.</p><figure><img></figure>'
    expect(extractWpBody(html)).toBe('First & best.\n\nSecond line.')
  })
})
