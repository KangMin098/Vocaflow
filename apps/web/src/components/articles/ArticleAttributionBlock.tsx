// apps/web/src/components/articles/ArticleAttributionBlock.tsx
//
// 짧은 글 리더 하단 출처 표시 블록 — CC 표시 의무(원문·저자·라이선스·변경 여부)를 그대로 출력한다.
// 값은 library_articles.attribution(parseArticleAttribution 통과분). 장식이 아니라 준수 사항이다.

import { ExternalLink } from 'lucide-react'

import type { ArticleAttribution } from '@/lib/articles/attribution'

const LINK =
  'inline-flex min-h-[44px] items-center gap-1 rounded-[var(--r-sm)] underline decoration-[var(--bd)] underline-offset-2 transition-colors hover:text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]'

export function ArticleAttributionBlock({ attribution: a }: { attribution: ArticleAttribution }) {
  return (
    <footer
      aria-label="출처 표시"
      className="flex flex-col gap-1 border-t border-[var(--bd)] pt-4 font-body text-[12px] leading-[1.6] text-[var(--t2)]"
    >
      <a href={a.source_url} target="_blank" rel="noopener noreferrer nofollow" className={LINK}>
        원문 보기
        <ExternalLink size={11} aria-hidden />
      </a>
      {a.authors.length > 0 && <p className="m-0 break-keep">저자·기여자: {a.authors.join(', ')}</p>}
      <p className="m-0 flex flex-wrap items-center gap-x-2 break-keep">
        <span>라이선스:</span>
        {a.license_url ? (
          <a href={a.license_url} target="_blank" rel="noopener noreferrer license" className={LINK}>
            {a.license_name}
            <ExternalLink size={11} aria-hidden />
          </a>
        ) : (
          <span>{a.license_name}</span>
        )}
        {a.modified && <span>· 변경함</span>}
      </p>
      {a.share_alike && (
        <p className="m-0 break-keep">
          CC BY-SA — 개작본도 같은 라이선스({a.derived_license ?? a.license_name})
        </p>
      )}
    </footer>
  )
}
