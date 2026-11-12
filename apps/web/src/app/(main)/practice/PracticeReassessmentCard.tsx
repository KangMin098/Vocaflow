// apps/web/src/app/(main)/practice/PracticeReassessmentCard.tsx
//
// R0 VG-L2-A3 — 「기준선 대비」 글 연습 재평가 카드(읽기 전용). 처음 연습한 글(기준선)과 가장 최근에 연습한 다른 글(처음 보는 글)의
// 결과 · 조건 · 불확실성을 나란히 보인다. 서로 다른 연습 글이 2개 미만이면 그리지 않는다.
// 숫자 대비로 향상을 주장하지 않는다 — 문항 수가 적으면 「근거 부족」, 충분해도 「한 번의 비교」 라고만 말한다.
// 정오는 색이 아니라 글로 말한다. 목록과 같은 신원 경계(ReceiptViewerGate) 안에서만 보인다. 이벤트 없음(허용 목록에 해당 이벤트 없음).

import type { ReassessmentComparison, ReassessmentSide } from '@/lib/learner/practice-reassessment'
import type { PracticeReassessmentRead } from '@/lib/learner/practice-reassessment.server'

import { ReceiptViewerGate } from './receipt/[attemptId]/ReceiptViewerGate'

const NOTE = 'break-keep font-body text-[13px] leading-[1.7] text-[var(--t2)]'

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric' }).format(new Date(iso))
}

function Side({ label, side, testId }: { label: string; side: ReassessmentSide; testId: string }) {
  return (
    <div
      className="flex min-w-0 flex-1 flex-col gap-1.5 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] p-4"
      data-testid={testId}
      data-article-id={side.articleId}
      data-correct={side.correct}
      data-total={side.total}
    >
      <p className="break-keep font-body text-[12px] font-[700] text-[var(--t2)]">{label}</p>
      <p className="break-keep font-display text-[14px] font-[700] text-[var(--t1)]" data-testid={`${testId}-title`}>
        {side.title ?? '제목을 확인할 수 없는 글'}
      </p>
      <p className="break-keep font-body text-[13.5px] text-[var(--t1)]" data-testid={`${testId}-result`}>
        처음 푼 문항 {side.total}개 중 {side.correct}개 맞힘
      </p>
      <p className={NOTE}>
        {formatDate(side.firstAt)} 연습 · 문항마다 첫 응답만 셈
      </p>
    </div>
  )
}

export function PracticeReassessmentView({ comparison }: { comparison: ReassessmentComparison }) {
  const { baseline, latest, uncertainty } = comparison
  return (
    <section
      className="mt-6 flex flex-col gap-3"
      aria-labelledby="practice-reassessment-h"
      data-testid="practice-reassessment"
      data-uncertainty={uncertainty.kind}
      data-unseen="true"
    >
      <h2 id="practice-reassessment-h" className="break-keep font-display text-[15px] font-[800] text-[var(--t1)]">
        기준선 대비 — 처음 연습한 글과 처음 보는 글
      </h2>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Side label="기준선 · 처음 연습한 글" side={baseline} testId="practice-reassessment-baseline" />
        <Side label="최근 · 처음 보는 다른 글" side={latest} testId="practice-reassessment-latest" />
      </div>
      <ul className="flex flex-col gap-1" data-testid="practice-reassessment-conditions">
        <li className={NOTE}>조건: 서로 다른 글 · 서버가 채점한 응답만 · 같은 문항을 다시 푼 것은 세지 않아요.</li>
        <li className={NOTE}>힌트 · 정답 보기 사용은 기록되지 않아 이 비교에 반영하지 못했어요. 해설 · 기록 다시 보기는 세지 않아요.</li>
      </ul>
      <p className="break-keep font-body text-[13px] font-[600] leading-[1.7] text-[var(--t1)]" role="note" data-testid="practice-reassessment-uncertainty">
        {uncertainty.kind === 'insufficient'
          ? `근거 부족 — 문항 ${uncertainty.smallestTotal}개(한쪽이 ${uncertainty.minItems}개 미만)라 차이를 실력 변화로 읽을 수 없어요.`
          : '글 두 편의 한 번 비교예요. 글마다 난이도가 달라 실력이 변했다고 단정할 수 없어요.'}
      </p>
    </section>
  )
}

export function PracticeReassessmentCard({ read }: { read: PracticeReassessmentRead }) {
  if (read.state !== 'ok' || !read.comparison) return null
  return (
    <ReceiptViewerGate viewerId={read.viewerId}>
      <PracticeReassessmentView comparison={read.comparison} />
    </ReceiptViewerGate>
  )
}
