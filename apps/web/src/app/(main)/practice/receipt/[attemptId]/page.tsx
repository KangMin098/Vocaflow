// apps/web/src/app/(main)/practice/receipt/[attemptId]/page.tsx
//
// T-0503 Core 2 — 지난 안내 연습 기록 한 건(로그인 필요). 진입은 기사 연습 피드백의 「이 답의 기록 보기」(영수증이 확인된 답만).
// get_article_practice_receipt(p_attempt_id) 만 읽는다 — 채점 · 새 시도 · 쓰기 없음. 신원은 서버가 정하고, 남의 · 없는 기록은 같은 「찾지 못함」.
// 보이는 것은 채점 때 **실제로 저장된 것만**이다: 그때 보인 문항 · 고른 답 · 정오 · 그때 돌려준 해설.
// 정답 번호는 그때 돌려준 경우(보통 오답)에만 보인다 — 정답이 맞았을 때 번호를 추측하지 않는다. 지금 문항 · 해설로 다시 만들지 않는다.
// ⚠️ 원문을 읽은 뒤 한 안내 연습의 기록이다 — 실력 · 이해 · 학습 효과를 말하지 않는다.

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'

import { Screen } from '@/components/ui/ios'
import { choiceLabel } from '@/lib/learner/article-feedback-receipt/parse'
import { readArticlePracticeReceiptForViewer } from '@/lib/learner/article-feedback-receipt/repository.server'
import type { ArticlePracticeReceiptView, ReadyReceipt } from '@/lib/learner/article-feedback-receipt/types'
import { loadArticlePractice } from '@/lib/learner/article-practice-actions'
import { readReceiptContinuation, type ReceiptContinuation } from '@/lib/learner/receipt-continue.server'
import { ReceiptContinueLinks } from './ReceiptContinueLinks'
import { ReceiptViewerGate } from './ReceiptViewerGate'

export const metadata = {
  title: '지난 안내 연습 기록',
  description: '읽은 글의 발췌문 안내 연습에서 남긴 답과 그때의 피드백',
}

export const dynamic = 'force-dynamic'

const LINK =
  'inline-flex min-h-[44px] w-fit items-center gap-1 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 font-display text-[13px] font-[700] text-[var(--t1)] no-underline transition-colors duration-[var(--dur-normal)] hover:border-[var(--p)] hover:text-[var(--p)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]'
const BOX = 'flex flex-col gap-3 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5'
const P = 'break-keep font-body text-[13.5px] leading-relaxed text-[var(--t1)]'
const SMALL = 'break-keep font-body text-[12.5px] leading-relaxed text-[var(--t2)]'

const ITEM_TYPE_LABEL: Record<ReadyReceipt['itemType'], string> = {
  title: '제목 고르기',
  topic: '주제 고르기',
  blank: '빈칸 채우기',
  content_match: '내용 일치',
}

function formatTime(iso: string): string {
  const d = new Date(iso)
  return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d)
}

function StateNotice({ children, testId, alert = false }: { children: ReactNode; testId: string; alert?: boolean }) {
  return (
    <div className={BOX} data-testid={testId} role={alert ? 'alert' : 'status'}>
      {children}
    </div>
  )
}

function ReadyView({ r, next }: { r: ReadyReceipt; next: ReceiptContinuation | null }) {
  const choices = r.presentation.choices ?? []
  const explanations: { key: keyof ReadyReceipt['returned']; label: string }[] = [
    { key: 'explanation_ko', label: '해설' },
    { key: 'rationale_ko', label: '근거' },
    { key: 'explanation_writer', label: '출제 의도' },
  ]
  const shown = explanations.filter((e) => typeof r.returned[e.key] === 'string' && (r.returned[e.key] as string).trim())
  return (
    <article className="flex flex-col gap-4" data-testid="receipt-ready" aria-labelledby="receipt-h">
      <div className={BOX}>
        <p className={SMALL}>
          {formatTime(r.capturedAt)} · {ITEM_TYPE_LABEL[r.itemType]}
        </p>
        <p className="break-keep font-display text-[15px] font-[800] text-[var(--t1)]" data-testid="receipt-outcome">
          {r.correct ? '이때 고른 답이 맞았어요' : '이때 고른 답은 정답이 아니었어요'}
        </p>
        {r.currentFeedbackChanged && (
          <p className={SMALL} data-testid="receipt-current-changed">
            이 문항은 그 뒤에 고쳐졌어요. 아래는 고치기 전, 그때 보고 답한 그대로예요.
          </p>
        )}
      </div>
      {(r.presentation.stem_ko || r.presentation.passage) && (
        <section className={BOX} aria-label="그때 보인 문항">
          {r.presentation.stem_ko && <p className="break-keep font-display text-[14px] font-[700] text-[var(--t1)]">{r.presentation.stem_ko}</p>}
          {r.presentation.passage && (
            <p lang="en" className="whitespace-pre-line break-words font-editorial text-[15px] leading-relaxed text-[var(--t1)]">
              {r.presentation.passage}
            </p>
          )}
        </section>
      )}
      {choices.length > 0 && (
        <section className={BOX} aria-label="선택지">
          <ol className="flex flex-col gap-2" data-testid="receipt-choices">
            {choices.map((c, i) => {
              const mine = i === r.submittedChoiceIndex
              const answer = r.returned.answerIndex === i
              return (
                <li
                  key={i}
                  data-index={i}
                  data-mine={mine || undefined}
                  data-answer={answer || undefined}
                  className={`flex items-start gap-3 rounded-[var(--r-md)] border px-3 py-2 ${mine ? 'border-[var(--p)]' : 'border-[var(--bd)]'}`}
                >
                  <span className="font-display text-[14px] font-[700] text-[var(--t2)]" aria-hidden>
                    {choiceLabel(i)}
                  </span>
                  <span lang={r.presentation.choice_language === 'en' ? 'en' : undefined} className="min-w-0 flex-1 break-words font-body text-[13.5px] text-[var(--t1)]">
                    <span className="sr-only">{i + 1}번 </span>
                    {c}
                  </span>
                  <span className="shrink-0 break-keep font-display text-[12px] font-[700] text-[var(--t2)]">
                    {[mine ? '내가 고른 답' : null, answer ? '그때 알려 준 정답' : null].filter(Boolean).join(' · ')}
                  </span>
                </li>
              )
            })}
          </ol>
          {r.returned.answerIndex === undefined && !r.correct && <p className={SMALL}>그때 정답 번호는 돌려받지 않았어요.</p>}
        </section>
      )}
      <section className={BOX} aria-label="그때 받은 피드백" data-testid="receipt-feedback">
        {shown.length === 0 ? (
          <p className={SMALL}>그때 받은 해설이 없어요.</p>
        ) : (
          shown.map((e) => (
            <div key={e.key} className="flex flex-col gap-1">
              <p className="font-display text-[12.5px] font-[700] text-[var(--t2)]">{e.label}</p>
              <p className={P}>{r.returned[e.key] as string}</p>
            </div>
          ))
        )}
      </section>
      <div className="flex flex-wrap gap-2">
        <Link href={`/practice/article/${r.articleId}`} className={LINK} data-testid="receipt-practice-again">
          이 글의 연습 다시 열기
        </Link>
        {/* RECEIPT-LEARNING-CONTINUE — 같은 사람의 확인된 내 글 · 그 글 범위 단어로 이어 가기(못 읽으면 이 둘만 숨긴다) */}
        <ReceiptContinueLinks next={next} />
      </div>
    </article>
  )
}

function Body({ view, attemptId, viewerId, next }: { view: ArticlePracticeReceiptView; attemptId: string; viewerId: string | null; next: ReceiptContinuation | null }) {
  switch (view.state) {
    case 'ready':
      // F04 — 개인 기록은 읽은 서버 신원과 브라우저 신원이 같다고 확인된 동안만
      return viewerId ? (
        <ReceiptViewerGate viewerId={viewerId}>
          <ReadyView r={view} next={next} />
        </ReceiptViewerGate>
      ) : null
    case 'legacy_summary':
      return viewerId ? (
        <ReceiptViewerGate viewerId={viewerId}>
        <StateNotice testId="receipt-legacy">
          <p className={P}>{view.correct ? '이때 고른 답이 맞았어요.' : '이때 고른 답은 정답이 아니었어요.'}</p>
          <p className={SMALL}>
            {formatTime(view.respondedAt)}에 남긴 답이에요. 이 기록 방식이 생기기 전의 답이라 그때 본 문항과 해설은 저장돼 있지 않아요. 지금 문항으로 다시 만들어 보여 주지 않아요.
          </p>
        </StateNotice>
        </ReceiptViewerGate>
      ) : null
    case 'withheld':
      return (
        <StateNotice testId="receipt-withheld">
          <p className={P}>지금은 이 기록의 내용을 보여 드릴 수 없어요.</p>
          <p className={SMALL}>글을 지금 볼 수 없는 상태라 그때의 문항과 해설도 함께 숨겼어요. 기록이 없어진 것은 아니에요.</p>
        </StateNotice>
      )
    case 'not_found':
      return (
        <StateNotice testId="receipt-not-found">
          <p className={P}>이 기록을 찾지 못했어요.</p>
        </StateNotice>
      )
    case 'signed_out':
      return (
        <StateNotice testId="receipt-signed-out">
          <p className={P}>로그인한 뒤 내 기록을 볼 수 있어요.</p>
          <Link href={`/login?next=${encodeURIComponent(`/practice/receipt/${attemptId}`)}`} className={LINK}>
            로그인하기
          </Link>
        </StateNotice>
      )
    case 'invalid':
      return (
        <StateNotice testId="receipt-invalid">
          <p className={P}>기록 주소가 올바르지 않거나, 저장된 기록을 확인할 수 없어요.</p>
        </StateNotice>
      )
    case 'unavailable':
      return (
        <StateNotice testId="receipt-unavailable" alert>
          <p className={P}>{view.reason === 'not_installed' ? '지난 기록 보기는 아직 준비 중이에요.' : '기록을 지금 불러오지 못했어요. 기록이 없다는 뜻은 아니에요.'}</p>
          {view.reason === 'error' && (
            <Link href={`/practice/receipt/${attemptId}`} prefetch={false} className={LINK} data-testid="receipt-retry">
              다시 불러오기
            </Link>
          )}
        </StateNotice>
      )
  }
}

export default async function ArticlePracticeReceiptPage({ params }: { params: { attemptId: string } }) {
  const { view, viewerId } = await readArticlePracticeReceiptForViewer(params.attemptId)
  // ready · 확인된 주인일 때만 기존 읽기 전용 loader 를 부른다(그 밖은 0회). 실패해도 기록은 그대로다
  const next = await readReceiptContinuation(view, viewerId, loadArticlePractice)
  return (
    <Screen width="compact" background="bg2" padX="md">
      <div className="flex flex-col gap-4 py-6 md:py-8" data-receipt-state={view.state}>
        <header className="flex flex-col gap-1">
          <Link
            href="/library/scripts"
            className="inline-flex min-h-[44px] w-fit min-w-[44px] items-center gap-1 font-display text-[12px] font-[700] text-[var(--t2)] no-underline transition-colors duration-[var(--dur-normal)] hover:text-[var(--p)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
          >
            <ArrowLeft size={13} strokeWidth={2} aria-hidden />
            글 목록으로
          </Link>
          <h1 id="receipt-h" className="break-keep font-display text-[20px] font-[800] text-[var(--t1)]">
            지난 안내 연습 기록
          </h1>
          <p className={SMALL}>읽은 글의 발췌문으로 한 안내 연습에서 남긴 답과 그때 받은 피드백이에요. 실력이나 이해 정도를 잰 결과는 아니에요.</p>
        </header>
        <Body view={view} attemptId={params.attemptId} viewerId={viewerId} next={next} />
      </div>
    </Screen>
  )
}
