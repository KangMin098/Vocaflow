// apps/web/src/components/pairflip/PairFlipResultScreen.tsx
// 결과 화면 통합

'use client'

import { Flame, Target, Timer } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { VsPreviousLine } from '@/components/learner/VsPreviousLine'

import { saveLearningRecords } from '@/lib/pairflip/learning-records'

import { getResultCopy, PAIRFLIP_LEVELS } from './constants'
import { PairFlipMascot } from './PairFlipMascot'
import { PairFlipNextActionCard } from './PairFlipNextActionCard'
import { PairFlipPairsList } from './PairFlipPairsList'
import { PairFlipScoreRing } from './PairFlipScoreRing'
import { replayConfigFrom } from './replay'
import type { PairFlipResultData } from './types'

interface ResultScreenProps {
  result: PairFlipResultData
}

export function PairFlipResultScreen({ result }: ResultScreenProps) {
  const accuracy = Math.round((result.matchedPairs / result.totalPairs) * 100)
  const copy = getResultCopy(accuracy)
  const levelMeta = PAIRFLIP_LEVELS.find((l) => l.id === result.level)
  // 이 판 시작 시각 — 결과가 열리기 전에 이 판 점수가 먼저 저장될 수 있어, 그보다 앞선 기록과만 비교한다
  const [since] = useState(() => new Date(Date.now() - result.durationMs - 1000))
  const mascotMood = accuracy >= 90 ? 'clap' : accuracy >= 70 ? 'happy' : 'cheer'

  const minutes = Math.floor(result.durationMs / 60000)
  const seconds = Math.floor((result.durationMs % 60000) / 1000)
  const timeLabel = `${minutes}:${seconds.toString().padStart(2, '0')}`

  useEffect(() => {
    void saveLearningRecords(result)
  }, [result])

  return (
    <div
      className="relative min-h-screen"
      style={{
        background:
          'linear-gradient(180deg, var(--bg2) 0%, color-mix(in srgb, var(--warning-light) 60%, var(--bg2)) 55%, var(--warning-light) 100%)',
      }}
    >
      <div className="mx-auto flex max-w-2xl flex-col gap-5 px-4 py-10 md:px-6 md:py-14 lg:grid lg:max-w-[1120px] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start lg:gap-10">
        {/* PC: 왼쪽 기둥 = 결과(히어로·통계), 오른쪽 = 낱말·다음 행동 */}
        <div data-slot="summary" className="flex flex-col gap-5 lg:sticky lg:top-20">
        {/* Hero */}
        <header className="flex flex-col items-center gap-4 rounded-[var(--r-2xl)] border border-[var(--bd)] bg-[var(--bg)] p-6 shadow-[var(--sh-md)] md:p-8">
          <PairFlipMascot mood={mascotMood} size={96} />
          <PairFlipScoreRing accuracy={accuracy} score={result.score} />
          <div className="text-center">
            <h1 className="font-editorial text-[24px] font-[800] text-[var(--t1)]">
              {copy.title}
            </h1>
            <p className="mt-1 font-body text-[14px] text-[var(--t2)]">{copy.sub}</p>
          </div>
        </header>

        {/* 통계 3분할 */}
        <section
          aria-label="게임 통계"
          className="grid grid-cols-3 gap-2 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-3 md:p-4"
        >
          <Stat
            icon={<Timer size={16} aria-hidden className="text-[var(--p)]" />}
            label="시간"
            value={timeLabel}
          />
          <Stat
            icon={<Target size={16} aria-hidden className="text-[var(--accent-plum)]" />}
            label="매칭"
            value={`${result.matchedPairs}/${result.totalPairs}`}
          />
          <Stat
            icon={<Flame size={16} aria-hidden className="text-[var(--warning)]" />}
            label="최고 콤보"
            value={`×${result.maxCombo}`}
          />
        </section>

        {/* 지난번 대비 — 이 판 전 마지막 PairFlip 정확도(실측). 첫 판 · 비로그인에는 숨긴다. */}
        <VsPreviousLine module="pairflip" accuracy={result.totalPairs > 0 ? accuracy : null} since={since} downHint="놓친 짝을 아래에서 한 번 더 보면 다음 판에 남아요" />

        </div>

        <div data-slot="detail" className="flex min-w-0 flex-col gap-5">
        {/* 학습 단어 리스트 */}
        <PairFlipPairsList pairs={result.pairResults} resultIdentity={result} />

        {/* 다음 액션 */}
        <PairFlipNextActionCard accuracy={accuracy} replay={replayConfigFrom(result)} />

        {levelMeta && (
          <p className="text-center font-body text-[11px] text-[var(--t2)]">
            난이도: {levelMeta.label} · {levelMeta.cardCount}장 · 시도 {result.totalAttempts}회
            {result.hintsUsed > 0 && ` · 힌트 ${result.hintsUsed}회`}
          </p>
        )}

        {/* 원점 복귀 — 결과는 sessionStorage 기반이라 스코프/from 유실 → PairFlip 허브로 */}
        <Link
          href="/pairflip"
          className="mt-1 inline-flex min-h-[44px] items-center justify-center gap-1 self-center rounded-[var(--r-md)] px-4 py-2 font-display text-[13px] font-[600] text-[var(--t2)] transition-colors duration-[var(--dur-normal)] hover:bg-[var(--bg2)] hover:text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
        >
          PairFlip 홈으로
        </Link>
        </div>
      </div>
    </div>
  )
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-[var(--r-md)] bg-[var(--bg2)] py-2">
      <div className="flex items-center gap-1">
        {icon}
        <span className="font-display text-[10px] font-[700] uppercase tracking-wider text-[var(--t2)]">
          {label}
        </span>
      </div>
      <span className="font-display text-[18px] font-[800] tabular-nums text-[var(--t1)]">
        {value}
      </span>
    </div>
  )
}
