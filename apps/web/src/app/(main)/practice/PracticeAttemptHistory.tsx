// apps/web/src/app/(main)/practice/PracticeAttemptHistory.tsx
//
// T-0508 — 연습 화면의 「지난 응답」. 내가 남긴 응답마다 그때의 시각 · 정오와, 저장된 그때 피드백을 다시 여는 링크(/practice/receipt/{id}).
// 새 연습이 아니라 **지난 응답 다시 보기**다. 기사 제목 · 영수증 유무는 짐작하지 않는다(기록 화면이 정한다 — 기록 방식 이전 응답은 그 화면이
// 「정오만」 으로 말한다). 목록은 읽은 서버 신원과 브라우저 신원이 같다고 확인된 동안만 보인다(ReceiptViewerGate — T-0503 F04 와 같은 경계).
// 읽기 오류는 「없음」 과 다르게 말한다. uid 는 화면 · 주소에 내지 않는다.

import Link from 'next/link'

import { ReceiptViewerGate } from './receipt/[attemptId]/ReceiptViewerGate'
import type { PracticeAttemptHistory as History } from '@/lib/learner/practice-attempt-history.server'

const LINK =
  'inline-flex min-h-[44px] shrink-0 items-center rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 font-body text-[13px] font-[600] text-[var(--t1)] no-underline transition-colors hover:bg-[var(--bg2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]'
const NOTE = 'font-body text-[13px] leading-[1.7] text-[var(--t2)] [word-break:keep-all]'

function formatTime(iso: string): string {
  return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
}

export function PracticeAttemptHistory({ history }: { history: History }) {
  let body
  if (history.state === 'signed_out') {
    body = <p className={NOTE}>로그인하면 지난 응답과 그때 받은 피드백을 다시 볼 수 있어요.</p>
  } else if (history.state === 'unavailable') {
    body = (
      <div className="flex flex-wrap items-center gap-3" role="status" data-testid="practice-history-unavailable">
        <p className={NOTE}>지난 응답을 지금 불러오지 못했어요. 응답이 없다는 뜻은 아니에요.</p>
        <a href="/practice" className={LINK} data-testid="practice-history-retry">
          다시 불러오기
        </a>
      </div>
    )
  } else {
    body = (
      <ReceiptViewerGate viewerId={history.viewerId}>
        {history.rows.length === 0 && history.invalidCount === 0 && (
          <p className={NOTE} data-testid="practice-history-empty">
            {history.beforeCursor ? '이 시각보다 앞선 연습 응답이 없어요.' : '아직 남긴 연습 응답이 없어요.'}
          </p>
        )}
        {history.rows.length > 0 && (
          <ol className="flex flex-col divide-y divide-[var(--bd)]" data-testid="practice-history-list">
            {history.rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <span className="flex min-w-0 flex-col">
                  <span className="font-mono text-[12px] tabular-nums text-[var(--t2)]">{formatTime(r.respondedAt)}</span>
                  <span className="font-body text-[13.5px] text-[var(--t1)]">{r.isCorrect ? '그때 맞혔어요' : '그때 틀렸어요'}</span>
                </span>
                <Link href={`/practice/receipt/${r.id}`} prefetch={false} className={LINK} data-testid="practice-history-open">
                  그때 피드백 보기
                </Link>
              </li>
            ))}
          </ol>
        )}
        {history.invalidCount > 0 && (
          <p className={NOTE} data-testid="practice-history-invalid">
            확인할 수 없는 기록 {history.invalidCount}개는 보이지 않아요.
          </p>
        )}
        {history.paginationUnconfirmed && (
          <p className={NOTE} role="status">더 이전 기록의 경계를 확인하지 못했어요. 마지막 기록이라는 뜻은 아니에요.</p>
        )}
        {(history.olderCursor || history.beforeCursor) && (
          <nav aria-label="지난 응답 페이지" className="flex flex-wrap gap-3">
            {history.olderCursor && (
              <Link href={`/practice?history_before=${encodeURIComponent(history.olderCursor)}`} prefetch={false} className={LINK} data-testid="practice-history-older">
                더 이전 응답 20개 보기
              </Link>
            )}
            {history.beforeCursor && (
              <Link href="/practice" prefetch={false} className={LINK} data-testid="practice-history-latest">최근 응답으로</Link>
            )}
          </nav>
        )}
      </ReceiptViewerGate>
    )
  }
  return (
    <section aria-labelledby="practice-history-h" className="mb-8 flex flex-col gap-2.5 tone-green rounded-[20px] border border-transparent p-6 md:p-8" data-testid="practice-history" data-state={history.state}>
      <h2 id="practice-history-h" className="font-mono text-[12px] font-[700] uppercase tracking-[0.08em] text-[var(--t2)]">
        지난 연습 응답 · 한 번에 20개
      </h2>
      <p className={NOTE}>새로 풀지 않고, 그때 고른 답과 받은 피드백을 다시 봐요.</p>
      {body}
    </section>
  )
}
