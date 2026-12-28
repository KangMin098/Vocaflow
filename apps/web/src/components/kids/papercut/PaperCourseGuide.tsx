// apps/web/src/components/kids/papercut/PaperCourseGuide.tsx
// 활동 화면의 핍 — 장면 오른쪽 아래 땅 위에서 연기한다(정본 §4.5 「핍이 연기한다」).
//   안내 소리가 나오는 동안 → 귀 기울이기(listen — 아가미 깃이 앞으로)
//   시작할 때 · 5초 넘게 조용하면 → 그루터기를 가리키며 「이렇게 해 봐」(point)
//   맞으면 → 펄쩍 뛰며 환호(cheer) · 틀리면 → 고개 젓기(shake) · 도움 단계 → 다시 가리키기(point)
// 「다시 듣기」 물건은 화면에 하나만: 낱말 다시 듣기는 장면의 나팔새, 안내 다시 듣기는 핍을 누른다.
// 듣고 고르기 화면에서는 이 핍을 그리지 않고(pip=false — 숨김이 아니라 DOM·보조 기술에서 빠진다) 장면 안 나팔새 옆 핍(PaperChoice)이 연기·안내 다시 듣기를 맡는다.
'use client'
import { useEffect, useState } from 'react'
import type { PaperCourseGuideProps } from './contracts'
import { useHeroName } from './motion/cast/hero-name'
import { PipFigure, type PipState } from './art'
import { wobble } from './PapercutRoot'
import './paper-activity.css'

/** 처음 보여 주기 · 조용하면 다시 가리키기까지(ms) */
export const PIP_INTRO_MS = 2400
export const PIP_IDLE_MS = 5000

export function pipStateOf(feedback: PaperCourseGuideProps['feedback'], speaking: boolean, prompting: boolean): PipState {
  if (feedback === 'correct') return 'cheer'
  if (feedback === 'retry') return 'shake'
  if (speaking) return 'listen'
  if (feedback === 'help' || prompting) return 'point'
  return 'idle'
}

export function PaperCourseGuide({ feedback, speaking, disabled, onReplay, slow, pip = true }: PaperCourseGuideProps) {
  const heroName = useHeroName()
  // 시작할 때 잠깐 가리키고, 그 뒤 같은 상태로 5초 넘게 조용하면 다시 가리킨다.
  const [prompting, setPrompting] = useState(true)
  useEffect(() => {
    const first = window.setTimeout(() => setPrompting(false), PIP_INTRO_MS)
    return () => window.clearTimeout(first)
  }, [])
  useEffect(() => {
    if (speaking || feedback === 'correct') return
    const later = window.setTimeout(() => setPrompting(true), PIP_IDLE_MS)
    return () => { window.clearTimeout(later); setPrompting(false) }
  }, [feedback, speaking])
  const state = pipStateOf(feedback, speaking, prompting)
  return (
    <aside className="pc-guide" data-feedback={feedback} data-speaking={speaking} data-pip={state}>
      <span className="pc-guide-slow">{slow}</span>
      {pip && (
        <button type="button" className="pc-touch pc-guide-pip pc-stand" style={{ ['--pc-stand-i' as string]: 6 }} disabled={disabled} aria-label={`${heroName} 안내 다시 듣기`} aria-pressed={speaking}
          onClick={event => { wobble(event.currentTarget, 'paper-flap'); onReplay() }}>
          <PipFigure state={state} />
        </button>
      )}
    </aside>
  )
}
