// apps/web/src/components/library/vocab/SourceAttributionList.tsx
//
// 자료 출처 목록 — 표제어를 고른 원자료의 저작자·라이선스·가공 여부와 고지문(`source_attributions`).
// 판권면 두 곳(미리보기 모달 VocabColophon · 서가 펼침 VocabSpreadSheet)이 같은 표시를 쓴다.
// 권리 검토가 끝난 항목만 출처로 싣는다. 검토 전 항목은 출처처럼 보이지 않게 개수만 따로 알린다.
// 고지문(attribution_text)은 라이선스가 요구하는 문구(예: WordNet 고지)라 그대로 싣는다.
import { RIGHTS_STATUS_LABEL, type SetAttributionSummary } from '@/lib/library/vocab/attributions'
import { CC_BY_SA_4_URL, isShareAlike } from '@/lib/library/vocab/share-alike-wordlist'

const LINK =
  'underline decoration-[var(--bd)] underline-offset-2 hover:text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]'

export function SourceAttributionList({
  summary,
  setId,
}: {
  summary: SetAttributionSummary | null | undefined
  /** 있으면 동일조건변경허락 출처에 CC BY-SA 단어 목록 내려받기 링크를 단다. */
  setId?: string
}) {
  if (!summary) return null
  const shareAlike = summary.reviewed.some(isShareAlike)
  return (
    <>
      {summary.reviewed.length > 0 && (
        <ul aria-label="자료 출처" className="mt-3 space-y-1.5">
          {summary.reviewed.map((a, i) => (
            <li key={`${a.title}-${i}`} className="break-keep font-body text-[11px] leading-relaxed text-[var(--t2)]">
              <span className="text-[var(--t3)]">자료 출처 · </span>
              {a.url ? (
                <a href={a.url} target="_blank" rel="noopener noreferrer" className={LINK}>
                  {a.title}
                </a>
              ) : (
                a.title
              )}
              {a.author ? ` · ${a.author}` : ''}
              {' · '}
              {a.licenseUrl ? (
                <a href={a.licenseUrl} target="_blank" rel="noopener noreferrer" className={LINK}>
                  {a.license}
                </a>
              ) : (
                a.license
              )}
              {` · ${RIGHTS_STATUS_LABEL[a.rightsStatus]}`}
              {/* 가공 설명이 있으면 그것을 싣는다 — modified=false 라도 설명이 있으면 「원자료 그대로」는 거짓이 된다. */}
              {a.modificationNote ? (
                <span className="block text-[var(--t3)]">가공: {a.modificationNote}</span>
              ) : a.modified === true ? (
                <span className="block text-[var(--t3)]">가공: 원자료를 골라 재구성했습니다.</span>
              ) : a.modified === false ? (
                <span className="block text-[var(--t3)]">가공: 원자료 그대로</span>
              ) : null}
              {a.attributionText && <span className="block text-[var(--t3)]">{a.attributionText}</span>}
            </li>
          ))}
        </ul>
      )}
      {shareAlike && (
        <p role="note" className="mt-2 break-keep font-body text-[11px] leading-relaxed text-[var(--t2)]">
          이 세트의 단어 목록(표제어와 순서)은{' '}
          <a href={CC_BY_SA_4_URL} target="_blank" rel="noopener noreferrer" className={LINK}>
            CC BY-SA 4.0
          </a>{' '}
          으로 이용할 수 있습니다. Vocaflow 가 독립 작성한 뜻·예문은 별도 저작물로 보아 이 라이선스에 포함하지 않습니다.
          {setId && (
            <>
              {' '}
              <a href={`/api/vocab/${setId}/wordlist`} download className={LINK}>
                단어 목록 내려받기 (CSV, CC BY-SA 4.0)
              </a>
            </>
          )}
        </p>
      )}
      {summary.unreviewedCount > 0 && (
        <p role="note" className="mt-2 break-keep font-body text-[11px] leading-relaxed text-[var(--t3)]">
          권리 검토가 끝나지 않은 출처 기록 {summary.unreviewedCount}건 — 이용 허락의 근거로 표시하지 않습니다.
        </p>
      )}
    </>
  )
}
