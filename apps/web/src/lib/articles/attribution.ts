// apps/web/src/lib/articles/attribution.ts
//
// library_articles.attribution(jsonb) — LCP 소싱 기사형의 출처 표시 의무 키.
//   마이그레이션 20261205150000 · 설계 docs/proposals/lcp-sourcing-p3-articles.md
// 적재(request.mjs commit kind=article)와 화면(짧은 글 리더 하단 블록)이 같은 모양을 쓴다.
// DB 값은 외부에서 온 jsonb 라 화면은 parseArticleAttribution 으로만 읽는다(형이 틀리면 null → 블록 없음).

export interface ArticleAttribution {
  /** 원문 주소 — http(s) 만 */
  source_url: string
  /** 저자·기여자(위키는 「… contributors」 한 줄) */
  authors: string[]
  /** 라이선스 명칭(예: 'CC BY-SA 3.0') */
  license_name: string
  license_url: string | null
  /** 본문을 고쳤는가(수준별 개작·정리) — 표시 의무 「변경함」 */
  modified: boolean
  /** 동일조건(SA) — 개작본도 같은 라이선스 */
  share_alike: boolean
  /** 개작본에 붙는 라이선스(SA 면 원 라이선스와 같다, 아니면 null) */
  derived_license: string | null
}

const isHttp = (v: unknown): v is string => typeof v === 'string' && /^https?:\/\/\S+$/i.test(v.trim())

/** jsonb → 화면용. 원문 주소·라이선스 명칭이 없으면 표시 의무를 채울 수 없어 null. */
export function parseArticleAttribution(raw: unknown): ArticleAttribution | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  if (!isHttp(r['source_url'])) return null
  const license = typeof r['license_name'] === 'string' ? r['license_name'].trim() : ''
  if (!license) return null
  const authors = Array.isArray(r['authors'])
    ? r['authors'].filter((a): a is string => typeof a === 'string' && a.trim() !== '').map((a) => a.trim())
    : []
  const derived = typeof r['derived_license'] === 'string' && r['derived_license'].trim() ? r['derived_license'].trim() : null
  return {
    source_url: (r['source_url'] as string).trim(),
    authors,
    license_name: license,
    license_url: isHttp(r['license_url']) ? (r['license_url'] as string).trim() : null,
    modified: r['modified'] === true,
    share_alike: r['share_alike'] === true,
    derived_license: derived,
  }
}
